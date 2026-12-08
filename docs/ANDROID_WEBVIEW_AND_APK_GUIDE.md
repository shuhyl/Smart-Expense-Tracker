# আয়-ব্যয় খাতা | Smart Khata Pro — Android WebView & Signed APK Guide

## 1. Architecture Overview

`Smart Khata Pro` combines a **100% offline modular HTML5 / CSS3 / Vanilla JS** personal finance application (`app/src/main/assets/khata/`) with a **native Android Hybrid WebView wrapper** (`app/src/main/java/com/example/MainActivity.kt`):

- **Primary Persistence (`IndexedDB`)**: `SmartKhataProDB` stores `transactions`, `accounts`, `categories`, `budgets`, `savings`, `debts`, `recurring`, and `meta`.
- **Lightweight Preferences (`localStorage`)**: `khata_prefs_v2` caches language/theme settings for flicker-free startup; legacy `khata_v1` data is safely migrated on first launch without deleting the original key.
- **Secure Context in WebView**: `MainActivity.kt` intercepts requests to `https://appassets.androidplatform.net/assets/...` and serves them from local `assets/`. This gives the WebView a secure `https://` origin so **IndexedDB** and **Web Crypto (`crypto.subtle` PBKDF2-SHA256 PIN hashing)** work offline without `file://` limitations.
- **Zero Internet / Zero Broad Storage Permissions**: External network requests are blocked in `shouldInterceptRequest`. File import/export uses Android's zero-permission **Storage Access Framework (SAF)** (`CreateDocument` / `OpenDocument`).

---

## 2. Android WebView Bridge API (`window.KhataBridge`)

| Bridge Method / Hook | Direction | Purpose |
|---|---|---|
| `KhataBridge.exportFile(name, mime, content)` | JS → Android | Opens Android SAF `CreateDocument` dialog to save JSON/CSV files |
| `KhataBridge.openFilePicker()` | JS → Android | Opens SAF `OpenDocument`; returns content via `window.khataImportFileContent(name, text)` |
| `KhataBridge.printDocument(title)` | JS → Android | Launches `PrintManager` with `webView.createPrintDocumentAdapter()` for PDF export |
| `KhataBridge.isBiometricAvailable()` | JS → Android | Checks device biometric hardware (`BiometricManager`) |
| `KhataBridge.authenticateBiometric(title, sub)` | JS → Android | Shows native `BiometricPrompt`; returns result to `window.__khataBiometricCallback(bool)` |
| `window.khataAndroidBack()` | Android → JS | Handles system Back press across modals, subviews, and tabs before exiting |
| `window.khataSetSafeArea(topDp, bottomDp)` | Android → JS | Syncs `WindowInsetsCompat` system bar & IME heights to CSS `--safe-top` / `--safe-bottom` |
| `window.khataAppPaused()` / `khataAppResumed()` | Android → JS | Tracks background duration for configurable PIN auto-lock timeout |

---

## 3. Building a Signed Release APK / AAB

1. **Generate an Upload Keystore** (one-time, keep safe & never commit to version control):
   ```bash
   keytool -genkey -v -keystore my-upload-key.jks -keyalg RSA -keysize 2048 -validity 10000 -alias upload
   ```
2. **Set Signing Environment Variables** (or configure via AI Studio Secrets / CI):
   ```bash
   export KEYSTORE_PATH="$(pwd)/my-upload-key.jks"
   export STORE_PASSWORD="<your-keystore-password>"
   export KEY_PASSWORD="<your-key-password>"
   ```
3. **Build Signed Release APK / App Bundle**:
   ```bash
   ./gradlew :app:assembleRelease   # Outputs app/build/outputs/apk/release/app-release.apk
   ./gradlew :app:bundleRelease     # Outputs app/build/outputs/bundle/release/app-release.aab (for Google Play)
   ```

---

## 4. Security & Known Limitations

- **PIN Lock Scope**: PINs (4–6 digits) are hashed with salted PBKDF2-SHA256 (`100,000` iterations). However, an app-level PIN inside a local HTML/IndexedDB app is **not equivalent to full-device hardware encryption**; rooted devices or raw storage inspection can still inspect unencrypted IndexedDB records. Keep JSON backups in a secure location.
- **Biometric API Level**: Native framework `BiometricPrompt` requires Android 9 (API 28+); on Android 7–8 devices (API 24–27), the app gracefully falls back to PIN unlock.
- **Standalone HTML Usage**: If you open `app/src/main/assets/khata/index.html` directly over `file://` in a desktop browser, `crypto.subtle` may be unavailable in insecure contexts, so `security.js` automatically falls back to salted pure-JS SHA-256 while preserving full IndexedDB and Blob download/print functionality.
