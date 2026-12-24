package io.poe.sdk;

import java.io.IOException;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.Map;

/** Dependency-free Java 17 client for the PoE merchant App API. */
public final class PoeClient {
    private final String baseUrl;
    private final String apiKey;
    private final HttpClient http;
    private final Duration timeout;

    public PoeClient(String baseUrl, String apiKey) {
        this(baseUrl, apiKey, Duration.ofSeconds(30));
    }

    public PoeClient(String baseUrl, String apiKey, Duration timeout) {
        if (baseUrl == null || baseUrl.isBlank()) throw new IllegalArgumentException("baseUrl is required");
        if (apiKey == null || apiKey.isBlank()) throw new IllegalArgumentException("apiKey is required");
        this.baseUrl = baseUrl.trim().replaceAll("/+$", "");
        this.apiKey = apiKey.trim();
        this.timeout = timeout == null ? Duration.ofSeconds(30) : timeout;
        this.http = HttpClient.newBuilder().connectTimeout(this.timeout).build();
    }

    public Payment createPayment(Map<String, Object> input) throws IOException, InterruptedException {
        if (input == null) throw new IllegalArgumentException("input is required");
        Object item = input.get("item");
        Object amount = input.get("amount");
        if (item == null || String.valueOf(item).isBlank()) throw new IllegalArgumentException("item is required");
        if (amount == null || String.valueOf(amount).isBlank()) throw new IllegalArgumentException("amount is required");
        return Payment.from(request("POST", "/v1/app/pay", new LinkedHashMap<>(input)));
    }

    public Payment createPayment(String item, String amount) throws IOException, InterruptedException {
        Map<String, Object> input = new LinkedHashMap<>();
        input.put("item", item);
        input.put("amount", amount);
        return createPayment(input);
    }

    public Payment getPayment(String payId) throws IOException, InterruptedException {
        return getPayment(payId, null);
    }

    public Payment getPayment(String payId, String wait) throws IOException, InterruptedException {
        requireId(payId);
        String path = "/v1/app/pay/" + encode(payId);
        if (wait != null && !wait.isBlank()) path += "?wait=" + encode(wait);
        return Payment.from(request("GET", path, null));
    }

    public Payment finalizePayment(String payId) throws IOException, InterruptedException {
        requireId(payId);
        return Payment.from(request("POST", "/v1/app/pay/" + encode(payId) + "/finalize", null));
    }

    public Payment simulatePayment(String payId) throws IOException, InterruptedException {
        requireId(payId);
        return Payment.from(request("POST", "/v1/sandbox/pay/" + encode(payId) + "/simulate", null));
    }

    public Map<String, Object> health() throws IOException, InterruptedException {
        return request("GET", "/healthz", null);
    }

    private static void requireId(String payId) {
        if (payId == null || payId.isBlank()) throw new IllegalArgumentException("pay_id is required");
    }

    private static String encode(String value) {
        return URLEncoder.encode(value, StandardCharsets.UTF_8).replace("+", "%20");
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> request(String method, String path, Object body)
            throws IOException, InterruptedException {
        HttpRequest.Builder b = HttpRequest.newBuilder(URI.create(baseUrl + path))
                .timeout(timeout)
                .header("Authorization", "Bearer " + apiKey)
                .header("Accept", "application/json");
        if (body != null) {
            b.header("Content-Type", "application/json");
            b.method(method, HttpRequest.BodyPublishers.ofString(Json.stringify(body), StandardCharsets.UTF_8));
        } else {
            b.method(method, HttpRequest.BodyPublishers.noBody());
        }
        HttpResponse<String> resp = http.send(b.build(), HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
        String raw = resp.body() == null ? "" : resp.body();
        if (resp.statusCode() >= 300) {
            String code = "";
            String message = "";
            try {
                Object parsed = Json.parse(raw);
                if (parsed instanceof Map<?, ?> m) {
                    Object c = m.get("code");
                    Object e = m.get("error");
                    code = c == null ? "" : String.valueOf(c);
                    message = e == null ? "" : String.valueOf(e);
                }
            } catch (RuntimeException ignored) {
                // fall back to raw body below
            }
            throw new PoeApiException(resp.statusCode(), code, message.isBlank() ? raw : message, raw);
        }
        if (raw.isBlank()) return Map.of();
        Object parsed = Json.parse(raw);
        if (!(parsed instanceof Map<?, ?> m)) {
            throw new IOException("PoE API returned non-object JSON");
        }
        return (Map<String, Object>) m;
    }
}
