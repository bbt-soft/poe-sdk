[English](README.md) | 简体中文

# Godot 4 示例

## 使用

1. 新建 Godot 4 项目。
2. 复制 `PoePayClient.gd`、`PaymentDemo.gd` 到项目。
3. 场景结构：

```
PaymentDemo (Control, 挂 PaymentDemo.gd)
├── PoePayClient (Node, 挂 PoePayClient.gd)
└── VBox (VBoxContainer)
    ├── Item (LineEdit)
    ├── Amount (LineEdit)
    ├── User (LineEdit)
    ├── Create (Button)  -> _on_create_pressed
    ├── Poll (Button)    -> _on_poll_pressed
    ├── Simulate (Button)-> _on_simulate_pressed
    ├── Status (Label)
    └── Url (Label)
```

4. `PoePayClient` 的 `base_url` / `api_key` 默认指向沙盒。
5. 运行场景，点 Create → Simulate。

`HTTPRequest` 在 Web 导出时需要目标服务器允许 CORS；沙盒 app-api 默认同源/本地联调即可。
