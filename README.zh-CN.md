<h1 align="center">PoE Pay SDK</h1>

<h3 align="center">PoE App API 官方多语言 SDK — 服务端 Go、JavaScript、Java 与客户端 Flutter/Dart。</h3>

<p align="center">
  <img src="https://img.shields.io/badge/Go-00ADD8.svg?logo=go&logoColor=white" alt="Go">
  <img src="https://img.shields.io/badge/JavaScript-F7DF1E.svg?logo=javascript&logoColor=black" alt="JavaScript">
  <img src="https://img.shields.io/badge/Java-ED8B00.svg?logo=openjdk&logoColor=white" alt="Java">
  <img src="https://img.shields.io/badge/Flutter-2DBCF2.svg?logo=flutter&logoColor=white" alt="Flutter">
  <img src="https://img.shields.io/badge/License-MIT-yellow.svg" alt="License">
</p>

<p align="center">
  <a href="README.md">English</a> | <strong>简体中文</strong>
</p>

---

> **PoE Pay SDK** — 覆盖创建支付、查询/长轮询、显式 finalize、沙盒模拟与 Webhook 验签，提供服务端 Go、JavaScript、Java SDK 与客户端 Flutter/Dart SDK。

> 仓库：**[bbt-soft/poe-sdk](https://github.com/bbt-soft/poe-sdk)** · REST API 参考：**[docs/API.zh-CN.md](docs/API.zh-CN.md)** · App 端示例：**[app-examples/README.zh-CN.md](app-examples/README.zh-CN.md)**

---

## 特性

- **多语言 SDK** — 服务端 Go、JavaScript（ES module）、Java 17+ 与客户端 Flutter/Dart（`poe_sdk`）
- **完整支付生命周期** — `pending → included → confirmed → finalized`，以及 `expired` / `failed`
- **零第三方依赖服务端 SDK** — Go、JS、Java 无第三方依赖；Flutter 仅依赖 `http`
- **Webhook 验签** — Java 提供 `X-PoE-Signature` HMAC-SHA256 验签工具 `WebhookVerifier`
- **内置本地沙盒** — 零依赖 Node mock 服务 `node sandbox/server.mjs`
- **App 端 UI 示例** — `app-examples/` 下的 Flutter、Unity、Cocos Creator、Godot、Android、iOS 示例
- **可运行 Node.js 示例** — `examples/node/` 下的 L1 RPC、钱包 challenge 签名、L2 proof/锚定校验独立脚本

---

## 快速开始

```bash
# 1. 获取仓库
git clone https://github.com/bbt-soft/poe-sdk.git
cd poe-sdk

# 2. 启动本地 mock 沙盒（终端 1）
node sandbox/server.mjs
# 默认：http://127.0.0.1:8090 · API key sk_test · app_id my_game

# 3. 运行 SDK 测试（终端 2）
cd sdk/server/go && go test ./...
cd ../js && npm test
cd ../../client/flutter && flutter pub get && flutter test
```

---

## SDK 一览

服务端 SDK 位于 `sdk/server/`，客户端 Flutter/Dart SDK 位于 `sdk/client/`，App 端 UI 示例位于 [`app-examples/`](app-examples/README.zh-CN.md)。

| 语言 | 位置 | 导入 / 包名 | 测试 |
|---|---|---|---|
| Go（服务端） | `sdk/server/go/poeapi` | `github.com/bbt-soft/poe-sdk/sdk/server/go/poeapi` | `cd sdk/server/go && go test ./...` |
| JavaScript（服务端） | `sdk/server/js/poe-api.mjs` | ES module | `cd sdk/server/js && npm test` |
| Java（服务端） | `sdk/server/java/` | `io.poe.sdk.*` | `SdkSmokeTest` / `mvn package` |
| Flutter/Dart（客户端） | `sdk/client/flutter/` | `poe_sdk` | `cd sdk/client/flutter && flutter pub get && flutter test` |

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
// 沙盒：c.SimulatePayment(ctx, p.PayID)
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

构建/测试说明及 `WebhookVerifier` 回调验签见 [`sdk/server/java/README.zh-CN.md`](sdk/server/java/README.zh-CN.md)。

### Flutter/Dart

```dart
import 'package:poe_sdk/poe_pay_client.dart';

final client = PoePayClient(baseUrl: 'https://poe.myhelp.vip/app-api', apiKey: 'sk_test');
final p = await client.create(item: 'gold_sword', amount: '10.00', user: '12345-67');
```

UI 演示：[`app-examples/flutter/`](app-examples/flutter/)。

---

## 支付状态语义

`pending → included → confirmed → finalized`

- `pending`：订单已创建；
- `included`：已观察到 L1 区块或 L2 Hub 账本记录；
- `confirmed`：达到确认策略（L1 `POE_APP_API_CONFIRMATIONS` 默认 6；L2 Hub 观测按运营层确认），可触发回调；**不是协议 BFT 最终性**；
- `finalized`：商户/API 在 `confirmed` 后显式结算完成（`POST /v1/app/pay/{id}/finalize`），不是协议层绝对不可逆；
- `expired` / `failed`：失败态。

`?wait=` 在 `pending`/`included` 时继续等待，直至进入终态或超时。

---

## 接入配置

- **Base URL**：平台提供的 App API 地址（本地沙盒为 `http://127.0.0.1:8090`，安卓模拟器访问宿主机用 `http://10.0.2.2:8090`）；
- **API key**：只保存在商户服务端，不要放进 Unity/Android/iOS/Cocos/Godot 等客户端包体；
- 客户端只接收服务端创建的 `pay_id` / `pay_url` / `deeplink`。
- 本地沙盒：`node sandbox/server.mjs`（默认 `http://127.0.0.1:8090`、`sk_test`），详见 [`sandbox/README.zh-CN.md`](sandbox/README.zh-CN.md)。

---

## 文档

- App 端 UI 示例：**[app-examples/README.zh-CN.md](app-examples/README.zh-CN.md)**
- Node.js 可运行示例：**[examples/node/README.md](examples/node/README.md)**（支持 `POE_RPC_URL` / `POE_L2_URL` 等环境变量）
- REST API 参考：**[docs/API.zh-CN.md](docs/API.zh-CN.md)**
- English API reference: **[docs/API.md](docs/API.md)**
- 本地 Mock 沙盒：**[sandbox/README.zh-CN.md](sandbox/README.zh-CN.md)**
- AI coding 指南：**[AGENTS.md](AGENTS.md)**
- LLM 索引：**[llms.txt](llms.txt)**
- AI 支付 MCP（个人 AI 助理）：**[bbt-soft/poe-mcp](https://github.com/bbt-soft/poe-mcp)**
- English README：**[README.md](README.md)**

---

## 许可证

MIT License — 详见 [LICENSE](LICENSE)。
