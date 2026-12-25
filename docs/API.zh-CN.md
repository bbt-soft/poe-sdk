[English](API.md) | 简体中文

# PoE App API 参考

面向**所有第三方软件**（游戏、社交、商城、SaaS、小程序、内容/客服平台…）的 PoE 接入 REST 参考。

> 术语：`app_id` = 接入方（第三方应用）标识；`user` = **终端用户账号**（游戏中即玩家）。

> **设计目标：让接入尽可能简单。** 接入方只需 **创建支付** → **等结果** 两步；平台用**一个 `pay_url`** 承载深链/二维码，并提供 **`?wait=` 长轮询**让接入方**不必自建回调服务器**。
>
> **架构定位**：本 API 是 **L2 栈的接入层组件**；热路径可走 **L2 Hub**，L1 用于入金/出金/代币上链。

- **Base URL**：公共 TESTNET `https://poe.myhelp.vip/app-api/v1/app`；本地 `http://127.0.0.1:8090/v1/app`；主网 API 尚未上线
- **鉴权**：`Authorization: Bearer <api_key>`；`app_id` 从 key 自动绑定，**无需在请求里传**
- **格式**：JSON；金额为 PAR 十进制字符串（4 位小数），并附 `*_raw` 原始整数（1 PAR = 10000）

## 最简接入（两步）

```bash
# 1) 创建支付 —— 把返回的 pay_url 做成“购买”链接/二维码
POST /pay   {"item":"gold_sword","amount":10,"metadata":{"sku":"gs1"}}
        ->  {"pay_id":"pay_x","pay_url":"https://poe.myhelp.vip/pay/pay_x","status":"pending"}

# 2) 等结果 —— 长轮询到终态后按 metadata 发放道具
GET /pay/pay_x?wait=30s
        ->  {"status":"confirmed","metadata":{"sku":"gs1"}}
```

- `pay_url`：**手机**打开 = Universal/App Link 直接拉起钱包；**PC/主机**打开 = 收银页展示二维码。接入端**无需**实现深链唤起、扫码、降级逻辑。
- `?wait=<dur|秒>`：在 `pending`/`included` 时继续阻塞，直到 `confirmed`/`finalized`/`expired`/`failed`（最长 60s）。**无需回调服务器**。
- `metadata`：任意 JSON，原样随状态/回调返回——普通虚拟道具据此发货，**不必再调 `/token`**。

---

## 错误

```json
{ "error": "item is required", "code": "invalid_request" }
```

| `code` | HTTP | 含义 |
|---|---|---|
| `invalid_request` | 400 | 参数缺失/非法 |
| `unauthorized` | 401 | 缺少或无效 API key |
| `forbidden` | 403 | `app_id` 与 API key 不匹配 |
| `not_found` | 404 | 支付请求不存在 |
| `conflict` | 409 | 状态不允许（如确认已过期的支付） |
| `payment_declined` | 402 | 免密扣款被授权限制拒绝（超额/过期/已撤销） |
| `rate_limited` | 429 | 超过 API key/IP 请求配额（`POE_APP_API_RATE_PER_MIN`） |
| `upstream_error` | 502 | L1/L2 调用失败 |
| `internal_error` | 500 | 服务内部错误 |

---

## POST /pay — 创建支付请求

**请求**（`app_id` 可省略；`amount` 接受字符串或数字；`metadata` 可选）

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

- `payee`（可选）：收款账户，接受 `12345` 或 `12345-67`。省略时使用 `POE_APP_API_APP_ACCOUNTS` 中该 app 的 L2 账户；商户也可显式指定 L1 账户。

**响应**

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

> `settle` 为 `"l2"`（配置了 L2 Hub）或 `"l1"`。`callback_url` 可选；若填写，支付确认后会异步 `POST` 上述 JSON 到该地址（用于想要推送的服务器）；不想维护回调就用 `?wait=`。若配置 `POE_APP_API_CALLBACK_SECRET`，回调带 `X-PoE-Signature: sha256=<HMAC-SHA256(body)>`；网络错误/5xx 按 `POE_APP_API_CALLBACK_RETRIES`（默认 3）重试。
> `payee` 是收款账户号（`0` = 未配置）；钱包据此构建转账，托管收银页会展示。

## GET /pay/{id}[?wait=30s] — 查询/长轮询

返回同 `POST /pay` 结构。`status`：`pending` / `included` / `confirmed` / `finalized` / `expired` / `failed`。

状态语义：

| 状态 | 含义 |
|---|---|
| `pending` | 订单已创建，尚未观察到付款 |
| `included` | 已观察到 L1 区块或 L2 Hub 账本记录（L1 返回 `included_block`），尚未达到确认策略 |
| `confirmed` | 达到确认策略（L1 `POE_APP_API_CONFIRMATIONS` 默认 6；L2 Hub 观测按运营层确认），可触发回调；**不等同于协议 BFT 最终性** |
| `finalized` | 商户/API 在 `confirmed` 后通过 `POST /pay/{id}/finalize` 按自身结算/风控策略完成结算；不是协议层绝对不可逆 |
| `expired` / `failed` | 未支付过期 / 支付失败 |

响应会包含 `included_block`、`confirmations`、`required_confirmations`、`included_at`、`confirmed_at`、`finalized_at` 等字段（视状态出现）。`?wait=` 会在 `confirmed`/`finalized`/`expired`/`failed` 或超时（≤60s）时返回当前状态；`callback_url` 仅在进入 `confirmed` 时触发一次回调。

## POST /pay/{id}/confirm — 确认支付

供沙盒或外部 watcher 手工调用（接入方一般无需调用）。幂等。内置 watcher 已会自动确认 L1/L2 支付，见下节。

```json
{ "tx_hash": "A1B2..." }
```

## POST /pay/{id}/finalize — 结算完成（非协议 BFT 最终性）

仅允许 `confirmed` → `finalized`，幂等；`pending`/`included` 调用返回 `409 conflict`。这是商户/API 的结算策略状态，不是 PoS/BFT 协议层最终性；深分叉恢复检查点等协议应急流程仍应按风险另处理。

## GET /v1/checkout/{id}[?wait=] — 收银页只读（公开）

供平台托管收银页使用，**免鉴权**：`pay_id` 即凭证。只返回付款方所需字段（`merchant`、商品/金额/状态、`payee`、`pay_url`/`deeplink`）；**不返回** `callback_url` 或 `metadata`。`merchant` 是用于展示的 `app_id`（不是 API key）。支持 `?wait=` 长轮询。

```json
GET /v1/checkout/pay_x?wait=20s
-> {"pay_id":"pay_x","merchant":"my_game","item":"gold_sword","amount":"10.0000","currency":"PAR",
    "status":"confirmed","payee":100,"pay_url":"https://poe.myhelp.vip/pay/pay_x",
    "deeplink":"poe://pay/pay_x","settle":"l2","expires_at":"..."}
```

> 未配置收款账户时省略 `payee`；此时收银页仍可展示订单，但深链无法完成支付。

---

## POST /token — 发放应用代币（进阶）

简单虚拟道具/权益用 `metadata` 即可，无需此接口；当需要**链上**资产（账户名称/类型 + account_data）时使用。

```json
{
  "token_type": "gold_sword",
  "amount": 1,
  "user_address": "12345-67",
  "metadata": { "damage": 100, "rarity": "legendary" }
}
```

> MVP 记录于服务内；**上链**绑定为后续阶段，经 App 自己的签名节点广播。

## GET /balance — 查询余额/资产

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

`user` 接受 `12345` 或 `12345-67`。配置了 L2 Hub 时 `source` 为 `l2`（`par` 取 L2 可花费余额），并同时返回 `l1`/`l2` 两块；否则 `source` 为 `l1`（读 `getaccount`）。

---

## L1 自动确认（watcher）

后台 watcher 每 `POE_APP_API_WATCH_INTERVAL`（默认 `10s`，`0` = 关闭）扫描一次 `pending`/`included` 支付；`/pay/{id}?wait=` 与公开 checkout 轮询也会即时对账。

L1 转账匹配规则（先看 `payee`，再看 `amount`）：

1. 交易必须已入块、类型为 `OP_TRANSACTION`，且 `dest_account == payee`；
2. `amount >= 支付金额`；
3. 满足任一**强匹配**：
   - 负载为 UTF-8 `poe-pay:<pay_id>`（钱包深链支付使用此格式）；
   - 或创建支付时提供了 `user`，且交易签名账户等于该 `user`。

两者都不满足时**不会**自动确认（避免误认同金额的其他转账）；仍可用 `POST /pay/{id}/confirm` 手工确认。匹配到操作后先进入 `included`，L1 达到 `POE_APP_API_CONFIRMATIONS`（默认 6）后进入 `confirmed` 并按 `callback_url` 触发一次回调；`finalized` 需商户显式 `POST /pay/{id}/finalize`。

```bash
# 关闭后台 watcher（仅靠 /wait 或手工 /confirm）
POE_APP_API_WATCH_INTERVAL=0
```

## L2 高频支付（High-frequency）

设 `POE_L2_HUB_URL` 后，支付走 L2（秒级、零费）。**普通支付的资金移动由用户钱包发起（接入 API 不代扣）；仅 `/bind` 免密授权下才在额度内代扣**：

```
接入方 POST /pay {amount, user}            -> pay_id（settle:"l2"）
用户钱包 → 向 L2 Hub 发一笔 pay(from=user, to=<app 的 L2 账户>, id=pay_id)
接入方 GET /pay/{id}?wait=30s                -> API 轮询 Hub 账本，命中即 included -> confirmed（Hub 观测为运营层确认；finalized 需显式调用）
```

- 授权模型：`POST /pay` 只**创建意图**；实际的 L2 `pay` 由**持钥的钱包**提交（`id` 用 `pay_id`）。API 仅**只读**观察到账并确认——**没有**任何能让接入方划走用户资金的接口（除非用户已签名 `/bind` 授权）。
- 每 app 的 L2 收款账户经 `POE_APP_API_APP_ACCOUNTS="my_game:100;..."` 配置。
- 免逐笔确认（小额高频）的"账户绑定/预授权"（`/bind` + `/auth/delegate`）为后续阶段。

---

## 免密支付（`/bind` 授权，支付宝式小额免密）

玩家**一次签名**把"每笔上限 + 日累计 + 有效期 + 可撤销"的授权交给 App；之后 App 在额度内**免逐笔确认**扣款（走 L2，秒级零费）。绑定**不含私钥**，仅是签名授权 + 额度记录。

**1) 挑战（钱包侧签名，Ed25519）**

```
challenge = sha256("poe-bind:"
    || uint32be(len(app_id)) || app_id
    || uint32be(account) || uint64be(max_per_raw) || uint64be(daily_raw)
    || int64be(expiry_unix) || uint32be(len(nonce)) || nonce)
signature = ed25519_sign(user_private_key, challenge)   # 32B 摘要，hex 提交
```

**2) 创建授权**

```json
POST /bind
{
  "user": "12345-67",
  "max_per": "5.00",              // 单笔上限 PAR
  "daily": "50.00",               // 日累计上限 PAR
  "expiry": "2026-11-15T00:00:00Z",
  "nonce": "a3f2b8c1",
  "signature": "<hex>"
}
```

→ `200` 返回绑定（`max_per/daily/expiry/spent_raw/revoked`…）。API 用链上账户 `enc_pubkey`（Ed25519）**验签**；失败 `403`。
`GET /bind?user=` 读取；`DELETE /bind?user=` 撤销；`POST /auth/delegate` 为 `POST /bind` 的别名。

**3) 免密扣款**

```json
POST /pay  { "item":"health_potion", "amount": 1.00, "user":"12345-67", "mode":"binding" }
```

→ 在额度内：API 记录支出并**直接扣 L2** → `status:"confirmed"`（随后可按商户策略显式 `finalize`）。
→ 超单笔/超日累计/过期/已撤销：`402 payment_declined`（接入方降级为深链/QR 让用户手动确认）。

**4) 钱包直接管理（无商户 API key）**

钱包不持有商户密钥，因此提供一组用**账户 Ed25519 签名**鉴权的公开端点（`/v1/wallet/`）：

| 方法 | 路径 | 说明 |
|---|---|---|
| `POST` | `/v1/wallet/bind` | 创建/更新；body 同上但必须带 `app_id` |
| `GET` | `/v1/wallet/bind?app_id=&user=` | 读取额度/已用/到期/撤销状态 |
| `POST` | `/v1/wallet/bind/revoke` | 撤销（需对撤销挑战签名） |

撤销挑战（与创建挑战域分离，防止重放）：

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

撤销时服务端还会校验 `binding.account == account`，因此一个账户无法撤销其他账户的绑定。

> 安全模型：绑定必须由**玩家私钥**签出（账号号公开≠能花钱）；扣款**封顶在额度与有效期**内；玩家**可随时在钱包内撤销**（`POST /v1/wallet/bind/revoke`，商户侧仍可 `DELETE /bind`）。

## 钱包交互（由 `pay_url` 统一承载）

接入方**只需**展示/打开 `pay_url`，三种模式由平台与钱包处理：

| 模式 | 场景 | 平台行为 |
|---|---|---|
| 深链/Universal Link | 手机 + 同设备 | `pay_url` 拉起钱包 → 确认 → 返回接入方 |
| 二维码 | PC/主机 + 手机钱包 | `pay_url` 打开收银页展示二维码，钱包扫码确认 |
| 账户绑定 | 小额高频 | 钱包对 `/bind` 挑战签名一次 → 之后 `mode:"binding"` 免确认扣款（额度内） |

## 沙盒（模拟结算）

`POE_APP_API_SANDBOX=1` 启用 `/v1/sandbox/*`；默认模拟结算，不触碰 L1/L2，不需要真实 PAR/gas。

```json
POST /v1/sandbox/pay/{id}/simulate   Authorization: Bearer <api_key>
-> {"pay_id":"...","status":"confirmed","tx_hash":"sandbox:...", ...}

POST /v1/sandbox/reset               Authorization: Bearer <api_key>
     X-Sandbox-Admin: <token>        # 未配置 token 时仅允许 loopback
-> {"reset":true}
```

- `simulate` 只允许模拟当前 API key 所属 app 的支付；已确认/过期支付返回 `409`。
- 模拟确认会按 `callback_url` 触发一次回调。
- `reset` 清空 payments/tokens/bindings；生产模式这两个端点返回 `404`。
- 配置：`POE_APP_API_SANDBOX=1`、`POE_APP_API_SANDBOX_ADMIN_TOKEN`、独立 `POE_APP_API_DB`。
- 真实测试网模式仍可显式配置 `POE_L1_RPC=http://127.0.0.1:4303` 并启用 watcher。

SDK 仓库另提供零依赖本地 Mock 沙盒 [`../sandbox/server.mjs`](../sandbox/server.mjs)（`node sandbox/server.mjs`），实现 SDK 常用端点，用于第三方本地 UI/接口联调；不连接链、不发回调、状态仅保存在内存。正式沙盒行为以上述平台服务端为准。
