[English](README.md) | 简体中文

# Flutter 示例

- 依赖正式 Flutter/Dart 客户端 SDK 包 [`../../sdk/client/flutter/`](../../sdk/client/flutter/)（package `poe_sdk`，`PoePayClient` 支持 create / get / finalize / simulate）。
- `lib/main.dart`：最小 UI（创建支付、打开 pay_url、轮询、沙盒模拟付款）。

## 运行 SDK 测试

```bash
cd sdk/client/flutter
flutter pub get
flutter test
```

## 运行 Demo

本目录只包含 Dart 源码，没有平台 runner。用 Flutter 生成 runner：

```bash
cd app-examples/flutter
flutter create --platforms=android,ios .
flutter run
```

> `flutter create .` 不会覆盖已有的 `lib/`；如提示覆盖 `pubspec.yaml`，保留本目录版本即可。

启动前先启动本地 mock 沙盒（见 [`../README.zh-CN.md`](../README.zh-CN.md)「本地沙盒」：`node sandbox/server.mjs`）。
默认配置：

- Base URL：`http://127.0.0.1:8090`
- API key：`sk_test`
- Android 模拟器访问宿主机：改成 `http://10.0.2.2:8090`

## 生产注意

商户 API key 只能放在游戏服务器；客户端只接收服务端创建的 `pay_id`/`pay_url`。
本示例为了沙盒联调把 key 放在 UI 里。
