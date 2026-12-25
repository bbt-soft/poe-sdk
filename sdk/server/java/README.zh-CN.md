[English](README.md) | 简体中文

# PoE Java SDK

面向 **Java 17+ 商户服务端** 的零第三方依赖 App API 客户端（`java.net.http.HttpClient` + 内置 JSON 解析）。不用于 Android 客户端或浏览器，不要在客户端包体中放入商户 API key。

## 功能

- `createPayment`、`getPayment`、`finalizePayment`、`simulatePayment`、`health`
- 状态语义：`pending → included → confirmed → finalized`（`confirmed` 非协议 BFT 最终性，`finalized` 为商户/API 结算策略）
- 回调 `X-PoE-Signature` HMAC-SHA256 验证：`WebhookVerifier.verify(secret, body, header)`
- 错误统一为 `PoeApiException`（含 HTTP status / code / body）

## 使用

```java
import io.poe.sdk.*;

Map<String, Object> input = new LinkedHashMap<>();
input.put("item", "gold_sword");
input.put("amount", "10.00");
input.put("user", "12345-67");

PoeClient client = new PoeClient("https://poe.myhelp.vip/app-api", System.getenv("POE_API_KEY"));
Payment created = client.createPayment(input);
Payment paid = client.getPayment(created.getPayId(), "30s");
if (paid.getStatusEnum() == PaymentStatus.CONFIRMED) {
    Payment finalized = client.finalizePayment(created.getPayId());
}
// 沙盒：client.simulatePayment(created.getPayId());
```

## 构建 / 测试

无第三方依赖，直接使用 JDK 17：

```bash
cd sdk/server/java
mkdir -p build
javac -encoding UTF-8 -d build \
  $(find src/main/java -name '*.java') \
  $(find src/test/java -name '*.java')
java -ea -cp build io.poe.sdk.SdkSmokeTest
```

Maven 项目可直接 `mvn package`（`pom.xml` 仅使用 JDK 17 编译，无外部依赖）。
