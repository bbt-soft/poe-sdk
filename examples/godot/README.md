English | [简体中文](README.zh-CN.md)

# Godot 4 Example

## Usage

1. Create a new Godot 4 project.
2. Copy `PoePayClient.gd` and `PaymentDemo.gd` into the project.
3. Scene structure:

```
PaymentDemo (Control, script PaymentDemo.gd)
├── PoePayClient (Node, script PoePayClient.gd)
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

4. `PoePayClient` defaults `base_url` / `api_key` to the sandbox.
5. Run the scene and click Create → Simulate.

`HTTPRequest` requires the target server to allow CORS for Web exports; same-origin/local sandbox integration works by default.
