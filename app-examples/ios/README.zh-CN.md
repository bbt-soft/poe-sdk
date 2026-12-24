[English](README.md) | 简体中文

# iOS 原生示例（Swift）

## 使用

1. Xcode 新建 **App**（Storyboard / UIKit）。
2. 把 `ViewController.swift` 加入工程，并在 Storyboard 中把初始
   ViewController 的 Class 设为 `ViewController`。
3. `Info.plist` 允许本地 HTTP 沙盒：

```xml
<key>NSAppTransportSecurity</key>
<dict>
  <key>NSAllowsLocalNetworking</key>
  <true/>
</dict>
```

4. 启动本地 mock 沙盒（见 [`../README.zh-CN.md`](../README.zh-CN.md)「本地沙盒」：`node sandbox/server.mjs`）；iOS 模拟器可用 `http://127.0.0.1:8090`。
5. 运行 App：Create → Poll / Simulate → Open pay_url。

## 说明

- 纯 `URLSession` + `JSONSerialization`，无第三方依赖。
- 真机联调改成局域网 IP，并把 ATS 例外限制在开发环境。
- 示例把 sandbox API key 放在客户端；生产环境由游戏服务器创建支付。
