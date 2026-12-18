# Nexora Interactive — Build, Backend & Play Store Deployment Guide

## 1. Project Structure
- `frontend/index.html` — Complete self-contained application (all 6 games, 8 languages, 27 country themes, 100,000 procedural levels/game, coin ledger, daily reward, spin wheel, stats in IST, quests, events, refer & earn, auto-save/resume).
- `backend/server.js` — Zero-dependency Node.js (>=18) REST API with sequential `BQR001` IDs, `scrypt` password hashing, HMAC tokens, server-side coin ledger, 24h Daily Reward lock, 3h Spin Token RNG, Referral validation, and Admin CMS.
- `android/` — Android Studio / Capacitor-ready WebView wrapper with `onPause`/`onStop` lifecycle auto-save hooks and portrait lock.
- `assets/` — Official Nexora Interactive (`nexora_logo.png`) and Brain Quest (`brain_quest_logo.png`) artwork.

## 2. Running the Backend Server
```bash
cd backend
export PORT=8080
export NEXORA_TOKEN_SECRET="replace-with-32-byte-random-secret"
export NEXORA_ADMIN_SECRET="replace-with-admin-secret"
node server.js
```
Run automated tests:
```bash
cd backend && node test_backend.js
```

## 3. Building the Android APK & Release AAB
1. Copy `frontend/index.html` into `android/app/src/main/assets/public/index.html`.
2. Open the `android/` folder in **Android Studio**.
3. Wait for Gradle sync to complete.
4. For testing APK: **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
5. For Google Play Store Release AAB: **Build → Generate Signed Bundle / APK → Android App Bundle (`.aab`)**, sign with your Play Store upload keystore.

## 4. Configuring the Published Play Store Referral URL
In `frontend/index.html`, update `APP_CONFIG.PLAY_STORE_URL` once your Google Play listing is live:
```js
const APP_CONFIG = {
  PLAY_STORE_URL: "https://play.google.com/store/apps/details?id=com.nexorainteractive.brainquest",
  SUPPORT_EMAIL: "nexorainteractive204support@gmail.com"
};
```
Referral links automatically append `?referrer=NX-BQR001` without modifying any other code.
