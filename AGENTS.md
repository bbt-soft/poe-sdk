# AGENTS.md

Instructions for AI coding agents working in the `poe-sdk` repository.

## Project Overview

Standalone multi-language SDK repository for the PoE App API.

- **Server-side SDKs** (merchant/backend): `sdk/server/go`, `sdk/server/js`, `sdk/server/java`
- **Client-side SDK**: `sdk/client/flutter` (`poe_sdk`)
- **App UI examples**: `app-examples/` (Flutter, Unity, Cocos Creator, Godot, Android, iOS)
- **Node.js runnable examples**: `examples/node/` (standalone L1 RPC / wallet challenge signing / L2 proof-anchor scripts)
- **Local mock sandbox**: `sandbox/server.mjs` (Node 18+, zero dependencies)
- **Docs**: `README.md` / `README.zh-CN.md`, `docs/API.md` / `docs/API.zh-CN.md`
- **LLM index**: `llms.txt`

Repository: https://github.com/bbt-soft/poe-sdk

## Build and Test Commands

```bash
# Go SDK
cd sdk/server/go && go test ./...

# JavaScript SDK
cd sdk/server/js && npm test

# Java SDK (from sdk/server/java)
mkdir -p build
javac -encoding UTF-8 -d build \
  $(find src/main/java -name '*.java') \
  $(find src/test/java -name '*.java')
java -ea -cp build io.poe.sdk.SdkSmokeTest

# Flutter/Dart SDK
cd sdk/client/flutter && flutter pub get && flutter test

# Flutter app example
cd app-examples/flutter && flutter pub get && flutter analyze

# Node.js runnable examples
cd examples/node && npm install && npm test

# Local mock sandbox (run from repo root)
node sandbox/server.mjs
```

## Coding Conventions

- Keep the Go module path `github.com/bbt-soft/poe-sdk/sdk/server/go` consistent with imports and docs.
- Keep server and client SDK roles explicit: Go/JS/Java are server-side merchant SDKs; Flutter/Dart is the client-side SDK.
- Keep SDKs dependency-light: Go/JS/Java have no third-party dependencies; Flutter depends only on `http` (examples may use `url_launcher`).
- Preserve existing JSON field names and payment status strings: `pending`, `included`, `confirmed`, `finalized`, `expired`, `failed`.
- Keep API base URL roots consistent: `https://poe.myhelp.vip/app-api` for SDK `baseUrl`; `https://poe.myhelp.vip/app-api/v1/app` for REST API docs.
- Do not commit build artifacts: `.dart_tool/`, `build/`, `node_modules/`, `target/`, Java `build/`, or library `pubspec.lock`.

## Security Rules

- Never embed merchant API keys in client apps or production examples.
- Never add private-key, seed-phrase, wallet-signing, or admin/ops capabilities to the SDK libraries (`sdk/`) or the mock sandbox (`sandbox/`). `examples/node/` is a standalone non-custodial demo directory (RPC / Merkle proof-anchor / demo challenge signing via env phrase only); never commit real phrases, keys, or secrets.
- Do not log or hardcode API keys or webhook secrets.
- Do not add parent/internal PoE repository references or external workspace paths; keep this repo standalone.
- The mock sandbox is local-only and in-memory; clearly document that it does not connect to L1/L2 or send webhooks.

## Documentation Rules

- English docs (`README.md`, `docs/API.md`, component `README.md`) are the default.
- Maintain matching Simplified Chinese versions (`README.zh-CN.md`, `docs/API.zh-CN.md`, component `README.zh-CN.md`) and language switch links.
- Keep links language-aligned: English docs link to English docs, Chinese docs link to Chinese docs.
- Update `llms.txt` and this file when repository structure, commands, or key rules change.
- Validate relative Markdown links before committing.

## Payment Semantics

- `confirmed` means the confirmation policy is met; it is **not** protocol-level BFT finality.
- `finalized` is an explicit merchant/API settlement state via `POST /v1/app/pay/{id}/finalize`; it is not absolute protocol-level irreversibility.
- `?wait=` waits while `pending`/`included` until a terminal state or timeout.
- Local sandbox `POST /v1/sandbox/pay/{id}/simulate` transitions `pending` to `confirmed` without touching any chain.
