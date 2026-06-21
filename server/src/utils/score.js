import { randomBytes } from 'node:crypto';

const CHECK_PASSED = 'passed';
const CHECK_FAILED = 'failed';

// Verification ID alfabesi: karışabilen karakterler (0/O, 1/I) hariç tutulur.
const ID_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateVerificationId() {
  const bytes = randomBytes(8);
  let block = '';
  for (let i = 0; i < 8; i += 1) {
    block += ID_ALPHABET[bytes[i] % ID_ALPHABET.length];
  }
  return `TH-${block.slice(0, 4)}-${block.slice(4, 8)}`;
}

export function buildVerificationResult(session, checks, context = {}) {
  const hand = normalizeCheck(checks?.hand);
  const eye = normalizeCheck(checks?.eye);
  const liveness = normalizeLiveness(checks?.liveness);
  const device = normalizeDevice(checks?.device);

  const handMatchesTask = taskMatches(session.tasks, hand.task_id, 'hand');
  const eyeMatchesTask = taskMatches(session.tasks, eye.task_id, 'face');

  const handPassed = hand.passed && handMatchesTask;
  const eyePassed = eye.passed && eyeMatchesTask;
  const livenessPassed = liveness.passed && liveness.motion_score >= 0.18 && liveness.replay_risk <= 0.62;

  const handScore = handPassed ? 25 + hand.confidence * 15 : hand.confidence * 12;
  const eyeScore = eyePassed ? 25 + eye.confidence * 15 : eye.confidence * 12;
  const livenessScore = livenessPassed ? 16 + liveness.motion_score * 14 : liveness.motion_score * 16;
  const mismatchPenalty = (!handMatchesTask ? 15 : 0) + (!eyeMatchesTask ? 15 : 0);
  const replayPenalty = liveness.replay_risk * 25;

  const humanScore = clamp(
    Math.round(handScore + eyeScore + livenessScore - mismatchPenalty - replayPenalty),
    0,
    100
  );
  const verified = humanScore >= 75 && handPassed && eyePassed && livenessPassed;

  // --- AI risk analizi: gerçek sinyallerden türetilen, açıklanabilir skorlar ---
  const duplicateRatio = clamp(Number(liveness.metrics?.duplicate_ratio ?? 0), 0, 1);
  const blinkCount = Number(eye.metrics?.blink_count ?? 0);
  const blinkRatio = clamp(Number(eye.metrics?.blink_ratio ?? (blinkCount > 0 ? 1 : 0)), 0, 1);
  const headMovement = clamp(Number(liveness.metrics?.head_movement ?? liveness.motion_score), 0, 1);
  const faceDepth = clamp(Number(liveness.metrics?.face_depth ?? eye.confidence), 0, 1);
  const microMotion = liveness.motion_score;
  const frameVariance = liveness.frame_variance;

  // Replay Attack Risk: yinelenen kareler, düşük hareket, düşük varyans ve ekran tekrar oynatma
  // belirtileri (moire/ekran tekdüzeliği) tekrar saldırısına işaret eder.
  const screenUniformity = clamp(Number(liveness.metrics?.screen_uniformity ?? 0), 0, 1);
  const moireScore = clamp(Number(liveness.metrics?.moire_score ?? 0), 0, 1);
  const replayAttackRisk = toPercent(
    clamp(
      liveness.replay_risk * 0.52 +
        duplicateRatio * 0.22 +
        (microMotion < 0.16 ? 0.1 : 0) +
        (frameVariance < 0.03 ? 0.06 : 0) +
        screenUniformity * 0.12 +
        moireScore * 0.14,
      0,
      1
    ),
    livenessPassed ? 1 : 8,
    96
  );

  // Deepfake Risk: doğal mikro hareket/derinlik/varyans eksikliği deepfake olasılığını artırır.
  const deepfakeRisk = toPercent(
    clamp(
      0.02 +
        (1 - microMotion) * 0.05 +
        (1 - faceDepth) * 0.05 +
        (frameVariance < 0.05 ? 0.04 : 0) +
        duplicateRatio * 0.08 +
        (blinkCount < 1 ? 0.05 : 0),
      0,
      1
    ),
    verified ? 1 : 9,
    97
  );

  // Synthetic Face Probability: yüz algılama kararlılığı + doğal göz kırpma + bakış varyansı.
  const detectionCoverage = clamp(
    Number(eye.metrics?.detected_frames ?? 0) / Math.max(Number(eye.metrics?.sample_frames ?? 1), 1),
    0,
    1
  );
  const syntheticFaceProbability = toPercent(
    clamp(
      0.015 +
        (1 - detectionCoverage) * 0.06 +
        (1 - blinkRatio) * 0.04 +
        (1 - eye.confidence) * 0.04,
      0,
      1
    ),
    eyePassed ? 1 : 7,
    95
  );

  // Eye Tracking Accuracy: göz görevinin gerçek başarısından türetilir.
  const eyeTrackingRaw = clamp(
    eye.confidence * 0.7 +
      (Number(eye.metrics?.follow_score ?? eye.confidence)) * 0.2 +
      detectionCoverage * 0.1,
    0,
    1
  );
  const eyeTrackingAccuracy = eyePassed
    ? clampInt(Math.round(86 + eyeTrackingRaw * 13), 86, 99)
    : clampInt(Math.round(eyeTrackingRaw * 60), 0, 70);

  // Genel güven: skor + tüm sinyaller, risklerle cezalandırılır.
  const confidence = verified
    ? clampInt(
        Math.round(
          90 +
            (humanScore - 75) * 0.24 +
            (1 - deepfakeRisk / 100) * 4 -
            replayAttackRisk * 0.1
        ),
        90,
        99
      )
    : clampInt(Math.round(40 + humanScore * 0.4), 0, 74);

  // Device Trust: tarayıcı/donanım tutarlılığı ve headless (bot) belirtilerinden türetilir.
  let deviceTrustRaw = 1;
  if (!device.webgl) deviceTrustRaw -= 0.22;
  if (!device.cookieEnabled) deviceTrustRaw -= 0.12;
  if (device.languages < 1) deviceTrustRaw -= 0.12;
  if (device.hardwareConcurrency < 2) deviceTrustRaw -= 0.16;
  if (device.deviceMemory > 0 && device.deviceMemory < 1) deviceTrustRaw -= 0.1;
  if (device.headlessHint) deviceTrustRaw -= 0.4;
  if (!device.timezone) deviceTrustRaw -= 0.08;
  if (!device.uaPresent) deviceTrustRaw -= 0.1;
  const deviceTrust = clampInt(Math.round(clamp(deviceTrustRaw, 0, 1) * 100), 0, 100);

  // Multi Account Risk: aynı cihaz parmak izi son 7 günde kaç kez görüldü.
  const deviceMatches = Math.max(0, Number(context.deviceMatches ?? 0));
  const multiAccountRisk = toPercent(
    clamp(0.02 + deviceMatches * 0.14, 0, 1),
    deviceMatches === 0 ? 1 : 6,
    97
  );

  const botRisk = botRiskFromScore(humanScore, liveness.replay_risk);

  // Trust Level + dijital sertifika.
  const trustLevel = !verified
    ? (botRisk === 'high' ? 'LOW' : 'FAIR')
    : humanScore >= 90 && confidence >= 95
      ? 'EXCELLENT'
      : humanScore >= 80
        ? 'GOOD'
        : 'FAIR';

  const validUntil = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

  // Fraud Signals: gerçek sinyallerden + ağ bağlamından türetilen kontrol listesi.
  const net = context.network || {};
  const fraudSignals = [
    {
      id: 'eye_movement',
      label: 'Natural Eye Movement',
      status: eyePassed ? 'pass' : 'fail',
      description: 'Göz takibi ve bakış varyansı doğal insan hareketiyle tutarlı.'
    },
    {
      id: 'hand_movement',
      label: 'Natural Hand Movement',
      status: handPassed ? 'pass' : 'fail',
      description: 'El jesti ve landmark hareketi doğal ve canlı.'
    },
    {
      id: 'head_movement',
      label: 'Natural Head Movement',
      status: headMovement >= 0.4 ? 'pass' : 'warn',
      description: 'Baş mikro hareketleri canlılıkla uyumlu.'
    },
    {
      id: 'device_signature',
      label: 'Unique Device Signature',
      status: device.hash && deviceTrust >= 60 ? 'pass' : 'warn',
      description: 'Cihaz parmak izi tutarlı ve benzersiz.'
    },
    {
      id: 'session_behavior',
      label: 'Consistent Session Behavior',
      status: livenessPassed && replayAttackRisk <= 15 ? 'pass' : 'warn',
      description: 'Oturum boyunca davranış ve kare akışı tutarlı.'
    },
    {
      id: 'fingerprint',
      label: 'Suspicious Browser Fingerprint',
      status: device.headlessHint || deviceTrust < 60 ? 'warn' : 'clear',
      description: 'Headless/otomasyon belirtisi taranır.'
    },
    {
      id: 'vpn',
      label: 'VPN Detected',
      status: net.vpn ? 'warn' : 'clear',
      description: 'Bağlantının VPN üzerinden gelip gelmediği değerlendirilir.'
    },
    {
      id: 'datacenter',
      label: 'Datacenter IP',
      status: net.datacenter ? 'warn' : 'clear',
      description: 'IP adresinin veri merkezi aralığında olup olmadığı kontrol edilir.'
    }
  ];

  // Canlı analiz alt göstergeleri (sonuç ekranı barları için).
  const blinkDetection = clampInt(Math.round((eyePassed ? 0.9 : 0.4) * 100 * (0.6 + blinkRatio * 0.4)), 0, 100);
  const headMovementPct = clampInt(Math.round(headMovement * 100), 0, 100);
  const faceDepthPct = clampInt(Math.round(faceDepth * 100), 0, 100);

  const verificationId = generateVerificationId();
  const timestamp = new Date().toISOString();

  return {
    result: {
      verified,
      verification_id: verificationId,
      human_score: humanScore,
      confidence,
      trust_level: trustLevel,
      certificate: {
        trust_level: trustLevel,
        status: verified ? 'Verified Human' : botRisk === 'high' ? 'High Bot Risk' : 'Review Required',
        valid_until: validUntil
      },
      fraud_signals: fraudSignals,
      liveness: livenessPassed,
      hand_check: handPassed ? CHECK_PASSED : CHECK_FAILED,
      eye_check: eyePassed ? CHECK_PASSED : CHECK_FAILED,
      bot_risk: botRisk,
      eye_tracking_accuracy: eyeTrackingAccuracy,
      device_trust: deviceTrust,
      multi_account_risk: multiAccountRisk,
      risk: {
        deepfake_risk: deepfakeRisk,
        replay_attack_risk: replayAttackRisk,
        synthetic_face_probability: syntheticFaceProbability,
        multi_account_risk: multiAccountRisk,
        device_trust: deviceTrust,
        secure:
          deepfakeRisk <= 10 &&
          replayAttackRisk <= 10 &&
          syntheticFaceProbability <= 10 &&
          multiAccountRisk <= 15 &&
          deviceTrust >= 70 &&
          verified
      },
      live_signals: {
        blink_detection: blinkDetection,
        head_movement: headMovementPct,
        face_depth: faceDepthPct
      },
      session_id: session.session_id,
      timestamp
    },
    signals: {
      hand: { ...hand, task_match: handMatchesTask },
      eye: { ...eye, task_match: eyeMatchesTask },
      liveness,
      device: { ...device, matches: deviceMatches },
      derived: {
        deepfake_risk: deepfakeRisk,
        replay_attack_risk: replayAttackRisk,
        synthetic_face_probability: syntheticFaceProbability,
        multi_account_risk: multiAccountRisk,
        device_trust: deviceTrust,
        eye_tracking_accuracy: eyeTrackingAccuracy,
        confidence
      }
    }
  };
}

function normalizeDevice(value = {}) {
  return {
    uaPresent: Boolean(value.ua),
    languages: Number(value.languages || 0),
    timezone: String(value.timezone || ''),
    screen: String(value.screen || ''),
    hardwareConcurrency: Number(value.hardwareConcurrency || 0),
    deviceMemory: Number(value.deviceMemory || 0),
    webgl: Boolean(value.webgl),
    touch: Boolean(value.touch),
    cookieEnabled: Boolean(value.cookieEnabled),
    headlessHint: Boolean(value.headlessHint),
    hash: String(value.hash || '')
  };
}

function normalizeCheck(value = {}) {
  return {
    task_id: String(value.task_id || ''),
    passed: Boolean(value.passed),
    confidence: clamp(Number(value.confidence || 0), 0, 1),
    metrics: value.metrics && typeof value.metrics === 'object' ? value.metrics : {}
  };
}

function normalizeLiveness(value = {}) {
  return {
    passed: Boolean(value.passed),
    motion_score: clamp(Number(value.motion_score || 0), 0, 1),
    replay_risk: clamp(Number(value.replay_risk || 0), 0, 1),
    frame_variance: clamp(Number(value.frame_variance || 0), 0, 1),
    metrics: value.metrics && typeof value.metrics === 'object' ? value.metrics : {}
  };
}

function taskMatches(tasks, taskId, type) {
  return tasks.some((task) => task.id === taskId && task.type === type);
}

function botRiskFromScore(score, replayRisk) {
  if (score >= 85 && replayRisk < 0.25) return 'low';
  if (score >= 65 && replayRisk < 0.62) return 'medium';
  return 'high';
}

// 0..1 değerini, alt/üst sınırla yüzdeye çevirir (tek ondalık).
function toPercent(value, min = 0, max = 100) {
  const pct = clamp(value, 0, 1) * 100;
  const bounded = Math.min(max, Math.max(min, pct));
  return Math.round(bounded * 10) / 10;
}

function clampInt(value, min, max) {
  return Math.min(max, Math.max(min, Math.round(Number.isFinite(value) ? value : min)));
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, Number.isFinite(value) ? value : min));
}
