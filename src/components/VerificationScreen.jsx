import { Camera, Clock3, Cpu, EyeOff, Globe, Loader2, Lock, RotateCcw, ScanLine, ShieldCheck } from 'lucide-react';
import React from 'react';
import { completeSession, startSession } from '../lib/api.js';
import {
  addFaceSample,
  addHandSample,
  createLivenessTracker,
  createSignalMeter,
  createTaskStats,
  dotPositionAt,
  drawOverlay,
  faceBlinkScore,
  finalizeFaceTask,
  finalizeHandTask
} from '../lib/analysis.js';
import { collectDeviceFingerprint } from '../lib/device.js';
import { loadVisionModels } from '../lib/visionLoader.js';
import CameraStage from './CameraStage.jsx';
import ScoreResult from './ScoreResult.jsx';
import TaskCard from './TaskCard.jsx';

const PREP_MS = 2600;

export default function VerificationScreen() {
  const videoRef = React.useRef(null);
  const canvasRef = React.useRef(null);
  const streamRef = React.useRef(null);
  const modelsRef = React.useRef(null);
  const rafRef = React.useRef(0);
  const runningRef = React.useRef(false);
  const sessionRef = React.useRef(null);
  const activeIndexRef = React.useRef(0);
  const taskStatsRef = React.useRef(null);
  const livenessRef = React.useRef(null);
  const signalMeterRef = React.useRef(null);
  const liveSignalsRef = React.useRef({ blink_detection: 0, head_movement: 0, face_depth: 0, light_consistency: 0 });
  const prepDoneRef = React.useRef(-1);
  const timelineRef = React.useRef([]);
  const taskStartRef = React.useRef(0);
  const resultsRef = React.useRef({});
  const lastUiRef = React.useRef(0);

  const [phase, setPhase] = React.useState('idle');
  const [session, setSession] = React.useState(null);
  const [activeIndex, setActiveIndex] = React.useState(0);
  const [progress, setProgress] = React.useState(0);
  const [modelMessage, setModelMessage] = React.useState('');
  const [error, setError] = React.useState('');
  const [result, setResult] = React.useState(null);
  const [outcomes, setOutcomes] = React.useState([]);
  const [metrics, setMetrics] = React.useState({ motion: 0, detected: false });
  const [liveSignals, setLiveSignals] = React.useState({ blink_detection: 0, head_movement: 0, face_depth: 0, light_consistency: 0 });
  const [prepCountdown, setPrepCountdown] = React.useState(0);
  const [trustScore, setTrustScore] = React.useState(0);
  const [timeline, setTimeline] = React.useState([]);
  const sessionRemaining = useSessionCountdown(session?.expires_at);

  React.useEffect(() => stopCamera, []);

  const activeTask = session?.tasks?.[activeIndex] || null;
  const canStart = phase === 'idle' || phase === 'error' || phase === 'done';

  async function start() {
    stopCamera();
    setPhase('loading');
    setError('');
    setResult(null);
    setOutcomes([]);
    setProgress(0);
    setMetrics({ motion: 0, detected: false });
    setLiveSignals({ blink_detection: 0, head_movement: 0, face_depth: 0, light_consistency: 0 });
    liveSignalsRef.current = { blink_detection: 0, head_movement: 0, face_depth: 0, light_consistency: 0 };

    try {
      setModelMessage('Güvenli oturum oluşturuluyor...');
      const newSession = await startSession();
      sessionRef.current = newSession;
      setSession(newSession);
      activeIndexRef.current = 0;
      setActiveIndex(0);
      resultsRef.current = {};
      livenessRef.current = createLivenessTracker();
      signalMeterRef.current = createSignalMeter();
      taskStatsRef.current = createTaskStats(newSession.tasks[0]);
      timelineRef.current = [];
      setTimeline([]);
      logEvent('Session Started');

      setModelMessage('Kamera izni bekleniyor...');
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 1280 },
          height: { ideal: 720 }
        },
        audio: false
      });

      streamRef.current = stream;
      videoRef.current.srcObject = stream;
      await videoRef.current.play();

      setModelMessage('El ve yüz modelleri hazırlanıyor...');
      modelsRef.current = await loadVisionModels();

      runningRef.current = true;
      prepDoneRef.current = -1;
      taskStartRef.current = performance.now() + PREP_MS;
      lastUiRef.current = 0;
      setPrepCountdown(Math.ceil(PREP_MS / 1000));
      setTrustScore(0);
      setPhase('running');
      rafRef.current = requestAnimationFrame(runFrame);
    } catch (err) {
      setError(formatCameraError(err));
      setPhase('error');
      stopCamera();
    }
  }

  function stopCamera() {
    runningRef.current = false;
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }

  function reset() {
    stopCamera();
    sessionRef.current = null;
    setPhase('idle');
    setSession(null);
    setActiveIndex(0);
    setProgress(0);
    setError('');
    setResult(null);
    setOutcomes([]);
    setMetrics({ motion: 0, detected: false });
    setLiveSignals({ blink_detection: 0, head_movement: 0, face_depth: 0, light_consistency: 0 });
    setPrepCountdown(0);
    setTrustScore(0);
    setTimeline([]);
  }

  function logEvent(label) {
    timelineRef.current.push({ t: new Date().toISOString(), label });
  }

  function runFrame(now) {
    if (!runningRef.current) return;
    const video = videoRef.current;
    const sessionValue = sessionRef.current;
    const task = sessionValue?.tasks?.[activeIndexRef.current];
    const models = modelsRef.current;

    if (!video || !task || !models || video.readyState < 2) {
      rafRef.current = requestAnimationFrame(runFrame);
      return;
    }

    let handResult;
    let faceResult;
    try {
      handResult = models.handLandmarker.detectForVideo(video, now);
      faceResult = models.faceLandmarker.detectForVideo(video, now);
    } catch (err) {
      setError(err.message);
      setPhase('error');
      stopCamera();
      return;
    }

    const handLandmarks = handResult?.landmarks?.[0] || null;
    const faceLandmarks = faceResult?.faceLandmarks?.[0] || null;
    const blendshapes = faceResult?.faceBlendshapes?.[0] || null;
    const motion = livenessRef.current?.sample(video) || { motion: 0 };

    const liveSnapshot = signalMeterRef.current?.update({
      faceLandmarks,
      blinkScore: faceBlinkScore(blendshapes),
      motion: motion.motion
    }) || liveSignalsRef.current;
    liveSignalsRef.current = liveSnapshot;

    const elapsed = now - taskStartRef.current;

    // Hazırlık (lead-in) aşaması: kullanıcı pozisyon alana kadar görev örneklemesi gecikir.
    if (elapsed < 0) {
      const dotPreview = task.id === 'follow_dot'
        ? dotPositionAt(taskStartRef.current, taskStartRef.current, task.duration_seconds)
        : null;
      drawOverlay(canvasRef.current, video, {
        handLandmarks,
        faceLandmarks,
        dotPosition: dotPreview,
        progress: 0,
        now
      });
      if (now - lastUiRef.current > 100) {
        setPrepCountdown(Math.max(1, Math.ceil(-elapsed / 1000)));
        setMetrics({ motion: motion.motion, detected: false });
        setLiveSignals(liveSnapshot);
        lastUiRef.current = now;
      }
      rafRef.current = requestAnimationFrame(runFrame);
      return;
    }

    if (prepDoneRef.current !== activeIndexRef.current) {
      prepDoneRef.current = activeIndexRef.current;
      setPrepCountdown(0);
      logEvent(`${task.title} — started`);
    }

    const taskProgress = Math.min(1, elapsed / (task.duration_seconds * 1000));
    const dotPosition = task.id === 'follow_dot'
      ? dotPositionAt(now, taskStartRef.current, task.duration_seconds)
      : null;

    let detected = false;
    if (task.type === 'hand') {
      const pose = addHandSample(taskStatsRef.current, task, handLandmarks);
      detected = Boolean(pose.detected);
    } else {
      const pose = addFaceSample(taskStatsRef.current, task, faceLandmarks, blendshapes, dotPosition);
      detected = Boolean(pose.detected);
    }

    drawOverlay(canvasRef.current, video, {
      handLandmarks,
      faceLandmarks,
      dotPosition,
      progress: taskProgress,
      now
    });

    if (now - lastUiRef.current > 120) {
      setProgress(taskProgress);
      setMetrics({ motion: motion.motion, detected });
      setLiveSignals(liveSnapshot);
      setTrustScore(computeLiveTrust(activeIndexRef.current, taskProgress, resultsRef.current, liveSnapshot, detected));
      lastUiRef.current = now;
    }

    if (taskProgress >= 1) {
      finishActiveTask();
      return;
    }

    rafRef.current = requestAnimationFrame(runFrame);
  }

  async function finishActiveTask() {
    const sessionValue = sessionRef.current;
    const task = sessionValue.tasks[activeIndexRef.current];
    const taskResult = task.type === 'hand'
      ? finalizeHandTask(taskStatsRef.current, task)
      : finalizeFaceTask(taskStatsRef.current, task);

    resultsRef.current[task.id] = taskResult;
    logEvent(`${task.title} — ${taskResult.passed ? 'passed' : 'failed'}`);
    setOutcomes(Object.values(resultsRef.current));
    setProgress(1);

    if (activeIndexRef.current < sessionValue.tasks.length - 1) {
      activeIndexRef.current += 1;
      const nextTask = sessionValue.tasks[activeIndexRef.current];
      taskStatsRef.current = createTaskStats(nextTask);
      taskStartRef.current = performance.now() + PREP_MS;
      lastUiRef.current = 0;
      setActiveIndex(activeIndexRef.current);
      setProgress(0);
      setPrepCountdown(Math.ceil(PREP_MS / 1000));
      rafRef.current = requestAnimationFrame(runFrame);
      return;
    }

    await complete();
  }

  async function complete() {
    runningRef.current = false;
    setPhase('completing');
    const values = Object.values(resultsRef.current);
    const hand = values.find((item) => item.type === 'hand') || failedCheck('hand');
    const faceOutcomes = values.filter((item) => item.type === 'face');
    const eye = combineFaceOutcomes(faceOutcomes);
    const liveness = livenessRef.current.finalize();
    const live = liveSignalsRef.current || {};
    liveness.metrics = {
      ...liveness.metrics,
      head_movement: (live.head_movement ?? 0) / 100,
      face_depth: (live.face_depth ?? 0) / 100,
      light_consistency: (live.light_consistency ?? 0) / 100
    };

    try {
      const apiResult = await completeSession(sessionRef.current.session_id, {
        hand: toApiCheck(hand),
        eye: toApiCheck(eye),
        liveness,
        device: collectDeviceFingerprint()
      });
      logEvent('Verification Completed');
      setTimeline([...timelineRef.current]);
      setResult(apiResult);
      setPhase('done');
      stopCamera();
    } catch (err) {
      setError(err.message);
      setPhase('error');
      stopCamera();
    }
  }

  return (
    <div className="verify-page">
      <section className="verify-intro">
        <div>
          <span className="intro-eyebrow"><ScanLine size={14} /> Advanced Human Verification</span>
          <h1>Bu sıradan bir CAPTCHA değil.</h1>
          <p>İki kısa hareket, gerçek zamanlı AI liveness analizi ve tek bir Human Score. Görüntünüz cihazınızdan asla ayrılmaz.</p>
        </div>
        <div className="session-clock" title="Oturum süresi">
          <Clock3 size={18} />
          <span>Oturum</span>
          <strong>{formatDuration(sessionRemaining)}</strong>
        </div>
      </section>

      <div className="verify-workspace">
        <div className="capture-column">
          <CameraStage
            videoRef={videoRef}
            canvasRef={canvasRef}
            phase={phase}
            modelMessage={modelMessage}
            error={error}
            metrics={metrics}
            liveSignals={liveSignals}
            activeTask={activeTask}
            prepCountdown={prepCountdown}
            trustScore={trustScore}
          />

          <div className="capture-actions">
            <button className="primary start-button" type="button" onClick={start} disabled={!canStart}>
              {phase === 'loading' || phase === 'completing'
                ? <Loader2 className="spin" size={20} />
                : <Camera size={20} />}
              {phase === 'done' ? 'Yeni doğrulama başlat' : 'Doğrulamayı başlat'}
            </button>
            <button className="icon-button" type="button" onClick={reset} aria-label="Doğrulamayı sıfırla" title="Sıfırla">
              <RotateCcw size={20} />
            </button>
          </div>
        </div>

        <aside className="workflow-column" aria-label="Doğrulama akışı">
          <TaskCard
            task={activeTask}
            tasks={session?.tasks || []}
            activeIndex={activeIndex}
            progress={progress}
            outcomes={outcomes}
            phase={phase}
            metrics={metrics}
            liveSignals={liveSignals}
            prepCountdown={prepCountdown}
            activeTask={activeTask}
            result={result}
          />
          <ScoreResult result={result} timeline={timeline} />
        </aside>
      </div>

      <TrustStrip />
    </div>
  );
}

function TrustStrip() {
  const items = [
    { icon: EyeOff, text: 'Camera data never leaves your device' },
    { icon: ShieldCheck, text: 'Privacy First Verification' },
    { icon: Cpu, text: 'Local AI Analysis' },
    { icon: Lock, text: 'No Biometric Storage' },
    { icon: Globe, text: 'GDPR Friendly' },
    { icon: ScanLine, text: 'Zero Image Retention' }
  ];
  return (
    <section className="trust-strip" aria-label="Gizlilik ve güvenlik garantileri">
      {items.map(({ icon: Icon, text }) => (
        <span className="trust-chip" key={text}>
          <Icon size={15} /> {text}
        </span>
      ))}
    </section>
  );
}

function useSessionCountdown(expiresAt) {
  const [remaining, setRemaining] = React.useState(180);

  React.useEffect(() => {
    if (!expiresAt) {
      setRemaining(180);
      return undefined;
    }

    const update = () => {
      const seconds = Math.max(0, Math.ceil((new Date(expiresAt).getTime() - Date.now()) / 1000));
      setRemaining(seconds);
    };

    update();
    const interval = window.setInterval(update, 1000);
    return () => window.clearInterval(interval);
  }, [expiresAt]);

  return remaining;
}

function formatDuration(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60).toString().padStart(2, '0');
  const seconds = Math.floor(totalSeconds % 60).toString().padStart(2, '0');
  return `${minutes}:${seconds}`;
}

function formatCameraError(error) {
  const message = String(error?.message || '').toLowerCase();
  if (error?.name === 'NotAllowedError' || message.includes('permission denied')) {
    return 'Kamera izni verilmedi. Tarayıcı ayarlarından izni açıp yeniden deneyin.';
  }
  if (error?.name === 'NotFoundError') {
    return 'Kullanılabilir bir kamera bulunamadı.';
  }
  if (error?.name === 'NotReadableError') {
    return 'Kamera başka bir uygulama tarafından kullanılıyor olabilir.';
  }
  return error?.message || 'Kamera veya model yükleme hatası.';
}

function toApiCheck(item) {
  return {
    task_id: item.task_id,
    passed: item.passed,
    confidence: item.confidence,
    metrics: item.metrics
  };
}

function computeLiveTrust(activeIndex, taskProgress, results, live, detected) {
  const done = Object.values(results || {});
  const passedDone = done.filter((r) => r.passed).length;
  const liveAvg = ((live?.blink_detection || 0) + (live?.head_movement || 0) + (live?.face_depth || 0)) / 300;

  let s = 30;
  s += passedDone * 26;
  s += taskProgress * 18 * (detected ? 1 : 0.55);
  s += liveAvg * 18;

  return Math.max(0, Math.min(97, Math.round(s)));
}

// İki yüz aşamasını (follow_dot + look_both) tek bir eye kontrolünde birleştirir.
function combineFaceOutcomes(outcomes) {
  if (!outcomes.length) return failedCheck('face');
  const passed = outcomes.every((o) => o.passed);
  const confidence = outcomes.reduce((s, o) => s + (o.confidence || 0), 0) / outcomes.length;
  const metrics = {};
  let detected = 0;
  let samples = 0;
  for (const o of outcomes) {
    detected += Number(o.metrics?.detected_frames || 0);
    samples += Number(o.metrics?.sample_frames || 0);
    Object.assign(metrics, o.metrics || {});
  }
  metrics.detected_frames = detected;
  metrics.sample_frames = samples;
  metrics.stages = outcomes.map((o) => ({ task_id: o.task_id, passed: o.passed }));
  // task_id, oturumdaki bir face görevine eşleşmeli (follow_dot ilk aşama).
  return {
    task_id: outcomes[0].task_id,
    type: 'face',
    passed,
    confidence,
    metrics
  };
}

function failedCheck(type) {
  return {
    task_id: '',
    type,
    passed: false,
    confidence: 0,
    metrics: {}
  };
}
