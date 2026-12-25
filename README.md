<h1 align="center">PoE Pay SDK</h1>

<h3 align="center">Official multi-language SDKs for the PoE App API — server-side Go, JavaScript, Java, and client-side Flutter/Dart.</h3>

<p align="center">
  <img src="https://img.shields.io/badge/Go-00ADD8.svg?logo=go&logoColor=white" alt="Go">
  <img src="https://img.shields.io/badge/JavaScript-F7DF1E.svg?logo=javascript&logoColor=black" alt="JavaScript">
  <img src="https://img.shields.io/badge/Java-ED8B00.svg?logo=openjdk&logoColor=white" alt="Java">
  <img src="https://img.shields.io/badge/Flutter-2DBCF2.svg?logo=flutter&logoColor=white" alt="Flutter">
  <img src="https://img.shields.io/badge/License-MIT-yellow.svg" alt="License">
</p>

<p align="center">
  <strong>English</strong> | <a href="README.zh-CN.md">简体中文</a>
</p>

---

> **PoE Pay SDK** — create payments, poll payment status, explicitly finalize, simulate sandbox payments, and verify webhooks across server-side Go, JavaScript, and Java, plus the client-side Flutter/Dart SDK.

> Repository: **[bbt-soft/poe-sdk](https://github.com/bbt-soft/poe-sdk)** · REST API reference: **[docs/API.md](docs/API.md)** · App examples: **[app-examples/README.md](app-examples/README.md)**

---

## Features

- **Multi-language SDKs** — server-side Go, JavaScript (ES module), Java 17+, and client-side Flutter/Dart (`poe_sdk`)
- **Full payment lifecycle** — `pending → included → confirmed → finalized`, plus `expired` / `failed`
- **Zero-dependency server SDKs** — no third-party dependencies in Go, JS, or Java; Flutter only depends on `http`
- **Webhook verification** — `X-PoE-Signature` HMAC-SHA256 helper (`WebhookVerifier`) in Java
- **Built-in local sandbox** — zero-dependency Node mock server (`node sandbox/server.mjs`)
- **App-side UI examples** — Flutter, Unity, Cocos Creator, Godot, Android, and iOS under `app-examples/`
- **Runnable Node.js examples** — standalone L1 RPC, wallet challenge signing, and L2 proof/anchor scripts under `examples/node/`

---

## Quick Start

```bash
# 1. clone the repository
git clone https://github.com/bbt-soft/poe-sdk.git
cd poe-sdk

# 2. start the local mock sandbox (terminal 1)
node sandbox/server.mjs
# defaults: http://127.0.0.1:8090 · API key sk_test · app_id my_game

# 3. run SDK tests (terminal 2)
cd sdk/server/go && go test ./...
cd ../js && npm test
cd ../../client/flutter && flutter pub get && flutter test
```

---

## SDKs

Server-side SDKs live under `sdk/server/`; the client-side Flutter/Dart SDK lives under `sdk/client/`. App-side UI examples live in [`app-examples/`](app-examples/README.md).

| Language | Location | Import / Package | Test |
|---|---|---|---|
| Go (server) | `sdk/server/go/poeapi` | `github.com/bbt-soft/poe-sdk/sdk/server/go/poeapi` | `cd sdk/server/go && go test ./...` |
| JavaScript (server) | `sdk/server/js/poe-api.mjs` | ES module | `cd sdk/server/js && npm test` |
| Java (server) | `sdk/server/java/` | `io.poe.sdk.*` | `SdkSmokeTest` / `mvn package` |
| Flutter/Dart (client) | `sdk/client/flutter/` | `poe_sdk` | `cd sdk/client/flutter && flutter pub get && flutter test` |

### Go

```go
import (
    "context"
    "github.com/bbt-soft/poe-sdk/sdk/server/go/poeapi"
)

c := poeapi.New("https://poe.myhelp.vip/app-api", "sk_test")
p, err := c.CreatePayment(ctx, poeapi.CreatePaymentRequest{
    Item: "gold_sword", Amount: "10.00", User: "12345-67",
})
p, err = c.GetPayment(ctx, p.PayID, "30s")
if err == nil && p.Status == poeapi.StatusConfirmed {
    p, err = c.FinalizePayment(ctx, p.PayID)
}
// Sandbox: c.SimulatePayment(ctx, p.PayID)
```

### JavaScript

```js
import { PoeClient, PaymentStatus } from './sdk/server/js/poe-api.mjs';

const client = new PoeClient({ baseUrl: 'https://poe.myhelp.vip/app-api', apiKey: 'sk_test' });
const p = await client.createPayment({ item: 'gold_sword', amount: '10.00', user: '12345-67' });
const paid = await client.getPayment(p.pay_id, { wait: '30s' });
if (paid.status === PaymentStatus.CONFIRMED) {
  const finalized = await client.finalizePayment(p.pay_id);
}
```

### Java

```java
import io.poe.sdk.*;

PoeClient client = new PoeClient("https://poe.myhelp.vip/app-api", System.getenv("POE_API_KEY"));
Payment created = client.createPayment(java.util.Map.of("item", "gold_sword", "amount", "10.00"));
Payment paid = client.getPayment(created.getPayId(), "30s");
if (paid.isConfirmed()) {
    Payment finalized = client.finalizePayment(created.getPayId());
}
```

See [`sdk/server/java/README.md`](sdk/server/java/README.md) for build/test instructions and callback verification with `WebhookVerifier`.

### Flutter/Dart

```dart
import 'package:poe_sdk/poe_pay_client.dart';

final client = PoePayClient(baseUrl: 'https://poe.myhelp.vip/app-api', apiKey: 'sk_test');
final p = await client.create(item: 'gold_sword', amount: '10.00', user: '12345-67');
```

UI demo: [`app-examples/flutter/`](app-examples/flutter/).

---

## Payment Status

`pending → included → confirmed → finalized`

- `pending`: the payment has been created.
- `included`: the payment has been observed in an L1 block or the L2 Hub ledger.
- `confirmed`: the confirmation policy is met (L1 `POE_APP_API_CONFIRMATIONS` defaults to 6; L2 Hub observation counts as operator-level confirmation); callbacks may be triggered. **This is not protocol-level BFT finality.**
- `finalized`: the merchant/API explicitly settled the payment after `confirmed` (`POST /v1/app/pay/{id}/finalize`); this is not absolute protocol-level irreversibility.
- `expired` / `failed`: terminal failure states.

`?wait=` keeps waiting while the payment is `pending`/`included` until it reaches a terminal state or times out.

---

## Configuration

- **Base URL**: the App API URL provided by the platform (local sandbox: `http://127.0.0.1:8090`; Android emulator: `http://10.0.2.2:8090`).
- **API key**: keep it on your merchant backend only; never embed it in Unity/Android/iOS/Cocos/Godot client builds.
- Clients should only receive `pay_id` / `pay_url` / `deeplink` returned by your backend.
- Local sandbox: `node sandbox/server.mjs` (defaults to `http://127.0.0.1:8090`, API key `sk_test`); see [`sandbox/README.md`](sandbox/README.md).

---

## Documentation

- App-side UI examples: **[app-examples/README.md](app-examples/README.md)**
- Node.js runnable examples: **[examples/node/README.md](examples/node/README.md)**
- REST API reference: **[docs/API.md](docs/API.md)**
- 中文 API 参考: **[docs/API.zh-CN.md](docs/API.zh-CN.md)**
- Local mock sandbox: **[sandbox/README.md](sandbox/README.md)**
- AI coding agent guide: **[AGENTS.md](AGENTS.md)**
- LLM index: **[llms.txt](llms.txt)**
- AI Payment MCP (personal AI assistants): **[bbt-soft/poe-mcp](https://github.com/bbt-soft/poe-mcp)**
- Chinese README: **[README.zh-CN.md](README.zh-CN.md)**

---

## License

MIT License — see [LICENSE](LICENSE).
