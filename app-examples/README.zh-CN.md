[English](README.md) | 简体中文

# PoE App API 接入示例

本目录提供 Flutter、Unity、Cocos Creator、Godot、Android、iOS 的支付接入示例，所有示例共用同一套 REST 流程。

## 示例列表

| 示例 | 技术栈 | 说明 |
|---|---|---|
| [`flutter/`](flutter/) | Flutter/Dart | 依赖正式 [`../sdk/client/flutter/`](../sdk/client/flutter/README.zh-CN.md) 包的最小 UI 示例 |
| [`unity/`](unity/) | Unity/C# | `UnityWebRequest` + OnGUI 演示 |
| [`cocos-creator/`](cocos-creator/) | Cocos Creator 3.x/TS | 纯 TS 客户端 + 组件示例 |
| [`godot/`](godot/) | Godot 4/GDScript | `HTTPRequest` 客户端 + 场景脚本 |
| [`android/`](android/) | Android 原生/Kotlin | `HttpURLConnection` + 原生 UI |
| [`ios/`](ios/) | iOS 原生/Swift | `URLSession` + 原生 UI |

Unreal / 其他引擎直接使用同一 REST 接口即可，参见 [`../docs/API.zh-CN.md`](../docs/API.zh-CN.md)。

## 接入配置

- `baseUrl`：平台提供的 App API 服务根地址（SDK 会自动拼接 `/v1/app/...`）；本地沙盒为 `http://127.0.0.1:8090`
- `apiKey`：平台分配的商户 API key
- Android 模拟器访问宿主机使用 `http://10.0.2.2:8090`；iOS 模拟器/桌面使用 `http://127.0.0.1:8090`
- 生产环境仅在商户服务端保存 API key；客户端只接收服务端创建的 `pay_id`、`pay_url`、`deeplink`

## 接入流程

```
1. 商户服务端            POST /v1/app/pay             -> pay_id + pay_url
2. 玩家打开 pay_url（钱包深链/二维码/收银页）
3. 商户服务端轮询        GET /v1/app/pay/{id}?wait=30s
4. 收到 confirmed        -> 按商户风控策略发放道具/权益（不是协议 BFT 最终性）
5. 可选 POST /v1/app/pay/{id}/finalize -> finalized（商户结算策略状态）
```

支付状态语义：`pending`（已创建）→ `included`（已观察到 L1 区块 / L2 Hub 账本）→ `confirmed`（达到确认策略，`POE_APP_API_CONFIRMATIONS` 默认 6）→ `finalized`（商户显式结算）；`expired`/`failed` 为失败态。`?wait=` 在 `pending/included` 时继续等待。

## 本地沙盒（Mock）

本仓库内置零依赖 Node mock 服务 [`../sandbox/server.mjs`](../sandbox/server.mjs)，用于第三方在本地联调 SDK/UI（不连接链、不发 Webhook、状态保存在内存）：

```bash
# 在 poe-sdk 仓库根目录执行
node sandbox/server.mjs
```

默认监听 `http://127.0.0.1:8090`，sandbox API key 为 `sk_test`，app_id 为 `my_game`，payee 为 `100`；可通过 `POE_SANDBOX_*` 环境变量覆盖，详见 [`../sandbox/README.zh-CN.md`](../sandbox/README.zh-CN.md)。

沙盒联调时，第 2 步可以直接跳过：

```
POST /v1/sandbox/pay/{id}/simulate   -> status = confirmed（不触碰链；随后可显式 finalize）
```

- 示例中的 `baseUrl` 默认指向 `http://127.0.0.1:8090`。
- Android 模拟器使用 `http://10.0.2.2:8090`；真机联调改成局域网 IP，并确保防火墙放行。
- 如使用平台提供的正式 App API 沙盒，将 `baseUrl` / `apiKey` 替换为平台分配值。

## 验证状态

| 示例/包 | 验证 |
|---|---|
| Flutter 客户端 SDK | `cd ../sdk/client/flutter && flutter test` 通过 |
| Flutter 示例 | `flutter analyze` 通过 |
| Cocos Creator 纯客户端 | `tsc --noEmit` 通过 |
| Android | `kotlinc` + Android SDK `android.jar` 编译通过 |
| Unity / Godot / iOS | 源码交付；需对应引擎/Xcode 环境运行验证 |

## 安全提示

示例为了便于联调，把 **sandbox API key** 放在客户端。生产环境**不要**这样做：

- 商户 API key 只能放在你的游戏服务器/后端；
- 客户端只拿短时支付凭证（例如服务端代理创建支付后返回 `pay_id`/`pay_url`）；
- 不要把生产 key 打进 Unity/Android/iOS/Cocos/Godot 包体。
