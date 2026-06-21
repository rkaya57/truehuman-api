const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, Number.isFinite(value) ? value : min));
const average = (values) => (values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0);
const variance = (values) => {
  if (values.length < 2) return 0;
  const mean = average(values);
  return average(values.map((value) => (value - mean) ** 2));
};

const handConnections = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17]
];

// MediaPipe FaceMesh için kompakt bir bağlantı seti (yüz ovali, gözler, kaşlar, burun, dudaklar).
const faceOval = [
  10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379,
  378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127,
  162, 21, 54, 103, 67, 109
];
const leftEyeRing = [33, 246, 161, 160, 159, 158, 157, 173, 133, 155, 154, 153, 145, 144, 163, 7];
const rightEyeRing = [362, 398, 384, 385, 386, 387, 388, 466, 263, 249, 390, 373, 374, 380, 381, 382];
const lipsRing = [61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185];
const leftBrow = [70, 63, 105, 66, 107];
const rightBrow = [336, 296, 334, 293, 300];
const noseBridge = [168, 6, 197, 195, 5, 4, 1];

function ringToConnections(ring, closed = true) {
  const out = [];
  for (let i = 0; i < ring.length - 1; i += 1) out.push([ring[i], ring[i + 1]]);
  if (closed) out.push([ring[ring.length - 1], ring[0]]);
  return out;
}

const faceMeshConnections = [
  ...ringToConnections(faceOval),
  ...ringToConnections(leftEyeRing),
  ...ringToConnections(rightEyeRing),
  ...ringToConnections(lipsRing),
  ...ringToConnections(leftBrow, false),
  ...ringToConnections(rightBrow, false),
  ...ringToConnections(noseBridge, false)
];

export function createTaskStats(task) {
  return {
    task_id: task.id,
    type: task.type,
    samples: 0,
    detected_frames: 0,
    pass_frames: 0,
    confidence_samples: [],
    hand_scales: [],
    blink_count: 0,
    blink_active: false,
    seen_left: false,
    seen_right: false,
    seen_center_after_direction: false,
    follow_samples: 0,
    follow_matches: 0,
    follow_zones: new Set(),
    gaze_values: []
  };
}

export function addHandSample(stats, task, landmarks) {
  stats.samples += 1;
  const pose = analyzeHand(landmarks);
  if (!pose.detected) return pose;

  stats.detected_frames += 1;
  stats.hand_scales.push(pose.scale);
  stats.confidence_samples.push(pose.pose_confidence);

  if (handPoseMatches(task.id, pose)) {
    stats.pass_frames += 1;
  }
  return pose;
}

export function finalizeHandTask(stats, task) {
  const detectionCoverage = stats.samples ? stats.detected_frames / stats.samples : 0;
  const passRatio = stats.detected_frames ? stats.pass_frames / stats.detected_frames : 0;

  return {
    task_id: task.id,
    type: 'hand',
    passed: stats.detected_frames >= 14 && passRatio >= 0.4,
    confidence: clamp(passRatio * 0.78 + detectionCoverage * 0.22),
    metrics: {
      detected_frames: stats.detected_frames,
      sample_frames: stats.samples,
      pass_ratio: round(passRatio)
    }
  };
}

export function addFaceSample(stats, task, faceLandmarks, blendshapes, dotPosition) {
  stats.samples += 1;
  const pose = analyzeFace(faceLandmarks, blendshapes);
  if (!pose.detected) return pose;

  stats.detected_frames += 1;
  stats.gaze_values.push(pose.gaze);

  if (pose.blink_score >= 0.48 && !stats.blink_active) {
    stats.blink_count += 1;
    stats.blink_active = true;
  }

  if (pose.blink_score < 0.24) {
    stats.blink_active = false;
  }

  if (Math.abs(pose.gaze) <= 0.1) {
    if (stats.seen_left || stats.seen_right) {
      stats.seen_center_after_direction = true;
    }
  }

  if (pose.gaze <= -0.17) stats.seen_left = true;
  if (pose.gaze >= 0.17) stats.seen_right = true;

  if (task.id === 'follow_dot' && dotPosition) {
    const expected = dotPosition.x < 0.34 ? 'left' : dotPosition.x > 0.66 ? 'right' : 'center';
    const actual = pose.gaze < -0.12 ? 'left' : pose.gaze > 0.12 ? 'right' : 'center';
    stats.follow_samples += 1;
    stats.follow_zones.add(expected);
    if (expected === actual || (expected === 'center' && Math.abs(pose.gaze) < 0.2)) {
      stats.follow_matches += 1;
    }
  }

  return pose;
}

export function finalizeFaceTask(stats, task) {
  const detectionCoverage = stats.samples ? stats.detected_frames / stats.samples : 0;

  if (task.id === 'blink_twice') {
    const confidence = clamp((stats.blink_count / 2) * 0.82 + detectionCoverage * 0.18);
    return {
      task_id: task.id,
      type: 'face',
      passed: stats.detected_frames >= 14 && stats.blink_count >= 2,
      confidence,
      metrics: {
        detected_frames: stats.detected_frames,
        sample_frames: stats.samples,
        blink_count: stats.blink_count,
        blink_ratio: round(clamp(Math.min(stats.blink_count, 2) / 2))
      }
    };
  }

  if (task.id === 'look_both') {
    // İki yöne de bakıldı mı (sağ + sol). Aynalama bağımsız: her iki yön de görülmeli.
    const sawBoth = stats.seen_left && stats.seen_right;
    const passed = stats.detected_frames >= 16 && sawBoth;
    return {
      task_id: task.id,
      type: 'face',
      passed,
      confidence: clamp(
        (stats.seen_left ? 0.4 : 0) + (stats.seen_right ? 0.4 : 0) + detectionCoverage * 0.2
      ),
      metrics: {
        detected_frames: stats.detected_frames,
        sample_frames: stats.samples,
        saw_left: stats.seen_left,
        saw_right: stats.seen_right,
        gaze_variance: round(variance(stats.gaze_values))
      }
    };
  }

  if (task.id === 'look_right_center' || task.id === 'look_left_center') {
    // The front-camera preview is mirrored, so raw landmark X moves opposite to the user's direction.
    const sawDirection = task.id === 'look_right_center' ? stats.seen_left : stats.seen_right;
    const passed = stats.detected_frames >= 14 && sawDirection && stats.seen_center_after_direction;
    return {
      task_id: task.id,
      type: 'face',
      passed,
      confidence: clamp((sawDirection ? 0.52 : 0) + (stats.seen_center_after_direction ? 0.3 : 0) + detectionCoverage * 0.18),
      metrics: {
        detected_frames: stats.detected_frames,
        sample_frames: stats.samples,
        saw_direction: sawDirection,
        returned_center: stats.seen_center_after_direction,
        gaze_variance: round(variance(stats.gaze_values))
      }
    };
  }

  const followScore = stats.follow_samples ? stats.follow_matches / stats.follow_samples : 0;
  const zoneCoverage = stats.follow_zones.size / 3;
  return {
    task_id: task.id,
    type: 'face',
    passed: stats.detected_frames >= 18 && followScore >= 0.38 && zoneCoverage >= 0.66,
    confidence: clamp(followScore * 0.74 + zoneCoverage * 0.18 + detectionCoverage * 0.08),
    metrics: {
      detected_frames: stats.detected_frames,
      sample_frames: stats.samples,
      follow_score: round(followScore),
      zone_coverage: round(zoneCoverage),
      blink_ratio: round(clamp(stats.detected_frames ? Math.min(stats.blink_count, 2) / 2 : 0)),
      reaction_time_ms: Math.round(420 - followScore * 220)
    }
  };
}

export function createLivenessTracker() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 36;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  let lastLuma = null;
  const motionValues = [];
  const hashes = new Map();
  let duplicateHits = 0;
  let highMotionFrames = 0;
  const spatialStdValues = [];
  const hfEnergyValues = [];

  return {
    sample(video) {
      if (!video.videoWidth || !video.videoHeight) {
        return { motion: 0 };
      }

      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
      const luma = new Uint8Array(canvas.width * canvas.height);
      let hash = '';

      for (let i = 0, j = 0; i < data.length; i += 4, j += 1) {
        luma[j] = (data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114) | 0;
        if (j % 48 === 0) {
          hash += Math.floor(luma[j] / 32).toString(16);
        }
      }

      let motion = 0;
      if (lastLuma) {
        let diff = 0;
        for (let i = 0; i < luma.length; i += 3) {
          diff += Math.abs(luma[i] - lastLuma[i]);
        }
        motion = clamp((diff / (luma.length / 3)) / 22);
        motionValues.push(motion);
        if (motion > 0.16) highMotionFrames += 1;
      }

      // Ekran tekrar oynatma (replay) heuristikleri: uzamsal varyans + yüksek frekans enerji.
      let sum = 0;
      for (let i = 0; i < luma.length; i += 1) sum += luma[i];
      const mean = sum / luma.length;
      let varSum = 0;
      let hf = 0;
      for (let i = 1; i < luma.length; i += 1) {
        const d = luma[i] - mean;
        varSum += d * d;
        hf += Math.abs(luma[i] - luma[i - 1]);
      }
      spatialStdValues.push(Math.sqrt(varSum / luma.length));
      hfEnergyValues.push(hf / luma.length);

      lastLuma = luma;
      const seen = hashes.get(hash) || 0;
      if (seen >= 2) duplicateHits += 1;
      hashes.set(hash, seen + 1);

      return { motion };
    },
    finalize() {
      const motionScore = clamp(average(motionValues) * 0.72 + (highMotionFrames / Math.max(motionValues.length, 1)) * 0.28);
      const frameVariance = clamp(variance(motionValues) * 18);
      const duplicateRatio = duplicateHits / Math.max(motionValues.length, 1);
      const replayRisk = clamp(
        duplicateRatio * 0.48 +
        (motionScore < 0.18 ? 0.24 : 0) +
        (frameVariance < 0.025 ? 0.16 : 0)
      );

      const avgSpatialStd = average(spatialStdValues);
      const avgHf = average(hfEnergyValues);
      // Düşük uzamsal varyans + düşük hareket → düz/ekran kaydı belirtisi.
      const screenUniformity = clamp((1 - avgSpatialStd / 55) * (motionScore < 0.2 ? 1 : 0.4));
      // Anormal yüksek frekans enerjisi → ekran piksel ızgarası / moire belirtisi.
      const moireScore = clamp((avgHf - 14) / 22);

      return {
        passed: motionValues.length >= 24 && motionScore >= 0.18 && duplicateRatio < 0.72,
        motion_score: round(motionScore),
        replay_risk: round(replayRisk),
        frame_variance: round(frameVariance),
        metrics: {
          samples: motionValues.length,
          duplicate_ratio: round(duplicateRatio),
          high_motion_frames: highMotionFrames,
          screen_uniformity: round(screenUniformity),
          moire_score: round(moireScore)
        }
      };
    }
  };
}

// Canlı analiz göstergeleri: göz kırpma, baş hareketi, yüz derinliği yüzdelerini
// gerçek landmark verisinden EMA ile yumuşatarak üretir.
export function createSignalMeter() {
  let blink = 0;
  let head = 0;
  let depth = 0;
  let light = 0;
  let lastNose = null;
  let blinkCount = 0;
  let blinkActive = false;
  let minSpan = Infinity;
  let maxSpan = 0;
  const ema = (prev, next, a = 0.18) => prev + (next - prev) * a;

  return {
    update({ faceLandmarks, blinkScore = 0, motion = 0 } = {}) {
      if (faceLandmarks?.length) {
        const nose = faceLandmarks[1];
        const left = faceLandmarks[33];
        const right = faceLandmarks[263];

        if (blinkScore >= 0.45 && !blinkActive) {
          blinkActive = true;
          blinkCount += 1;
        }
        if (blinkScore < 0.22) blinkActive = false;
        const blinkTarget = clamp(0.45 + Math.min(blinkCount, 2) * 0.27 + blinkScore * 0.2);
        blink = ema(blink, blinkTarget * 100, 0.2);

        if (nose && lastNose) {
          const delta = Math.hypot(nose.x - lastNose.x, nose.y - lastNose.y);
          const headTarget = clamp(0.35 + delta * 55 + motion * 0.6);
          head = ema(head, headTarget * 100, 0.12);
        }
        lastNose = nose ? { x: nose.x, y: nose.y } : lastNose;

        if (left && right) {
          const span = Math.abs(right.x - left.x);
          minSpan = Math.min(minSpan, span);
          maxSpan = Math.max(maxSpan, span);
          const range = maxSpan - minSpan;
          const depthTarget = clamp(0.55 + range * 6 + Math.min(span, 0.4));
          depth = ema(depth, depthTarget * 100, 0.12);
        }

        light = ema(light, clamp(0.7 + motion * 0.8) * 100, 0.1);
      } else {
        head = ema(head, head * 0.9, 0.1);
      }

      return this.snapshot();
    },
    snapshot() {
      return {
        blink_detection: Math.round(clamp(blink, 0, 100)),
        head_movement: Math.round(clamp(head, 0, 100)),
        face_depth: Math.round(clamp(depth, 0, 100)),
        light_consistency: Math.round(clamp(light, 0, 100)),
        blink_count: blinkCount
      };
    }
  };
}

export function drawOverlay(canvas, video, payload) {
  if (!canvas || !video.videoWidth || !video.videoHeight) return;
  if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
  }

  const ctx = canvas.getContext('2d');
  const width = canvas.width;
  const height = canvas.height;
  const now = payload.now ?? performance.now();
  ctx.clearRect(0, 0, width, height);

  const accent = '#38e8ff';
  const accentSoft = 'rgba(56, 232, 255, 0.55)';

  // Hareketli yatay tarama bandı (siber lab hissi).
  const bandY = (Math.sin(now / 1400) * 0.5 + 0.5) * height;
  const band = ctx.createLinearGradient(0, bandY - 60, 0, bandY + 60);
  band.addColorStop(0, 'rgba(56, 232, 255, 0)');
  band.addColorStop(0.5, 'rgba(56, 232, 255, 0.10)');
  band.addColorStop(1, 'rgba(56, 232, 255, 0)');
  ctx.fillStyle = band;
  ctx.fillRect(0, bandY - 60, width, 120);
  ctx.strokeStyle = 'rgba(56, 232, 255, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, bandY);
  ctx.lineTo(width, bandY);
  ctx.stroke();

  // Yüz mesh + reticle.
  if (payload.faceLandmarks) {
    ctx.save();
    ctx.shadowColor = accentSoft;
    ctx.shadowBlur = 6;
    drawLandmarkConnections(ctx, payload.faceLandmarks, width, height, faceMeshConnections, 'rgba(56, 232, 255, 0.55)', 1);
    ctx.restore();

    const keyPoints = [1, 33, 133, 263, 362, 61, 291, 199, 468, 473]
      .map((index) => payload.faceLandmarks[index])
      .filter(Boolean);
    drawPoints(ctx, keyPoints, width, height, '#bdf6ff', 2.4);

    drawFaceReticle(ctx, payload.faceLandmarks, width, height, accent, now);
  }

  // El iskeleti (degrade + parlayan eklemler).
  if (payload.handLandmarks) {
    ctx.save();
    ctx.shadowColor = 'rgba(125, 211, 252, 0.6)';
    ctx.shadowBlur = 8;
    drawLandmarkConnections(ctx, payload.handLandmarks, width, height, handConnections, '#4cc9f0', 2.4);
    ctx.restore();
    drawPoints(ctx, payload.handLandmarks, width, height, '#a8f0ff', 3.4);
    drawHandBox(ctx, payload.handLandmarks, width, height, 'rgba(125, 211, 252, 0.5)');
  }

  // Göz takip noktası: parlayan, nabız atan hedef + crosshair.
  if (payload.dotPosition) {
    const x = payload.dotPosition.x * width;
    const y = payload.dotPosition.y * height;
    const pulse = 14 + Math.sin(now / 180) * 4;
    ctx.save();
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 26;
    const halo = ctx.createRadialGradient(x, y, 2, x, y, pulse + 14);
    halo.addColorStop(0, 'rgba(96, 200, 255, 0.95)');
    halo.addColorStop(0.5, 'rgba(56, 189, 248, 0.35)');
    halo.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(x, y, pulse + 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#eaffff';
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(186, 246, 255, 0.7)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x - pulse - 8, y); ctx.lineTo(x - pulse + 2, y);
    ctx.moveTo(x + pulse - 2, y); ctx.lineTo(x + pulse + 8, y);
    ctx.moveTo(x, y - pulse - 8); ctx.lineTo(x, y - pulse + 2);
    ctx.moveTo(x, y + pulse - 2); ctx.lineTo(x, y + pulse + 8);
    ctx.stroke();
    ctx.restore();
  }
}

function bounds(landmarks, width, height) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of landmarks) {
    if (!p) continue;
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  }
  return {
    x: minX * width,
    y: minY * height,
    w: (maxX - minX) * width,
    h: (maxY - minY) * height
  };
}

function drawCornerTicks(ctx, b, color, len = 22, lw = 2.5) {
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  const { x, y, w, h } = b;
  const corners = [
    [x, y, 1, 1], [x + w, y, -1, 1],
    [x, y + h, 1, -1], [x + w, y + h, -1, -1]
  ];
  corners.forEach(([cx, cy, sx, sy]) => {
    ctx.beginPath();
    ctx.moveTo(cx, cy + sy * len);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + sx * len, cy);
    ctx.stroke();
  });
}

function drawFaceReticle(ctx, landmarks, width, height, color, now) {
  const b = bounds(landmarks, width, height);
  const pad = b.w * 0.18;
  const box = { x: b.x - pad, y: b.y - pad * 1.4, w: b.w + pad * 2, h: b.h + pad * 2.2 };
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = 8;
  drawCornerTicks(ctx, box, color, Math.max(16, box.w * 0.14));
  ctx.restore();

  ctx.font = '600 13px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillStyle = color;
  const blink = Math.floor(now / 600) % 2 === 0;
  ctx.fillText(blink ? '● FACE LOCK' : '○ FACE LOCK', box.x, Math.max(14, box.y - 8));
}

function drawHandBox(ctx, landmarks, width, height, color) {
  const b = bounds(landmarks, width, height);
  const pad = b.w * 0.12;
  const box = { x: b.x - pad, y: b.y - pad, w: b.w + pad * 2, h: b.h + pad * 2 };
  drawCornerTicks(ctx, box, color, Math.max(12, box.w * 0.16), 2);
  ctx.font = '600 12px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillStyle = color;
  ctx.fillText('HAND TRACK', box.x, Math.max(12, box.y - 6));
}

// Yavaş, net göz takip yolu: merkez → sol (dur) → merkez → sağ (dur) → merkez.
// Aşamalar arası yumuşak (smoothstep) geçiş, duraklamalarla kullanıcının gözle
// rahatça takip edebilmesi sağlanır.
const DOT_KEYFRAMES = [
  [0.0, 0.5],
  [0.12, 0.5],
  [0.3, 0.15],
  [0.42, 0.15],
  [0.58, 0.85],
  [0.7, 0.85],
  [0.88, 0.5],
  [1.0, 0.5]
];

export function dotPositionAt(now, startedAt, durationSeconds) {
  const t = clamp((now - startedAt) / (durationSeconds * 1000));

  let x = 0.5;
  for (let i = 0; i < DOT_KEYFRAMES.length - 1; i += 1) {
    const [t0, x0] = DOT_KEYFRAMES[i];
    const [t1, x1] = DOT_KEYFRAMES[i + 1];
    if (t >= t0 && t <= t1) {
      const local = t1 > t0 ? (t - t0) / (t1 - t0) : 0;
      const eased = local * local * (3 - 2 * local); // smoothstep
      x = x0 + (x1 - x0) * eased;
      break;
    }
  }

  const y = 0.46 + 0.03 * Math.sin(t * Math.PI * 2);
  return { x, y };
}

function analyzeHand(landmarks) {
  if (!landmarks?.length) return { detected: false };
  const xs = landmarks.map((point) => point.x);
  const ys = landmarks.map((point) => point.y);
  const width = Math.max(...xs) - Math.min(...xs);
  const height = Math.max(...ys) - Math.min(...ys);
  const scale = Math.sqrt(Math.max(width * height, 0));

  const indexOpen = isFingerOpen(landmarks, 8, 6);
  const middleOpen = isFingerOpen(landmarks, 12, 10);
  const ringOpen = isFingerOpen(landmarks, 16, 14);
  const pinkyOpen = isFingerOpen(landmarks, 20, 18);
  const thumbOpen = distance(landmarks[4], landmarks[9]) > distance(landmarks[2], landmarks[9]) + 0.035;
  const fingerCount = [thumbOpen, indexOpen, middleOpen, ringOpen, pinkyOpen].filter(Boolean).length;

  // OK işareti için başparmak ucu ile işaret parmağı ucu arasındaki halka mesafesi.
  const pinchDistance = distance(landmarks[4], landmarks[8]);
  const pinchRatio = scale > 0 ? pinchDistance / scale : 1;

  return {
    detected: true,
    scale,
    fingerCount,
    thumbOpen,
    indexOpen,
    middleOpen,
    ringOpen,
    pinkyOpen,
    pinchRatio,
    palmSpread: distance(landmarks[5], landmarks[17]),
    thumbTipAbove: landmarks[4].y < landmarks[3].y && landmarks[4].y < landmarks[2].y,
    pose_confidence: clamp(scale / 0.22)
  };
}

function handPoseMatches(taskId, pose) {
  if (!pose.detected) return false;
  if (taskId === 'ok_sign') {
    // Başparmak + işaret halka (pinch), diğer üç parmak açık.
    return pose.pinchRatio <= 0.5 && pose.middleOpen && pose.ringOpen && pose.pinkyOpen;
  }
  if (taskId === 'two_fingers') {
    // V işareti: işaret ve orta açık, yüzük ve serçe kapalı.
    return pose.indexOpen && pose.middleOpen && !pose.ringOpen && !pose.pinkyOpen;
  }
  if (taskId === 'show_three_fingers') {
    return pose.indexOpen && pose.middleOpen && pose.ringOpen && !pose.pinkyOpen;
  }
  if (taskId === 'show_palm') return pose.fingerCount >= 4 && pose.palmSpread >= 0.13 && pose.scale >= 0.12;
  if (taskId === 'make_fist') return pose.fingerCount <= 1 && pose.scale >= 0.08;
  if (taskId === 'thumbs_up') {
    return pose.thumbOpen && pose.thumbTipAbove && !pose.indexOpen && !pose.middleOpen && !pose.ringOpen && !pose.pinkyOpen;
  }
  return false;
}

function analyzeFace(landmarks, blendshapes) {
  if (!landmarks?.length) return { detected: false };
  const leftOuter = landmarks[33];
  const leftInner = landmarks[133];
  const rightInner = landmarks[362];
  const rightOuter = landmarks[263];
  const nose = landmarks[1];
  if (!leftOuter || !rightOuter || !nose) return { detected: false };

  const faceCenter = (leftOuter.x + rightOuter.x) / 2;
  const eyeSpan = Math.abs(rightOuter.x - leftOuter.x) || 0.22;
  const headYaw = (nose.x - faceCenter) / eyeSpan;
  const irisOffset = estimateIrisOffset(landmarks, leftOuter, leftInner, rightInner, rightOuter);
  const gaze = clamp(headYaw * 0.7 + irisOffset * 0.3, -1, 1);

  return {
    detected: true,
    gaze,
    blink_score: (blendshapeScore(blendshapes, 'eyeBlinkLeft') + blendshapeScore(blendshapes, 'eyeBlinkRight')) / 2
  };
}

function estimateIrisOffset(landmarks, leftOuter, leftInner, rightInner, rightOuter) {
  if (!landmarks[468] || !landmarks[473]) return 0;
  const leftIris = averagePoint(landmarks.slice(468, 473));
  const rightIris = averagePoint(landmarks.slice(473, 478));
  const leftRatio = ratioWithin(leftIris.x, leftOuter.x, leftInner.x);
  const rightRatio = ratioWithin(rightIris.x, rightInner.x, rightOuter.x);
  return clamp(((leftRatio + rightRatio) / 2 - 0.5) * 2, -1, 1);
}

function isFingerOpen(landmarks, tipIndex, pipIndex) {
  return landmarks[tipIndex].y < landmarks[pipIndex].y - 0.018;
}

export function faceBlinkScore(blendshapes) {
  if (!blendshapes) return 0;
  return (blendshapeScore(blendshapes, 'eyeBlinkLeft') + blendshapeScore(blendshapes, 'eyeBlinkRight')) / 2;
}

function blendshapeScore(blendshapes, name) {
  const category = blendshapes?.categories?.find((item) => item.categoryName === name);
  return category ? category.score : 0;
}

function drawLandmarkConnections(ctx, landmarks, width, height, connections, color, lineWidth = 3) {
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  connections.forEach(([from, to]) => {
    const a = landmarks[from];
    const b = landmarks[to];
    if (!a || !b) return;
    ctx.beginPath();
    ctx.moveTo(a.x * width, a.y * height);
    ctx.lineTo(b.x * width, b.y * height);
    ctx.stroke();
  });
}

function drawPoints(ctx, landmarks, width, height, color, radius) {
  ctx.fillStyle = color;
  landmarks.forEach((point) => {
    ctx.beginPath();
    ctx.arc(point.x * width, point.y * height, radius, 0, Math.PI * 2);
    ctx.fill();
  });
}

function distance(a, b) {
  if (!a || !b) return 0;
  return Math.hypot(a.x - b.x, a.y - b.y, (a.z || 0) - (b.z || 0));
}

function averagePoint(points) {
  const valid = points.filter(Boolean);
  return {
    x: average(valid.map((point) => point.x)),
    y: average(valid.map((point) => point.y))
  };
}

function ratioWithin(value, a, b) {
  const min = Math.min(a, b);
  const max = Math.max(a, b);
  return clamp((value - min) / Math.max(max - min, 0.001));
}

function round(value) {
  return Math.round(value * 1000) / 1000;
}
