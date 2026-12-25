English | [简体中文](README.zh-CN.md)

# PoE Java SDK

A zero-dependency App API client for **Java 17+ merchant backends** (`java.net.http.HttpClient` + built-in JSON parser). Not intended for Android clients or browsers; never embed the merchant API key in client builds.

## Features

- `createPayment`, `getPayment`, `finalizePayment`, `simulatePayment`, `health`
- Status semantics: `pending → included → confirmed → finalized` (`confirmed` is not protocol BFT finality; `finalized` is merchant/API settlement policy)
- Callback `X-PoE-Signature` HMAC-SHA256 verification: `WebhookVerifier.verify(secret, body, header)`
- Unified errors via `PoeApiException` (includes HTTP status / code / body)

## Usage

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
// Sandbox: client.simulatePayment(created.getPayId());
```

## Build / Test

No third-party dependencies; use JDK 17 directly:

```bash
cd sdk/server/java
mkdir -p build
javac -encoding UTF-8 -d build \
  $(find src/main/java -name '*.java') \
  $(find src/test/java -name '*.java')
java -ea -cp build io.poe.sdk.SdkSmokeTest
```

Maven projects can run `mvn package` directly (`pom.xml` compiles with JDK 17 and has no external dependencies).
