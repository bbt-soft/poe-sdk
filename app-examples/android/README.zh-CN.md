[English](README.md) | 简体中文

# Android 原生示例（Kotlin）

## 使用

1. Android Studio 新建 **Empty Activity**（Kotlin；无需 AppCompat）。
2. 把 `MainActivity.kt` 覆盖到 `app/src/main/java/com/example/poepay/`（按你的包名调整）。
3. `AndroidManifest.xml` 添加：

```xml
<uses-permission android:name="android.permission.INTERNET"/>

<application
    android:usesCleartextTraffic="true"
    ... >
```

`usesCleartextTraffic` 仅用于本地 `http://` 沙盒；生产请用 HTTPS 并移除。

4. 启动本地 mock 沙盒（见 [`../README.zh-CN.md`](../README.zh-CN.md)「本地沙盒」：`node sandbox/server.mjs`）；模拟器默认访问宿主机 `http://10.0.2.2:8090`。
5. 运行 App：Create → Poll / Simulate → Open pay_url。

## 说明

- 纯 `HttpURLConnection`，没有第三方网络库。
- `org.json` 是 Android 内置。
- 示例把 sandbox API key 放在客户端；生产环境由游戏服务器创建支付。

