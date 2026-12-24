package io.poe.sdk;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;

public final class SdkSmokeTest {
    private static void check(boolean ok, String msg) {
        if (!ok) throw new AssertionError(msg);
    }

    private static void send(HttpExchange ex, int status, String body) throws IOException {
        byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
        ex.getResponseHeaders().set("Content-Type", "application/json");
        ex.sendResponseHeaders(status, bytes.length);
        ex.getResponseBody().write(bytes);
        ex.close();
    }

    public static void main(String[] args) throws Exception {
        AtomicInteger calls = new AtomicInteger();
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/", ex -> {
            calls.incrementAndGet();
            String auth = ex.getRequestHeaders().getFirst("Authorization");
            if (!"Bearer sk_test".equals(auth)) {
                send(ex, 401, "{\"code\":\"unauthorized\",\"error\":\"bad auth\"}");
                return;
            }
            String method = ex.getRequestMethod();
            String path = ex.getRequestURI().getPath();
            if ("POST".equals(method) && "/v1/app/pay".equals(path)) {
                String body = new String(ex.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
                check(body.contains("\"item\":\"sword\""), "create body: " + body);
                send(ex, 200, "{\"pay_id\":\"pay_x\",\"status\":\"pending\",\"required_confirmations\":6,\"amount_raw\":10000}");
            } else if ("GET".equals(method) && "/v1/app/pay/pay_x".equals(path)) {
                check(ex.getRequestURI().getQuery().contains("wait=30s"), "wait query");
                send(ex, 200, "{\"pay_id\":\"pay_x\",\"status\":\"confirmed\",\"confirmations\":6,\"required_confirmations\":6}");
            } else if ("POST".equals(method) && "/v1/app/pay/pay_x/finalize".equals(path)) {
                send(ex, 200, "{\"pay_id\":\"pay_x\",\"status\":\"finalized\"}");
            } else if ("POST".equals(method) && "/v1/sandbox/pay/pay_x/simulate".equals(path)) {
                send(ex, 200, "{\"pay_id\":\"pay_x\",\"status\":\"confirmed\"}");
            } else if ("GET".equals(method) && "/v1/error".equals(path)) {
                send(ex, 429, "{\"code\":\"rate_limited\",\"error\":\"rate limit exceeded\"}");
            } else {
                send(ex, 404, "{\"code\":\"not_found\",\"error\":\"unknown\"}");
            }
        });
        server.start();
        try {
            int port = server.getAddress().getPort();
            PoeClient client = new PoeClient("http://127.0.0.1:" + port + "/", "sk_test");
            Payment created = client.createPayment(Map.of("item", "sword", "amount", "1.00"));
            check(created.getPayId().equals("pay_x"), "pay_id");
            check(created.getStatusEnum() == PaymentStatus.PENDING, "pending status");
            check(created.getRequiredConfirmations() == 6, "required confirmations");
            Payment got = client.getPayment("pay_x", "30s");
            check(got.getStatusEnum() == PaymentStatus.CONFIRMED, "confirmed status");
            check(got.isConfirmed(), "isConfirmed");
            Payment finalized = client.finalizePayment("pay_x");
            check(finalized.isFinalized(), "finalized status");
            Payment simulated = client.simulatePayment("pay_x");
            check(simulated.isConfirmed(), "simulated status");
            check(calls.get() == 4, "calls");

            String body = "{\"pay_id\":\"pay_x\",\"status\":\"confirmed\"}";
            String sig = WebhookVerifier.sign("secret", body.getBytes(StandardCharsets.UTF_8));
            check(WebhookVerifier.verify("secret", body.getBytes(StandardCharsets.UTF_8), sig), "webhook verify");
            check(!WebhookVerifier.verify("wrong", body.getBytes(StandardCharsets.UTF_8), sig), "webhook reject");
            System.out.println("Java SDK smoke test PASS");
        } finally {
            server.stop(0);
        }
    }
}
