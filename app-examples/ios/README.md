English | [简体中文](README.zh-CN.md)

# iOS Example (Swift)

## Usage

1. Create a new **App** in Xcode (Storyboard / UIKit).
2. Add `ViewController.swift` to the project and set the initial ViewController's Class to `ViewController` in the Storyboard.
3. Allow local HTTP sandbox traffic in `Info.plist`:

```xml
<key>NSAppTransportSecurity</key>
<dict>
  <key>NSAllowsLocalNetworking</key>
  <true/>
</dict>
```

4. Start the local mock sandbox (see [`../README.md`](../README.md) "Local Mock Sandbox": `node sandbox/server.mjs`); iOS simulator can use `http://127.0.0.1:8090`.
5. Run the app: Create → Poll / Simulate → Open `pay_url`.

## Notes

- Pure `URLSession` + `JSONSerialization`, no third-party dependencies.
- For physical devices, use your LAN IP and limit ATS exceptions to development.
- The example puts the sandbox API key in the client; in production, create payments on your game server.
