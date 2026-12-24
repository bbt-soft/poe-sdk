English | [简体中文](README.zh-CN.md)

# PoE App API Examples

This directory provides payment integration examples for Flutter, Unity, Cocos Creator, Godot, Android, and iOS. All examples share the same REST flow.

## Examples

| Example | Stack | Description |
|---|---|---|
| [`flutter/`](flutter/) | Flutter/Dart | Minimal UI example using the [`../sdk/client/flutter/`](../sdk/client/flutter/) package |
| [`unity/`](unity/) | Unity/C# | `UnityWebRequest` + OnGUI demo |
| [`cocos-creator/`](cocos-creator/) | Cocos Creator 3.x/TS | Pure TS client + component example |
| [`godot/`](godot/) | Godot 4/GDScript | `HTTPRequest` client + scene script |
| [`android/`](android/) | Android/Kotlin | `HttpURLConnection` + native UI |
| [`ios/`](ios/) | iOS/Swift | `URLSession` + native UI |

Unreal and other engines can use the same REST API directly; see [`../docs/API.md`](../docs/API.md).

## Configuration

- `baseUrl`: the App API service root URL provided by the platform (the SDK appends `/v1/app/...`); local sandbox: `http://127.0.0.1:8090`
- `apiKey`: the merchant API key assigned by the platform
- Android emulator uses `http://10.0.2.2:8090` to reach the host; iOS simulator/desktop uses `http://127.0.0.1:8090`
- In production, keep the API key on your merchant backend only; clients should only receive `pay_id`, `pay_url`, and `deeplink` created by your backend

## Payment Flow

```
1. Merchant backend      POST /v1/app/pay             -> pay_id + pay_url
2. Player opens pay_url (wallet deep link / QR code / cashier page)
3. Merchant polls        GET /v1/app/pay/{id}?wait=30s
4. On confirmed          -> grant items/entitlements per your risk policy (not protocol BFT finality)
5. Optional POST /v1/app/pay/{id}/finalize -> finalized (merchant settlement policy state)
```

Payment status semantics: `pending` (created) → `included` (observed in an L1 block / L2 Hub ledger) → `confirmed` (confirmation policy met, `POE_APP_API_CONFIRMATIONS` defaults to 6) → `finalized` (merchant explicitly settled); `expired` / `failed` are failure states. `?wait=` keeps waiting while `pending`/`included`.

## Local Mock Sandbox

This repository includes a zero-dependency Node mock server at [`../sandbox/server.mjs`](../sandbox/server.mjs) for local SDK/UI integration (no chain connection, no webhooks, in-memory state):

```bash
# Run from the poe-sdk repository root
node sandbox/server.mjs
```

It listens on `http://127.0.0.1:8090` by default, with sandbox API key `sk_test`, app_id `my_game`, and payee `100`. Override with `POE_SANDBOX_*` environment variables; see [`../sandbox/README.md`](../sandbox/README.md).

For sandbox integration, step 2 can be skipped:

```
POST /v1/sandbox/pay/{id}/simulate   -> status = confirmed (no chain interaction; finalize explicitly afterwards)
```

- The examples default `baseUrl` to `http://127.0.0.1:8090`.
- Android emulator uses `http://10.0.2.2:8090`; for physical devices use your LAN IP and allow it through the firewall.
- To use the platform-hosted App API sandbox, set `baseUrl` / `apiKey` to the values assigned by the platform.

## Verification Status

| Example/Package | Verification |
|---|---|
| Flutter client SDK | `cd ../sdk/client/flutter && flutter test` passed |
| Flutter example | `flutter analyze` passed |
| Cocos Creator client | `tsc --noEmit` passed |
| Android | Compiled with `kotlinc` + Android SDK `android.jar` |
| Unity / Godot / iOS | Source provided; run in the corresponding engine/Xcode environment |

## Security Warning

Examples put the **sandbox API key** in the client for convenience. Do **not** do this in production:

- Keep the merchant API key on your game server/backend;
- Give clients only short-lived payment references (e.g. your backend creates the payment and returns `pay_id`/`pay_url`);
- Never embed production keys in Unity/Android/iOS/Cocos/Godot builds.
