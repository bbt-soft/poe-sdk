[English](README.md) | 简体中文

# Cocos Creator 示例

适用 Cocos Creator 3.x（TypeScript）。

## 文件

- `PoePayClient.ts`：不依赖引擎的 HTTP 客户端（可直接被其他 TS 项目复用）。
- `PaymentDemo.ts`：Cocos 组件，绑定 EditBox/Label 后调用 create/poll/simulate。
- `tsconfig.json` + `package.json`：仅对纯客户端做类型检查。

## 使用

1. 新建 Cocos Creator 3.x 项目。
2. 把两个 `.ts` 复制到 `assets/scripts/`。
3. 场景节点挂载 `PaymentDemo`，在 Inspector 绑定：
   - itemInput / amountInput / userInput（EditBox）
   - statusLabel / urlLabel（Label）
4. 按钮分别绑定 `onCreate` / `onPoll` / `onSimulate`。
5. 先启动本地 mock 沙盒（见 [`../README.zh-CN.md`](../README.zh-CN.md)「本地沙盒」：`node sandbox/server.mjs`），Play 预览。

客户端类型检查：

```bash
cd app-examples/cocos-creator
npm install
npm run typecheck
```

## 生产注意

示例把 sandbox API key 放在客户端。生产环境由游戏服务器创建支付，客户端只拿
`pay_id`/`pay_url`。
