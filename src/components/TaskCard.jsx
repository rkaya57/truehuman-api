import { Check, CircleDashed, Crosshair, Eye, Hand, Radio, ShieldCheck, X } from 'lucide-react';

function iconForTask(t) {
  if (t.type === 'hand') return Hand;
  if (t.id === 'follow_dot') return Crosshair;
  return Eye;
}

export default function TaskCard({ task, tasks, activeIndex, progress, outcomes, phase, metrics, liveSignals = {}, prepCountdown = 0, result }) {
  const taskSteps = (tasks || []).map((t, index) => ({
    key: t.id,
    isLiveness: false,
    icon: iconForTask(t),
    title: t.title,
    instruction: t.instruction,
    outcome: outcomes.find((o) => o.task_id === t.id),
    state: getTaskState(index, activeIndex, outcomes.find((o) => o.task_id === t.id), phase)
  }));

  const steps = [
    ...taskSteps,
    {
      key: 'liveness',
      isLiveness: true,
      icon: ShieldCheck,
      title: 'Canlılık analizi',
      instruction: 'Doğal mikro hareketler ve tekrar sinyalleri tek bir güven skoruna dönüştürülür.',
      outcome: null,
      state: phase === 'done' ? (result?.liveness ? 'complete' : 'failed') : phase === 'completing' ? 'active' : 'upcoming'
    }
  ];

  return (
    <section className="workflow-panel">
      <div className="workflow-head">
        <div>
          <h2>Doğrulama akışı</h2>
          <p>El + iki aşamalı yüz testi ve canlılık analizi</p>
        </div>
        <CircleDashed size={20} />
      </div>

      <div className="timeline">
        {steps.map((step, index) => {
          const Icon = step.icon;

          return (
            <article className={`timeline-step ${step.state}`} key={step.key}>
              <div className="step-rail" aria-hidden="true">
                <span>
                  {step.state === 'complete' ? <Check size={18} /> : step.state === 'failed' ? <X size={17} /> : index + 1}
                </span>
              </div>

              <div className="step-content">
                <div className="step-title-row">
                  <Icon size={22} strokeWidth={1.8} />
                  <h3>{step.title}</h3>
                  <StatusLabel state={step.state} outcome={step.outcome} />
                </div>
                <p>{step.instruction}</p>

                {step.state === 'active' && !step.isLiveness ? (
                  <div className="active-signals">
                    <div className="task-progress" aria-label={`Görev ilerlemesi yüzde ${Math.round(progress * 100)}`}>
                      <span style={{ width: `${Math.min(100, progress * 100)}%` }} />
                    </div>
                    <div className="signal-row">
                      <span><Radio size={15} /> Algılama</span>
                      <strong>{metrics.detected ? 'Aktif' : phase === 'running' ? 'Aranıyor' : 'Hazırlanıyor'}</strong>
                    </div>
                    <div className="signal-row">
                      <span><ActivityDot active={metrics.motion > 0.02} /> Hareket</span>
                      <strong>{phase === 'running' ? `%${Math.round(metrics.motion * 100)}` : '--'}</strong>
                    </div>
                  </div>
                ) : null}

                {step.state === 'active' && step.isLiveness ? (
                  <div className="analysis-running"><i /> Sinyaller değerlendiriliyor</div>
                ) : null}

                {step.state === 'active' && !step.isLiveness && phase === 'running' && prepCountdown > 0 ? (
                  <div className="prep-inline"><span>Hazırlan</span><strong>{prepCountdown}</strong></div>
                ) : null}

                {step.state === 'active' && !step.isLiveness && phase === 'running' && prepCountdown === 0 ? (
                  <div className="live-meters" aria-label="Canlılık analizi göstergeleri">
                    <LiveMeter label="Blink Detection" value={liveSignals.blink_detection} />
                    <LiveMeter label="Head Movement" value={liveSignals.head_movement} />
                    <LiveMeter label="Face Depth" value={liveSignals.face_depth} />
                  </div>
                ) : null}

                {step.outcome ? (
                  <div className="step-result">
                    Güven: <strong>%{Math.round(step.outcome.confidence * 100)}</strong>
                  </div>
                ) : null}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

function getTaskState(index, activeIndex, outcome, phase) {
  if (outcome) return outcome.passed ? 'complete' : 'failed';
  if (phase === 'idle') return index === 0 ? 'ready' : 'upcoming';
  if (phase === 'error') return index === 0 ? 'ready' : 'upcoming';
  if (phase === 'loading') return index === 0 ? 'active' : 'upcoming';
  if (phase === 'running' && index === activeIndex) return 'active';
  if (index < activeIndex) return 'complete';
  return 'upcoming';
}

function StatusLabel({ state, outcome }) {
  const labels = {
    ready: 'Hazır',
    active: 'Aktif',
    complete: outcome?.passed === false ? 'Tamamlandı' : 'Geçti',
    failed: 'Kaldı',
    upcoming: 'Sırada'
  };

  return <span className={`step-status ${state}`}><i />{labels[state]}</span>;
}

function ActivityDot({ active }) {
  return <i className={active ? 'activity-dot active' : 'activity-dot'} aria-hidden="true" />;
}

function LiveMeter({ label, value = 0 }) {
  const pct = Math.round(Math.min(100, Math.max(0, value)));
  const filled = Math.round(pct / 10);
  return (
    <div className="live-meter">
      <span className="live-meter-label">{label}</span>
      <span className="live-meter-bar">
        <span className="live-meter-fill" style={{ width: `${pct}%` }} />
        <span className="live-meter-blocks" aria-hidden="true">
          {Array.from({ length: 10 }).map((_, i) => (
            <i key={i} className={i < filled ? 'on' : ''} />
          ))}
        </span>
      </span>
      <span className="live-meter-val">{pct}%</span>
    </div>
  );
}
