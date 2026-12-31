# Arcane Ascent v3 (Background Steps + Online Guild)

Includes:
- Dark purple & gold serif UI (`Today`, `Quest Log`, `Feats`, `Guild`)
- Online Guild sync (paste your Firebase Realtime Database URL into line 4 of `www/app.js`)
- Native Android **background step service** (`native-android/StepService.kt` + `StepTrackerPlugin.kt`) patched automatically by GitHub Actions

## Upload to GitHub
1. Upload all files/folders from this zip to your GitHub repo (`main` branch).
2. Make sure the workflow is at `.github/workflows/build-apk.yml`.
3. Open **Actions** → **Build Android APK** → **Run workflow**.
4. Download `arcane-steps-v3-apk` from **Artifacts**.


## New in v5
- **Private Rooms (Code System):** Tap **Create Room** in the Guild tab to get a 4-digit code, share it with 1 friend or a group, and compete privately on Daily Steps or Race to Archmage.
- **Public Free-for-All Leaderboard:** Still shows all players automatically via Firebase `/users`.
- **1v1 Duels & Wizard Intro Animation** included from v4, plus the **Java 17** GitHub Actions fix.

## New in v6
- **Create Room** now displays the 4-digit code immediately and prints a clear error message if `FIREBASE_DB_URL` is missing, offline, or blocked by Firebase rules.
