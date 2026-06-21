# TrueHuman · Human Verification Platform

TrueHuman, klasik CAPTCHA yerine tarayıcı kamerası üzerinden el ve göz/yüz görevleriyle insan canlılığı, deepfake riski ve bot riski skorlayan bir doğrulama platformudur.

Tüm kamera analizi cihaz üzerinde (on-device) çalışır; yalnızca analiz sinyalleri API'ye gönderilir. Görüntü verisi sunucuya gönderilmez ve saklanmaz (zero image retention).

Bu proje biyometrik kimlik doğrulama iddiası taşımaz. Amaç, rastgele görevler ve yerel hareket analiziyle açıklanabilir bir `human_score` ve AI risk analizi üretmektir.

## Öne çıkan özellikler

- **Human Score** (0–100) animasyonlu sonuç ekranı, **Confidence** ve benzersiz **Verification ID** (`TH-XXXX-XXXX`).
- **AI Risk Analysis**: gerçek sinyallerden türetilen Deepfake Risk, Replay Attack Risk, Synthetic Face Probability ve `SECURE` rozeti.
- **Eye Tracking Accuracy** ve canlı **Blink / Head Movement / Face Depth** göstergeleri.
- Futuristik kamera HUD'u: yüz mesh, el iskeleti, tarama çizgileri, köşe teknik detayları, parlayan göz takip noktası.
- Dark-first premium tema (glassmorphism) + aydınlık mod toggle, tam responsive / mobil uyumlu.
- Genişletilmiş **API Dashboard**: ortalama deepfake/replay risk, son 24 saat & 7 gün, bot tespit, SVG trend grafikleri ve Verification ID ile sorgulama.
- **Çok sayfalı SaaS**: Landing (hero, how it works, features), Enterprise (sektör çözümleri + API örnekleri), Developer Portal (API key, docs, JS/Python/cURL SDK), Verification ve Dashboard — hash tabanlı routing.
- **Verification Badge** (VERIFIED HUMAN / HIGH BOT RISK / REVIEW REQUIRED), yarım daire renk bölgeli gauge, canlı AI Trust Score, **Device Trust** ve **Multi-Account Risk** skorları.
- **PDF Verification Report** indirme (Verification ID, skorlar, riskler, QR kod) ve READY FOR use-case rozetleri.

> Not: PDF raporu tarayıcıda CDN üzerinden (esm.sh) `jspdf` ve `qrcode` ile üretilir; ek npm kurulumu gerektirmez ve internet bağlantısı ister.

## Teknoloji

- Frontend: React + Vite
- Backend: Node.js + Express
- Computer vision: MediaPipe Tasks Vision, Hand Landmarker, Face Landmarker
- Veritabanı: SQLite, Node.js yerleşik `node:sqlite`
- Güvenlik: Rate limit, kısa ömürlü session, kamera görüntüsü kaydetmeme

## Proje Yapısı

```txt
truehuman-api/
  server/
    src/
      db/database.js
      routes/admin.js
      routes/sessions.js
      utils/request.js
      utils/score.js
      utils/tasks.js
      config.js
      index.js
  src/
    components/
      AdminPanel.jsx
      CameraStage.jsx
      ScoreResult.jsx
      TaskCard.jsx
      VerificationScreen.jsx
    lib/
      analysis.js
      api.js
      visionLoader.js
    styles/app.css
    App.jsx
    main.jsx
  .env.example
  package.json
  vite.config.js
```

## Kurulum

Gereksinim: Node.js `22.12.0` veya daha yeni bir sürüm.

```bash
npm install
cp .env.example .env
npm run dev
```

Windows PowerShell script policy nedeniyle `npm` engellenirse:

```powershell
npm.cmd install
Copy-Item .env.example .env
npm.cmd run dev
```

Uygulama:

- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:4000`
- Admin panel: `http://localhost:5173/#admin`

## Ortam Değişkenleri

```env
PORT=4000
CLIENT_ORIGIN=http://localhost:5173
DATABASE_PATH=./server/data/truehuman.sqlite
SESSION_TTL_SECONDS=180
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX=120
SESSION_START_LIMIT_MAX=20
```

## API

### POST `/api/session/start`

Yeni doğrulama oturumu başlatır ve bir el görevi ile bir göz/yüz görevi döndürür.

Örnek cevap:

```json
{
  "session_id": "1dd3efce-ece9-4d1d-9c43-38f5b7032161",
  "expires_at": "2026-06-21T15:20:30.000Z",
  "ttl_seconds": 180,
  "tasks": [
    {
      "id": "show_three_fingers",
      "type": "hand",
      "title": "3 parmak göster",
      "instruction": "Elini kadraja al ve üç parmağını açık tut.",
      "duration_seconds": 6,
      "order": 1
    },
    {
      "id": "blink_twice",
      "type": "face",
      "title": "2 kez göz kırp",
      "instruction": "Yüzün kadrajdayken iki net göz kırpma yap.",
      "duration_seconds": 6,
      "order": 2
    }
  ],
  "privacy": "Camera frames stay in the browser. Only task analysis signals are sent to the API."
}
```

### POST `/api/session/complete`

Tarayıcıda hesaplanan analiz sinyallerini kaydeder ve skor üretir.

Örnek istek:

```json
{
  "session_id": "1dd3efce-ece9-4d1d-9c43-38f5b7032161",
  "checks": {
    "hand": {
      "task_id": "show_three_fingers",
      "passed": true,
      "confidence": 0.91,
      "metrics": {
        "pass_ratio": 0.82
      }
    },
    "eye": {
      "task_id": "blink_twice",
      "passed": true,
      "confidence": 0.88,
      "metrics": {
        "blink_count": 2
      }
    },
    "liveness": {
      "passed": true,
      "motion_score": 0.74,
      "replay_risk": 0.12,
      "frame_variance": 0.31
    }
  }
}
```

Örnek cevap:

```json
{
  "verified": true,
  "verification_id": "TH-ARKA-4D3M",
  "human_score": 94,
  "confidence": 98,
  "liveness": true,
  "hand_check": "passed",
  "eye_check": "passed",
  "bot_risk": "low",
  "eye_tracking_accuracy": 96,
  "device_trust": 95,
  "multi_account_risk": 3,
  "risk": {
    "deepfake_risk": 3,
    "replay_attack_risk": 1,
    "synthetic_face_probability": 2,
    "multi_account_risk": 3,
    "device_trust": 95,
    "secure": true
  },
  "live_signals": {
    "blink_detection": 100,
    "head_movement": 82,
    "face_depth": 91
  },
  "session_id": "1dd3efce-ece9-4d1d-9c43-38f5b7032161",
  "timestamp": "2026-06-21T15:18:40.000Z"
}
```

Risk skorları yapay sabit değerler değildir; istemcide ölçülen hareket, varyans, yinelenen kare, göz kırpma, bakış ve yüz derinliği sinyallerinden sunucuda türetilir.

### GET `/api/session/verify/:verification_id`

Verification ID ile tamamlanmış bir doğrulamanın sonucunu sorgular (büyük/küçük harf duyarsız). Bulunamazsa `404` döner.

```json
{
  "verification_id": "TH-ARKA-4D3M",
  "verified": true,
  "human_score": 94,
  "confidence": 98,
  "bot_risk": "low",
  "eye_tracking_accuracy": 96,
  "risk": { "deepfake_risk": 3, "replay_attack_risk": 1, "synthetic_face_probability": 2 },
  "timestamp": "2026-06-21T15:18:40.000Z"
}
```

### GET `/api/session/:id`

Belirli oturumun durumunu veya tamamlanmış sonucunu döndürür.

### GET `/api/admin/stats`

Admin istatistiklerini döndürür.

Örnek cevap:

```json
{
  "total_verifications": 24,
  "successful_verifications": 19,
  "failed_verifications": 5,
  "average_human_score": 82,
  "average_deepfake_risk": 4.2,
  "bots_detected": 3,
  "verifications_last_24h": 11,
  "recent": [
    {
      "session_id": "1dd3efce-ece9-4d1d-9c43-38f5b7032161",
      "verification_id": "TH-ARKA-4D3M",
      "timestamp": "2026-06-21T15:18:40.000Z",
      "verified": true,
      "human_score": 91,
      "confidence": 98,
      "liveness": true,
      "hand_check": "passed",
      "eye_check": "passed",
      "bot_risk": "low",
      "deepfake_risk": 3,
      "eye_tracking_accuracy": 96
    }
  ]
}
```

## MVP Notları

- Kamera frame'leri API'ye gönderilmez ve sunucuda saklanmaz.
- Rastgele görev seti sunucuda üretilir ve session ile eşleştirilir.
- Aynı veya sabit görüntü riskini artırmak için istemcide düşük çözünürlüklü frame imzası, hareket skoru ve varyans ölçülür.
- `human_score`, el görevi, göz/yüz görevi, liveness ve replay risk sinyallerinden hesaplanır.
- Eşikler MVP seviyesindedir; gerçek üretim kullanımı için cihaz, ışık, erişilebilirlik ve saldırı simülasyonu testleriyle kalibre edilmelidir.
