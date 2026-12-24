[English](README.md) | 简体中文

# PoE Pay SDK

PoE App API 官方多语言客户端库：Go、JavaScript、Java、Flutter/Dart，覆盖创建支付、查询/长轮询、显式 finalize、沙盒模拟与 Webhook 验签。

仓库：<https://github.com/bbt-soft/poe-sdk>

## 支付状态语义

`pending → included → confirmed → finalized`

- `pending`：订单已创建；
- `included`：已观察到 L1 区块或 L2 Hub 账本记录；
- `confirmed`：达到确认策略（L1 `POE_APP_API_CONFIRMATIONS` 默认 6；L2 Hub 观测按运营层确认），可触发回调；**不是协议 BFT 最终性**；
- `finalized`：商户/API 在 `confirmed` 后显式结算完成（`POST /v1/app/pay/{id}/finalize`），不是协议层绝对不可逆；
- `expired` / `failed`：失败态。

`?wait=` 在 `pending`/`included` 时继续等待，直至进入终态或超时。

## 仓库结构

```text
go/          Go SDK（go/go.mod 与包 go/poeapi）
js/          JavaScript ES module SDK（零依赖）
java/        Java 17+ SDK（Maven / javac）
flutter/     Flutter/Dart 包 poe_sdk
examples/    Flutter / Unity / Cocos Creator / Godot / Android / iOS 接入示例
sandbox/     本地 Mock 沙盒（Node 18+，零依赖）
docs/API.md  第三方接入 REST API 参考
```

## 接入前准备

- **Base URL**：平台提供的 App API 地址（本地沙盒为 `http://127.0.0.1:8090`，安卓模拟器访问宿主机用 `http://10.0.2.2:8090`）；
- **API key**：只保存在商户服务端，不要放进 Unity/Android/iOS/Cocos/Godot 等客户端包体；
- 客户端只接收服务端创建的 `pay_id` / `pay_url` / `deeplink`。

## Go SDK

位置：`go/poeapi`，module：`github.com/bbt-soft/poe-sdk/go`。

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
// 沙盒：c.SimulatePayment(ctx, p.PayID)
```

测试：`cd go && go test ./...`。

## JavaScript SDK

位置：`js/poe-api.mjs`（ES module，无第三方依赖，Node 18+ / 浏览器）。

```js
import { PoeClient, PaymentStatus } from './js/poe-api.mjs';

const client = new PoeClient({ baseUrl: 'https://api.poenetwork.io', apiKey: 'sk_test' });
const p = await client.createPayment({ item: 'gold_sword', amount: '10.00', user: '12345-67' });
const paid = await client.getPayment(p.pay_id, { wait: '30s' });
if (paid.status === PaymentStatus.CONFIRMED) {
  const finalized = await client.finalizePayment(p.pay_id);
}
```

测试：`cd js && npm test`（Node 内置测试运行器）。

## Java SDK

位置：`java/`（Java 17+，零第三方依赖，仅服务端使用）。

```java
import io.poe.sdk.*;

PoeClient client = new PoeClient("https://api.poenetwork.io", System.getenv("POE_API_KEY"));
Payment created = client.createPayment(java.util.Map.of("item", "gold_sword", "amount", "10.00"));
Payment paid = client.getPayment(created.getPayId(), "30s");
if (paid.isConfirmed()) {
    Payment finalized = client.finalizePayment(created.getPayId());
}
```

测试：参见 [`java/README.md`](java/README.md)（`javac`/`java` 运行 `SdkSmokeTest`，或 `mvn package`）；回调验签使用 `WebhookVerifier`。

## Flutter SDK

位置：`flutter/`（package `poe_sdk`），支持 create / get / finalize / simulate，并提供 `isIncluded`、`isFinalized`、`isTerminal` 状态辅助方法。

```dart
import 'package:poe_sdk/poe_pay_client.dart';

final client = PoePayClient(baseUrl: 'https://api.poenetwork.io', apiKey: 'sk_test');
final p = await client.create(item: 'gold_sword', amount: '10.00', user: '12345-67');
```

测试：`cd flutter && flutter pub get && flutter test`。UI 演示见 [`examples/flutter/`](examples/flutter/)。

## 示例与 API 文档

- 示例总览：[`examples/README.md`](examples/README.md)
- REST API 参考：[`docs/API.md`](docs/API.md)
- 本地沙盒：`node sandbox/server.mjs`（默认 `http://127.0.0.1:8090`、`sk_test`），详见 [`sandbox/README.md`](sandbox/README.md)。

## 许可证

MIT，详见 [`LICENSE`](LICENSE)。
