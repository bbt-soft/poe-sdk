[English](README.md) | 简体中文

# PoE Flutter/Dart SDK

面向商户服务端或受控 App 客户端的 Dart/Flutter 轻量客户端，封装 PoE App API 支付请求。

> 商户 API key 只能放在商户后端；移动端生产环境应通过后端代理创建支付，不要把生产 key 打包进客户端。

位置：`sdk/client/flutter/`（package 名 `poe_sdk`）。

```dart
import 'package:poe_sdk/poe_pay_client.dart';

final client = PoePayClient(baseUrl: 'http://127.0.0.1:8090', apiKey: 'sk_test');
final p = await client.create(item: 'gold_sword', amount: '10.00', user: '12345-67');
final got = await client.get(p.payId, wait: '30s');
if (got.isConfirmed) {
  final finalized = await client.finalize(p.payId);
}
// 沙盒：await client.simulate(p.payId);
```

状态语义：`pending → included → confirmed → finalized`；`confirmed` 非协议 BFT 最终性，`finalized` 为商户/API 结算策略。

测试：

```bash
cd sdk/client/flutter
flutter pub get
flutter test
```

UI 演示见 [`../../../app-examples/flutter/`](../../../app-examples/flutter/)。
