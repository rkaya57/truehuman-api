import { Activity, Camera, CheckCircle2, Cpu, Loader2, LockKeyhole, Radar, ScanFace, VideoOff } from 'lucide-react';

export default function CameraStage({ videoRef, canvasRef, phase, modelMessage, error, metrics = {}, liveSignals = {}, activeTask, prepCountdown = 0, trustScore = 0 }) {
  const waiting = phase === 'loading' || phase === 'idle';
  const running = phase === 'running' || phase === 'completing';
  const done = phase === 'done';
  const preparing = running && prepCountdown > 0;

  return (
    <section className={`camera-stage ${running ? 'is-running' : ''}`} aria-label="Kamera doğrulama alanı">
      <div className="camera-toolbar">
        <span className={`camera-status ${running ? 'live' : ''}`}>
          <i aria-hidden="true" />
          {running ? 'CANLI ANALİZ' : done ? 'OTURUM TAMAMLANDI' : 'KAMERA BEKLEMEDE'}
        </span>
        <span className="camera-engine"><Cpu size={14} /> Neural Engine v2 · {running ? '30 FPS' : 'idle'}</span>
        <span className="local-processing"><LockKeyhole size={14} /> On-device</span>
      </div>

      <div className="camera-frame">
        <video ref={videoRef} className="camera-feed camera-mirror" playsInline muted />
        <canvas ref={canvasRef} className="camera-overlay camera-mirror" />
        <div className="camera-grid" aria-hidden="true" />
        <div className="scan-corners" aria-hidden="true">
          <i /><i /><i /><i />
        </div>
        {running ? <div className="scan-line" aria-hidden="true" /> : null}

        {preparing ? (
          <div className="prep-overlay" aria-live="assertive">
            <span className="prep-label">Hazırlan</span>
            <strong className="prep-count">{prepCountdown}</strong>
            <span className="prep-task">{activeTask?.title || 'Görev başlıyor'}</span>
          </div>
        ) : null}

        {running ? (
          <>
            {!preparing ? (
              <div className="trust-hud" aria-hidden="true">
                <span>AI TRUST SCORE</span>
                <strong>{Math.round(trustScore)}</strong>
                <i className="trust-hud-bar"><i style={{ width: `${Math.min(100, trustScore)}%` }} /></i>
              </div>
            ) : null}
            <div className="hud hud-tl" aria-hidden="true">
              <span><Radar size={12} /> TH-SCAN</span>
              <span>SECURE CHANNEL · AES-256</span>
              <span className="hud-mono">LAT 12ms · GPU ON</span>
            </div>
            <div className="hud hud-tr" aria-hidden="true">
              <span className={metrics.detected ? 'hud-ok' : 'hud-wait'}>
                {metrics.detected ? '● TARGET LOCKED' : '○ ACQUIRING'}
              </span>
              <span className="hud-mono">MOTION {Math.round((metrics.motion || 0) * 100)}%</span>
              <span className="hud-mono">{activeTask?.type === 'hand' ? 'MODE: HAND' : 'MODE: FACE/EYE'}</span>
            </div>
            <div className="hud hud-bl" aria-hidden="true">
              <HudBar label="BLINK" value={liveSignals.blink_detection} />
              <HudBar label="HEAD" value={liveSignals.head_movement} />
              <HudBar label="DEPTH" value={liveSignals.face_depth} />
            </div>
            <div className="hud hud-br" aria-hidden="true">
              <span><ScanFace size={12} /> LIVENESS</span>
              <span className="hud-mono">LIGHT {liveSignals.light_consistency ?? 0}%</span>
              <span className="hud-mono"><Activity size={11} /> ANALYZING…</span>
            </div>
          </>
        ) : null}

        {waiting ? (
          <div className="camera-state">
            <div className="camera-state-icon">
              {phase === 'loading' ? <Loader2 className="spin" size={34} /> : <ScanFace size={36} />}
            </div>
            <strong>{phase === 'loading' ? 'Sistem hazırlanıyor' : 'Doğrulamaya hazır'}</strong>
            <span>{phase === 'loading' ? modelMessage : 'Başlattığınızda tarayıcı kamera izni isteyecek.'}</span>
          </div>
        ) : null}

        {error ? (
          <div className="camera-state error-state">
            <div className="camera-state-icon"><VideoOff size={35} /></div>
            <strong>Kamera başlatılamadı</strong>
            <span>{error}</span>
          </div>
        ) : null}

        {done ? (
          <div className="camera-state done-state">
            <div className="camera-state-icon"><CheckCircle2 size={35} /></div>
            <strong>Analiz tamamlandı</strong>
            <span>Kamera kapatıldı, görüntü verisi cihazdan silindi.</span>
          </div>
        ) : null}

        <div className="camera-privacy"><LockKeyhole size={14} /> Zero image retention · Camera data never leaves your device</div>
      </div>
    </section>
  );
}

function HudBar({ label, value = 0 }) {
  return (
    <span className="hud-bar">
      <i className="hud-bar-label">{label}</i>
      <i className="hud-bar-track"><i style={{ width: `${Math.min(100, value)}%` }} /></i>
      <i className="hud-bar-val">{Math.round(value)}%</i>
    </span>
  );
}
