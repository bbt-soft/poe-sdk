English | [简体中文](README.zh-CN.md)

# Cocos Creator Example

Works with Cocos Creator 3.x (TypeScript).

## Files

- `PoePayClient.ts`: engine-independent HTTP client (can be reused in other TS projects).
- `PaymentDemo.ts`: Cocos component; bind EditBox/Label fields and call create/poll/simulate.
- `tsconfig.json` + `package.json`: type-checking for the standalone client only.

## Usage

1. Create a Cocos Creator 3.x project.
2. Copy both `.ts` files into `assets/scripts/`.
3. Attach `PaymentDemo` to a scene node and bind in the Inspector:
   - itemInput / amountInput / userInput (EditBox)
   - statusLabel / urlLabel (Label)
4. Bind buttons to `onCreate` / `onPoll` / `onSimulate`.
5. Start the local mock sandbox first (see [`../README.md`](../README.md) "Local Mock Sandbox": `node sandbox/server.mjs`), then preview in Play mode.

Client type check:

```bash
cd app-examples/cocos-creator
npm install
npm run typecheck
```

## Production Notes

The example puts the sandbox API key in the client. In production, create payments on your game server and give the client only `pay_id`/`pay_url`.
