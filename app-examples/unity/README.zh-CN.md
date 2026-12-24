[English](README.md) | 简体中文

# Unity 示例

适用 Unity 2022 LTS / Unity 6。

## 使用

1. 新建 Unity 项目。
2. 把 `PoePayClient.cs`、`PaymentDemo.cs` 复制到 `Assets/PoE/`。
3. 场景中新建空 GameObject，挂载 `PaymentDemo`。
4. 启动本地 mock 沙盒（见 [`../README.zh-CN.md`](../README.zh-CN.md)「本地沙盒」：`node sandbox/server.mjs`）。
5. 填 Base URL / sandbox API key，Play 模式：
   - `Create payment` → 展示 `pay_id`、`pay_url`；
   - `Poll status` → `GET /v1/app/pay/{id}?wait=30s`；
   - `Simulate payment (sandbox)` → 立即确认，不触碰链。

`pay_url` 可用 `Application.OpenURL` 打开；如需二维码，可在 Unity 内接入
QR 库，或后续使用 app-api 的服务端 QR 图片接口。

## 文件

- `PoePayClient.cs`：`UnityWebRequest` 客户端（create / poll / simulate）。
- `PaymentDemo.cs`：OnGUI 演示，无需额外 UI 资源。

## 生产注意

示例把 API key 放在客户端，只适合沙盒。生产环境应由游戏服务器创建支付，
客户端只接收服务端返回的 `pay_id`/`pay_url`。
