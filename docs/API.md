English | [简体中文](API.zh-CN.md)

# PoE App API Reference

REST integration reference for **all third-party software** (games, social apps, stores, SaaS, mini-programs, content/customer-support platforms, etc.).

> Terminology: `app_id` = integrator (third-party application) identifier; `user` = **end-user account** (a player in a game).

> **Design goal: make integration as simple as possible.** Integrators only need two steps: **create payment** → **wait for result**. The platform uses **one `pay_url`** to carry deep links/QR codes and provides **`?wait=` long polling** so integrators **do not need to run a callback server**.
>
> **Architecture**: this API is the **access layer of the L2 stack**; the hot path can use **L2 Hub**, while L1 handles deposits/withdrawals/token anchoring.

- **Base URL**: public TESTNET `https://poe.myhelp.vip/app-api/v1/app`; local `http://127.0.0.1:8090/v1/app`; mainnet API not launched
- **Authentication**: `Authorization: Bearer <api_key>`; `app_id` is bound to the key automatically, **no need to pass it in requests**
- **Format**: JSON; amounts are PAR decimal strings (4 decimal places) with `*_raw` integer fields (1 PAR = 10000)

## Minimal Integration (Two Steps)

```bash
# 1) Create payment — turn the returned pay_url into a "buy" link/QR code
POST /pay   {"item":"gold_sword","amount":10,"metadata":{"sku":"gs1"}}
        ->  {"pay_id":"pay_x","pay_url":"https://poe.myhelp.vip/pay/pay_x","status":"pending"}

# 2) Wait for result — long-poll to a terminal state, then deliver items using metadata
GET /pay/pay_x?wait=30s
        ->  {"status":"confirmed","metadata":{"sku":"gs1"}}
```

- `pay_url`: on **mobile** it opens a Universal/App Link directly in the wallet; on **PC/console** it opens a checkout page with a QR code. Integrators do **not** need to implement deep-link launching, QR scanning, or fallback logic.
- `?wait=<dur|seconds>`: while `pending`/`included`, blocks until `confirmed`/`finalized`/`expired`/`failed` (max 60s). **No callback server required.**
- `metadata`: arbitrary JSON, returned unchanged with status/callbacks — normal virtual items can be delivered from it **without calling `/token`**.

---

## Errors

```json
{ "error": "item is required", "code": "invalid_request" }
```

| `code` | HTTP | Meaning |
|---|---|---|
| `invalid_request` | 400 | Missing/invalid parameter |
| `unauthorized` | 401 | Missing or invalid API key |
| `forbidden` | 403 | `app_id` does not match the API key |
| `not_found` | 404 | Payment request not found |
| `conflict` | 409 | State does not allow the operation (e.g. confirming an expired payment) |
| `payment_declined` | 402 | Passwordless charge rejected by authorization limits (exceeded/expired/revoked) |
| `rate_limited` | 429 | API key/IP request quota exceeded (`POE_APP_API_RATE_PER_MIN`) |
| `upstream_error` | 502 | L1/L2 call failed |
| `internal_error` | 500 | Internal server error |

---

## POST /pay — Create Payment Request

**Request** (`app_id` optional; `amount` accepts string or number; `metadata` optional)

```json
{
  "item": "gold_sword",
  "amount": "10.00",
  "currency": "PAR",
  "user": "12345-67",
  "payee": "100-0",
  "metadata": { "sku": "gs1", "server": "s3" },
  "callback_url": "https://mygame.example/poe/callback"
}
```

- `payee` (optional): payee account, accepts `12345` or `12345-67`. When omitted, uses the app's L2 account from `POE_APP_API_APP_ACCOUNTS`; merchants may also specify an L1 account explicitly.

**Response**

```json
{
  "pay_id": "pay_3f6c...",
  "app_id": "my_game",
  "item": "gold_sword",
  "amount": "10.0000",
  "amount_raw": 100000,
  "currency": "PAR",
  "status": "pending",
  "settle": "l2",
  "payee": 100,
  "pay_url": "https://poe.myhelp.vip/pay/pay_3f6c...",
  "deeplink": "poe://pay/pay_3f6c...",
  "metadata": { "sku": "gs1", "server": "s3" },
  "expires_at": "2026-10-16T12:00:00Z"
}
```

> `settle` is `"l2"` (when L2 Hub is configured) or `"l1"`. `callback_url` is optional; if provided, after payment confirmation the API asynchronously `POST`s the JSON above to that URL (for servers that want push); use `?wait=` if you do not want to maintain callbacks. If `POE_APP_API_CALLBACK_SECRET` is configured, callbacks include `X-PoE-Signature: sha256=<HMAC-SHA256(body)>`; network errors/5xx are retried according to `POE_APP_API_CALLBACK_RETRIES` (default 3).
> `payee` is the payee account number (`0` = not configured); wallets build the transfer from it and the hosted checkout page displays it.

## GET /pay/{id}[?wait=30s] — Query / Long Poll

Returns the same structure as `POST /pay`. `status`: `pending` / `included` / `confirmed` / `finalized` / `expired` / `failed`.

Status semantics:

| Status | Meaning |
|---|---|
| `pending` | Order created; payment not yet observed |
| `included` | L1 block or L2 Hub ledger entry observed (L1 returns `included_block`), confirmation policy not yet met |
| `confirmed` | Confirmation policy met (L1 `POE_APP_API_CONFIRMATIONS` defaults to 6; L2 Hub observation counts as operator-level confirmation); callbacks may trigger; **not equal to protocol BFT finality** |
| `finalized` | Merchant/API explicitly settled via `POST /pay/{id}/finalize` after `confirmed` according to its settlement/risk policy; not absolute protocol-level irreversibility |
| `expired` / `failed` | Unpaid expiration / payment failure |

The response includes `included_block`, `confirmations`, `required_confirmations`, `included_at`, `confirmed_at`, `finalized_at`, etc. (depending on state). `?wait=` returns the current state on `confirmed`/`finalized`/`expired`/`failed` or after timeout (≤60s); `callback_url` is triggered once only when entering `confirmed`.

## POST /pay/{id}/confirm — Confirm Payment

Manual endpoint for sandbox or external watchers (integrators normally do not call it). Idempotent. The built-in watcher auto-confirms L1/L2 payments; see below.

```json
{ "tx_hash": "A1B2..." }
```

## POST /pay/{id}/finalize — Settlement Complete (Not Protocol BFT Finality)

Only `confirmed` → `finalized` is allowed; idempotent; calling on `pending`/`included` returns `409 conflict`. This is a merchant/API settlement policy state, not PoS/BFT protocol finality; protocol emergency flows such as deep-fork recovery checkpoints should still be handled separately according to risk.

## GET /v1/checkout/{id}[?wait=] — Read-Only Checkout Page (Public)

Used by the platform-hosted checkout page, **no authentication**: `pay_id` is the credential. Returns only fields needed by the payer (`merchant`, item/amount/status, `payee`, `pay_url`/`deeplink`); does **not return** `callback_url` or `metadata`. `merchant` is the display `app_id` (not an API key). Supports `?wait=` long polling.

```json
GET /v1/checkout/pay_x?wait=20s
-> {"pay_id":"pay_x","merchant":"my_game","item":"gold_sword","amount":"10.0000","currency":"PAR",
    "status":"confirmed","payee":100,"pay_url":"https://poe.myhelp.vip/pay/pay_x",
    "deeplink":"poe://pay/pay_x","settle":"l2","expires_at":"..."}
```

> If no payee account is configured, `payee` is omitted; the checkout page can still display the order, but the deep link cannot complete payment.

---

## POST /token — Issue Application Token (Advanced)

For simple virtual items/entitlements, `metadata` is enough and this endpoint is not needed; use it when **on-chain** assets (account name/type + account_data) are required.

```json
{
  "token_type": "gold_sword",
  "amount": 1,
  "user_address": "12345-67",
  "metadata": { "damage": 100, "rarity": "legendary" }
}
```

> MVP records this inside the service; **on-chain** binding is a later phase, broadcast by the app's own signing node.

## GET /balance — Query Balance/Assets

```
GET /balance?user=12345-67
```

```json
{
  "app_id": "my_game", "user": "12345-67", "account": 12345,
  "source": "l2",
  "par": "150.0000", "par_raw": 1500000,
  "l1": { "balance": "20.0000", "balance_raw": 200000 },
  "l2": { "balance": "150.0000", "balance_raw": 1500000 },
  "tokens": [ { "token_id": "tok_...", "name": "gold_sword", "amount": 1 } ]
}
```

`user` accepts `12345` or `12345-67`. With L2 Hub configured, `source` is `l2` (`par` is the L2 spendable balance) and both `l1`/`l2` blocks are returned; otherwise `source` is `l1` (reads `getaccount`).

---

## L1 Auto-Confirmation (Watcher)

A background watcher scans `pending`/`included` payments every `POE_APP_API_WATCH_INTERVAL` (default `10s`, `0` = disabled); `/pay/{id}?wait=` and public checkout polling also reconcile immediately.

L1 transfer matching rules (check `payee`, then `amount`):

1. The transaction must be included, type `OP_TRANSACTION`, and `dest_account == payee`;
2. `amount >= payment amount`;
3. At least one **strong match**:
   - payload is UTF-8 `poe-pay:<pay_id>` (used by wallet deep-link payments);
   - or `user` was provided when creating the payment and the transaction signing account equals that `user`.

If neither match holds, the payment is **not** auto-confirmed (to avoid misidentifying unrelated transfers of the same amount); manual confirmation via `POST /pay/{id}/confirm` remains available. Once an operation matches, the payment enters `included`; after L1 reaches `POE_APP_API_CONFIRMATIONS` (default 6), it enters `confirmed` and triggers `callback_url` once; `finalized` requires the merchant to explicitly call `POST /pay/{id}/finalize`.

```bash
# Disable background watcher (rely only on /wait or manual /confirm)
POE_APP_API_WATCH_INTERVAL=0
```

## L2 High-Frequency Payments

With `POE_L2_HUB_URL` configured, payments go through L2 (sub-second, zero fee). **For normal payments, funds are moved by the user's wallet (the API does not debit); only `/bind` passwordless authorization allows debiting within limits**:

```
Integrator POST /pay {amount, user}            -> pay_id (settle:"l2")
User wallet → send an L2 Hub pay(from=user, to=<app L2 account>, id=pay_id)
Integrator GET /pay/{id}?wait=30s              -> API polls Hub ledger; on match included -> confirmed (Hub observation is operator-level confirmation; finalized requires explicit call)
```

- Authorization model: `POST /pay` only **creates an intent**; the actual L2 `pay` is submitted by the **key-holding wallet** (`id` uses `pay_id`). The API only observes and confirms **read-only** — there is **no** endpoint that lets an integrator withdraw user funds (unless the user signed `/bind` authorization).
- Each app's L2 payee account is configured via `POE_APP_API_APP_ACCOUNTS="my_game:100;..."`.
- Per-transaction-confirmation-free "account binding/pre-authorization" (`/bind` + `/auth/delegate`) is a later phase.

---

## Passwordless Payments (`/bind` Authorization, Alipay-Style Small Payments)

A player **signs once** to grant the app an authorization with "per-payment limit + daily total + expiry + revocable"; afterwards the app can **charge without per-payment confirmation** within limits (via L2, sub-second, zero fee). Binding **does not contain a private key**, only a signed authorization + limit record.

**1) Challenge (wallet-side signature, Ed25519)**

```
challenge = sha256("poe-bind:"
    || uint32be(len(app_id)) || app_id
    || uint32be(account) || uint64be(max_per_raw) || uint64be(daily_raw)
    || int64be(expiry_unix) || uint32be(len(nonce)) || nonce)
signature = ed25519_sign(user_private_key, challenge)   # 32B digest, submit as hex
```

**2) Create Authorization**

```json
POST /bind
{
  "user": "12345-67",
  "max_per": "5.00",              // per-payment limit in PAR
  "daily": "50.00",               // daily total limit in PAR
  "expiry": "2026-11-15T00:00:00Z",
  "nonce": "a3f2b8c1",
  "signature": "<hex>"
}
```

→ `200` returns the binding (`max_per/daily/expiry/spent_raw/revoked`…). The API verifies the signature with the on-chain account `enc_pubkey` (Ed25519); failure returns `403`.
`GET /bind?user=` reads it; `DELETE /bind?user=` revokes it; `POST /auth/delegate` is an alias for `POST /bind`.

**3) Passwordless Charge**

```json
POST /pay  { "item":"health_potion", "amount": 1.00, "user":"12345-67", "mode":"binding" }
```

→ Within limits: the API records the spend and **debits L2 directly** → `status:"confirmed"` (then optionally `finalize` explicitly per merchant policy).
→ Exceeds per-payment/daily limit, expired, or revoked: `402 payment_declined` (integrator falls back to deep link/QR for manual confirmation).

**4) Direct Wallet Management (No Merchant API Key)**

Wallets do not hold merchant keys, so there are public endpoints authenticated by **account Ed25519 signatures** (`/v1/wallet/`):

| Method | Path | Description |
|---|---|---|
| `POST` | `/v1/wallet/bind` | Create/update; same body as above but must include `app_id` |
| `GET` | `/v1/wallet/bind?app_id=&user=` | Read limit/used/expiry/revocation state |
| `POST` | `/v1/wallet/bind/revoke` | Revoke (requires signature over revoke challenge) |

Revoke challenge (separate domain from create challenge to prevent replay):

```
challenge = sha256("poe-bind-revoke:"
    || uint32be(len(app_id)) || app_id
    || uint32be(account)
    || uint32be(len(nonce)) || nonce)
```

```json
POST /v1/wallet/bind/revoke
{
  "app_id": "my_game",
  "user": "12345-67",
  "account": 12345,
  "nonce": "rev1",
  "signature": "<hex>"
}
```

On revoke, the server also checks `binding.account == account`, so one account cannot revoke another account's binding.

> Security model: binding must be signed by the **player's private key** (a public account number ≠ ability to spend); charges are **capped by limits and expiry**; players can **revoke at any time from the wallet** (`POST /v1/wallet/bind/revoke`; merchants can still `DELETE /bind`).

## Wallet Interaction (Unified via `pay_url`)

Integrators only need to display/open `pay_url`; the platform and wallet handle three modes:

| Mode | Scenario | Platform behavior |
|---|---|---|
| Deep link/Universal Link | Mobile + same device | `pay_url` opens wallet → confirm → return to integrator |
| QR code | PC/console + mobile wallet | `pay_url` opens checkout page with QR; wallet scans to confirm |
| Account binding | Small, frequent payments | Wallet signs `/bind` challenge once → later `mode:"binding"` charges without confirmation (within limits) |

## Sandbox (Simulated Settlement)

`POE_APP_API_SANDBOX=1` enables `/v1/sandbox/*`; default simulated settlement does not touch L1/L2 and requires no real PAR/gas.

```json
POST /v1/sandbox/pay/{id}/simulate   Authorization: Bearer <api_key>
-> {"pay_id":"...","status":"confirmed","tx_hash":"sandbox:...", ...}

POST /v1/sandbox/reset               Authorization: Bearer <api_key>
     X-Sandbox-Admin: <token>        # only loopback allowed when no token is configured
-> {"reset":true}
```

- `simulate` only allows simulating payments belonging to the app of the current API key; already confirmed/expired payments return `409`.
- Simulated confirmation triggers `callback_url` once.
- `reset` clears payments/tokens/bindings; both endpoints return `404` in production mode.
- Configuration: `POE_APP_API_SANDBOX=1`, `POE_APP_API_SANDBOX_ADMIN_TOKEN`, separate `POE_APP_API_DB`.
- Real testnet mode can still explicitly set `POE_L1_RPC=http://127.0.0.1:4303` and enable the watcher.

The SDK repository also provides a zero-dependency local mock sandbox [`../sandbox/server.mjs`](../sandbox/server.mjs) (`node sandbox/server.mjs`) implementing common SDK endpoints for local UI/API integration; it does not connect to a chain, does not send callbacks, and keeps state in memory only. Official sandbox behavior follows the platform server described above.
