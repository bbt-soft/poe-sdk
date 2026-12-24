[English](README.md) | 简体中文

# PoE App API 本地 Mock 沙盒

用于第三方开发者在本地联调 SDK/UI，零依赖（Node.js 18+），不需要额外后端服务、真实 PAR 或链节点。

```bash
# 在 poe-sdk 仓库根目录执行
node sandbox/server.mjs
```

默认监听 `http://127.0.0.1:8090`：

- API key：`sk_test`
- app_id：`my_game`
- payee：`100`

可用环境变量覆盖：

| 变量 | 默认值 | 说明 |
|---|---|---|
| `POE_SANDBOX_HOST` | `127.0.0.1` | 监听地址 |
| `POE_SANDBOX_PORT` | `8090` | 监听端口 |
| `POE_SANDBOX_API_KEY` | `sk_test` | 示例/SDK 使用的 sandbox API key |
| `POE_SANDBOX_APP_ID` | `my_game` | 返回的 app_id/merchant |
| `POE_SANDBOX_PAYEE` | `100` | 返回的 payee 账户号 |
| `POE_SANDBOX_PUBLIC_BASE` | `http://127.0.0.1:8090` | `pay_url` 前缀 |
| `POE_SANDBOX_TTL_MS` | `900000` | 支付过期时间（毫秒） |
| `POE_SANDBOX_REQUIRED_CONFIRMATIONS` | `6` | 返回的确认数 |
| `POE_SANDBOX_BALANCE_RAW` | `10000000` | Mock `/v1/app/balance` 余额（原始单位，10000 = 1 PAR） |

支持 SDK 常用端点：

- `GET /healthz`
- `POST /v1/app/pay`
- `GET /v1/app/pay/{id}`（`?wait=` 直接忽略，立即返回当前状态）
- `POST /v1/app/pay/{id}/finalize`（仅 `confirmed → finalized`）
- `POST /v1/sandbox/pay/{id}/simulate`（`pending → confirmed`）
- `GET /v1/checkout/{id}`（公开收银视图）
- `GET /v1/app/balance?user=`（Mock 余额）
- `GET /pay/{id}`（简单收银页占位）

限制：

- 状态仅保存在内存，重启后清空；
- 不连接 L1/L2、不模拟真实链上确认、不发送 Webhook 回调；
- 仅用于本地 UI/接口联调，不是生产 App API 服务端。
