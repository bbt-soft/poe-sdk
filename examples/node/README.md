# PoE Node.js 18+ runnable examples

Minimal standalone Node.js 18+ scripts for PoE RPC, wallet challenge signing,
and L2 proof / anchor verification. They are standalone examples (not part of
the merchant SDK libraries) and never embed private keys or API secrets.

```bash
npm install

# 1) L1 balance query
POE_ACCOUNT=3 node balance.mjs

# 2) wallet challenge signature (ML-DSA-44, deterministic PoE seed)
WALLET_PHRASE='demo-seed' node sign.mjs 5a71dfdf954a5c5277b3f8a1456ae2ad7baa3260b244aed3da403698d7c38a1d

# 3) fetch L2 exit proof, verify sparse Merkle root, check L1 anchor window
node proof-anchor.mjs

# 4) one-command read-only end-to-end demo
npm run demo

# offline unit tests (signature + proof fixture)
npm test
```

Environment overrides:

| Variable | Default | Purpose |
|---|---|---|
| `POE_RPC_URL` | `https://poe.myhelp.vip/rpc` | L1 JSON-RPC endpoint |
| `POE_L2_URL` | `https://poe.myhelp.vip/l2` | L2 Hub base URL |
| `POE_ACCOUNT` | `12345` / `0` | Account queried by each script |
| `POE_ANCHOR_ACCOUNT` | `3` | L1 anchor account holding the root window |
| `WALLET_PHRASE` | — | Demo wallet phrase for `sign.mjs` (never commit real phrases) |

Notes:

- `sign.mjs` matches PoE wallet ML-DSA-44 conventions: `seed = SHA3-256(passphrase)`,
  FIPS 204 internal raw-message signature, tagged `enc_pubkey` envelope.
- `proof-anchor.mjs` verifies the sparse SHA-256 Merkle proof locally, then
  checks the proof root against the L1 anchor account `data` window
  (`CT_L2_AnchorWindow = 3`, `epoch = anchor.n_operation - age`). On a TESTNET
  without an anchored root it prints `anchored: false`.
