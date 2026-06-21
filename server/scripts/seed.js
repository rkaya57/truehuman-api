// Demo verisi üretici: son 14 güne yayılmış gerçekçi doğrulama kayıtları ekler.
// Kullanım: npm run seed   (mevcut kayıtlara eklenir; --reset ile önce temizler)
import { randomUUID } from 'node:crypto';
import { db } from '../src/db/database.js';
import { generateVerificationId } from '../src/utils/score.js';

const reset = process.argv.includes('--reset');
const COUNT = Number(process.env.SEED_COUNT || 140);

if (reset) {
  db.exec("DELETE FROM sessions");
  console.log('Mevcut oturum kayıtları temizlendi.');
}

const handTasks = ['ok_sign', 'two_fingers', 'show_three_fingers', 'show_palm', 'make_fist', 'thumbs_up'];
const faceTasks = ['blink_twice', 'look_right_center', 'look_left_center', 'follow_dot'];
const rand = (min, max) => min + Math.random() * (max - min);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const round1 = (v) => Math.round(v * 10) / 10;

const insert = db.prepare(`
  INSERT INTO sessions (
    session_id, status, tasks_json, created_at, expires_at, completed_at,
    verification_id, verified, human_score, confidence, liveness, hand_check, eye_check,
    bot_risk, deepfake_risk, replay_attack_risk, synthetic_face_probability,
    eye_tracking_accuracy, device_trust, multi_account_risk, device_hash, trust_level, signals_json
  ) VALUES (
    @session_id, 'completed', @tasks_json, @created_at, @expires_at, @completed_at,
    @verification_id, @verified, @human_score, @confidence, @liveness, @hand_check, @eye_check,
    @bot_risk, @deepfake_risk, @replay_attack_risk, @synthetic_face_probability,
    @eye_tracking_accuracy, @device_trust, @multi_account_risk, @device_hash, @trust_level, @signals_json
  )
`);

let inserted = 0;
for (let i = 0; i < COUNT; i += 1) {
  // Günleri son 14 güne dağıt, son güne doğru yoğunlaştır.
  const daysAgo = Math.floor(Math.pow(Math.random(), 1.5) * 14);
  const ts = new Date(Date.now() - daysAgo * 86400000 - Math.floor(rand(0, 86400000)));
  const isBot = Math.random() < 0.18;
  const isReview = !isBot && Math.random() < 0.12;
  const verified = !isBot && !isReview;

  const humanScore = isBot ? Math.round(rand(5, 45)) : isReview ? Math.round(rand(60, 74)) : Math.round(rand(78, 100));
  const confidence = verified ? Math.round(rand(90, 99)) : Math.round(rand(35, 72));
  const botRisk = humanScore >= 85 ? 'low' : humanScore >= 65 ? 'medium' : 'high';
  const deepfake = isBot ? round1(rand(18, 55)) : round1(rand(1, 6));
  const replay = isBot ? round1(rand(20, 90)) : round1(rand(1, 6));
  const synthetic = isBot ? round1(rand(12, 40)) : round1(rand(1, 5));
  const trustLevel = !verified ? (botRisk === 'high' ? 'LOW' : 'FAIR') : humanScore >= 90 ? 'EXCELLENT' : humanScore >= 80 ? 'GOOD' : 'FAIR';

  const row = {
    session_id: randomUUID(),
    tasks_json: JSON.stringify([
      { id: pick(handTasks), type: 'hand', order: 1 },
      { id: pick(faceTasks), type: 'face', order: 2 }
    ]),
    created_at: ts.toISOString(),
    expires_at: new Date(ts.getTime() + 180000).toISOString(),
    completed_at: ts.toISOString(),
    verification_id: generateVerificationId(),
    verified: verified ? 1 : 0,
    human_score: humanScore,
    confidence,
    liveness: verified || isReview ? 1 : 0,
    hand_check: verified ? 'passed' : Math.random() < 0.5 ? 'passed' : 'failed',
    eye_check: verified ? 'passed' : Math.random() < 0.5 ? 'passed' : 'failed',
    bot_risk: botRisk,
    deepfake_risk: deepfake,
    replay_attack_risk: replay,
    synthetic_face_probability: synthetic,
    eye_tracking_accuracy: verified ? Math.round(rand(86, 99)) : Math.round(rand(20, 70)),
    device_trust: isBot ? Math.round(rand(20, 60)) : Math.round(rand(80, 100)),
    multi_account_risk: isBot ? round1(rand(15, 60)) : round1(rand(1, 8)),
    device_hash: `D-${Math.floor(rand(0, 0xffffff)).toString(16).padStart(6, '0')}`,
    trust_level: trustLevel,
    signals_json: JSON.stringify({ seeded: true })
  };
  insert.run(row);
  inserted += 1;
}

console.log(`${inserted} demo doğrulama kaydı eklendi.`);
