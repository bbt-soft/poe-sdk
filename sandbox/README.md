English | [简体中文](README.zh-CN.md)

# PoE App API Local Mock Sandbox

A zero-dependency local mock for third-party SDK/UI integration (Node.js 18+). No extra backend service, real PAR, or chain node is required.

```bash
# Run from the poe-sdk repository root
node sandbox/server.mjs
```

Defaults to `http://127.0.0.1:8090`:

- API key: `sk_test`
- app_id: `my_game`
- payee: `100`

Environment overrides:

| Variable | Default | Description |
|---|---|---|
| `POE_SANDBOX_HOST` | `127.0.0.1` | Listen address |
| `POE_SANDBOX_PORT` | `8090` | Listen port |
| `POE_SANDBOX_API_KEY` | `sk_test` | Sandbox API key used by examples/SDKs |
| `POE_SANDBOX_APP_ID` | `my_game` | Returned app_id/merchant |
| `POE_SANDBOX_PAYEE` | `100` | Returned payee account number |
| `POE_SANDBOX_PUBLIC_BASE` | `http://127.0.0.1:8090` | `pay_url` prefix |
| `POE_SANDBOX_TTL_MS` | `900000` | Payment TTL in milliseconds |
| `POE_SANDBOX_REQUIRED_CONFIRMATIONS` | `6` | Returned confirmation count |
| `POE_SANDBOX_BALANCE_RAW` | `10000000` | Mock `/v1/app/balance` balance in raw units (10000 = 1 PAR) |

Supported SDK endpoints:

- `GET /healthz`
- `POST /v1/app/pay`
- `GET /v1/app/pay/{id}` (`?wait=` is ignored; returns current state immediately)
- `POST /v1/app/pay/{id}/finalize` (`confirmed → finalized` only)
- `POST /v1/sandbox/pay/{id}/simulate` (`pending → confirmed`)
- `GET /v1/checkout/{id}` (public checkout view)
- `GET /v1/app/balance?user=` (mock balance)
- `GET /pay/{id}` (simple checkout page placeholder)

Limitations:

- State is kept in memory and cleared on restart;
- Does not connect to L1/L2, simulate real chain confirmations, or send webhook callbacks;
- For local UI/API integration only; not a production App API server.
