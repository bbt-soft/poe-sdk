English | [简体中文](README.zh-CN.md)

# PoE Pay SDK

Official multi-language client SDKs for the PoE App API: Go, JavaScript, Java, and Flutter/Dart. Covers creating payments, polling, explicit finalization, sandbox simulation, and webhook signature verification.

Repository: <https://github.com/bbt-soft/poe-sdk>

## Payment Status Semantics

`pending → included → confirmed → finalized`

- `pending`: the payment has been created.
- `included`: the payment has been observed in an L1 block or the L2 Hub ledger.
- `confirmed`: the confirmation policy is met (L1 `POE_APP_API_CONFIRMATIONS` defaults to 6; L2 Hub observation counts as operator-level confirmation); callbacks may be triggered. **This is not protocol-level BFT finality.**
- `finalized`: the merchant/API explicitly settled the payment after `confirmed` (`POST /v1/app/pay/{id}/finalize`); this is not absolute protocol-level irreversibility.
- `expired` / `failed`: terminal failure states.

`?wait=` keeps waiting while the payment is `pending`/`included` until it reaches a terminal state or times out.

## Repository Layout

```text
go/          Go SDK (go/go.mod and go/poeapi)
js/          JavaScript ES module SDK (zero dependencies)
java/        Java 17+ SDK (Maven / javac)
flutter/     Flutter/Dart package poe_sdk
examples/    Flutter / Unity / Cocos Creator / Godot / Android / iOS examples
sandbox/     Local mock sandbox (Node 18+, zero dependencies)
docs/API.md  Third-party REST API reference (Chinese)
```

## Before You Start

- **Base URL**: the App API URL provided by the platform (local sandbox: `http://127.0.0.1:8090`; Android emulator: `http://10.0.2.2:8090`).
- **API key**: keep it on your merchant backend only; never embed it in Unity/Android/iOS/Cocos/Godot client builds.
- Clients should only receive `pay_id` / `pay_url` / `deeplink` returned by your backend.

## Go SDK

Location: `go/poeapi`; module: `github.com/bbt-soft/poe-sdk/go`.

```go
import (
    "context"
    "github.com/bbt-soft/poe-sdk/go/poeapi"
)

c := poeapi.New("https://api.poenetwork.io", "sk_test")
p, err := c.CreatePayment(ctx, poeapi.CreatePaymentRequest{
    Item: "gold_sword", Amount: "10.00", User: "12345-67",
})
p, err = c.GetPayment(ctx, p.PayID, "30s")
if err == nil && p.Status == poeapi.StatusConfirmed {
    p, err = c.FinalizePayment(ctx, p.PayID)
}
// Sandbox: c.SimulatePayment(ctx, p.PayID)
```

Test: `cd go && go test ./...`.

## JavaScript SDK

Location: `js/poe-api.mjs` (ES module, zero dependencies, Node 18+ / browsers).

```js
import { PoeClient, PaymentStatus } from './js/poe-api.mjs';

const client = new PoeClient({ baseUrl: 'https://api.poenetwork.io', apiKey: 'sk_test' });
const p = await client.createPayment({ item: 'gold_sword', amount: '10.00', user: '12345-67' });
const paid = await client.getPayment(p.pay_id, { wait: '30s' });
if (paid.status === PaymentStatus.CONFIRMED) {
  const finalized = await client.finalizePayment(p.pay_id);
}
```

Test: `cd js && npm test` (Node built-in test runner).

## Java SDK

Location: `java/` (Java 17+, zero third-party dependencies, server-side only).

```java
import io.poe.sdk.*;

PoeClient client = new PoeClient("https://api.poenetwork.io", System.getenv("POE_API_KEY"));
Payment created = client.createPayment(java.util.Map.of("item", "gold_sword", "amount", "10.00"));
Payment paid = client.getPayment(created.getPayId(), "30s");
if (paid.isConfirmed()) {
    Payment finalized = client.finalizePayment(created.getPayId());
}
```

Test: see [`java/README.md`](java/README.md) (`javac`/`java` with `SdkSmokeTest`, or `mvn package`); use `WebhookVerifier` for callback verification.

## Flutter SDK

Location: `flutter/` (package `poe_sdk`). Supports create / get / finalize / simulate and provides `isIncluded`, `isFinalized`, and `isTerminal` helpers.

```dart
import 'package:poe_sdk/poe_pay_client.dart';

final client = PoePayClient(baseUrl: 'https://api.poenetwork.io', apiKey: 'sk_test');
final p = await client.create(item: 'gold_sword', amount: '10.00', user: '12345-67');
```

Test: `cd flutter && flutter pub get && flutter test`. UI demo: [`examples/flutter/`](examples/flutter/).

## Examples and API Docs

- Examples overview: [`examples/README.md`](examples/README.md)
- REST API reference: [`docs/API.md`](docs/API.md) (Chinese)
- Local sandbox: `node sandbox/server.mjs` (defaults to `http://127.0.0.1:8090`, API key `sk_test`); see [`sandbox/README.md`](sandbox/README.md).

## License

MIT. See [`LICENSE`](LICENSE).
