English | [简体中文](README.zh-CN.md)

# PoE Flutter/Dart SDK

A lightweight Dart/Flutter client for merchant backends or controlled apps, wrapping PoE App API payment requests.

> Keep the merchant API key on your backend only; in production, mobile apps should create payments through a backend proxy and never bundle production keys.

Location: `sdk/client/flutter/` (package `poe_sdk`).

```dart
import 'package:poe_sdk/poe_pay_client.dart';

final client = PoePayClient(baseUrl: 'http://127.0.0.1:8090', apiKey: 'sk_test');
final p = await client.create(item: 'gold_sword', amount: '10.00', user: '12345-67');
final got = await client.get(p.payId, wait: '30s');
if (got.isConfirmed) {
  final finalized = await client.finalize(p.payId);
}
// Sandbox: await client.simulate(p.payId);
```

Status semantics: `pending → included → confirmed → finalized`; `confirmed` is not protocol BFT finality, and `finalized` is merchant/API settlement policy.

Test:

```bash
cd sdk/client/flutter
flutter pub get
flutter test
```

UI demo: [`../../../app-examples/flutter/`](../../../app-examples/flutter/).
