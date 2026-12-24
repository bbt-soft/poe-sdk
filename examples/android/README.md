English | [简体中文](README.zh-CN.md)

# Android Example (Kotlin)

## Usage

1. Create a new **Empty Activity** in Android Studio (Kotlin; no AppCompat required).
2. Replace `MainActivity.kt` under `app/src/main/java/com/example/poepay/` (adjust for your package name).
3. Add to `AndroidManifest.xml`:

```xml
<uses-permission android:name="android.permission.INTERNET"/>

<application
    android:usesCleartextTraffic="true"
    ... >
```

`usesCleartextTraffic` is only for the local `http://` sandbox; use HTTPS and remove it in production.

4. Start the local mock sandbox (see [`../README.md`](../README.md) "Local Mock Sandbox": `node sandbox/server.mjs`); the emulator reaches the host at `http://10.0.2.2:8090` by default.
5. Run the app: Create → Poll / Simulate → Open `pay_url`.

## Notes

- Pure `HttpURLConnection`, no third-party network library.
- `org.json` is built into Android.
- The example puts the sandbox API key in the client; in production, create payments on your game server.
