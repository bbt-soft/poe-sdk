English | [简体中文](README.zh-CN.md)

# Unity Example

Works with Unity 2022 LTS / Unity 6.

## Usage

1. Create a new Unity project.
2. Copy `PoePayClient.cs` and `PaymentDemo.cs` into `Assets/PoE/`.
3. Create an empty GameObject in the scene and attach `PaymentDemo`.
4. Start the local mock sandbox (see [`../README.md`](../README.md) "Local Mock Sandbox": `node sandbox/server.mjs`).
5. Fill in Base URL / sandbox API key and enter Play mode:
   - `Create payment` → shows `pay_id`, `pay_url`;
   - `Poll status` → `GET /v1/app/pay/{id}?wait=30s`;
   - `Simulate payment (sandbox)` → confirms immediately without touching the chain.

`pay_url` can be opened with `Application.OpenURL`; for QR codes, integrate a QR library in Unity or use the app-api server-side QR image endpoint.

## Files

- `PoePayClient.cs`: `UnityWebRequest` client (create / poll / simulate).
- `PaymentDemo.cs`: OnGUI demo with no extra UI assets.

## Production Notes

The example puts the API key in the client and is for sandbox use only. In production, your game server should create payments; clients should only receive `pay_id`/`pay_url` from the server.
