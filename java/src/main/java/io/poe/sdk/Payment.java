package io.poe.sdk;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;

public final class Payment {
    private final String payId;
    private final String appId;
    private final String item;
    private final String amount;
    private final long amountRaw;
    private final String currency;
    private final String status;
    private final String settle;
    private final Integer payee;
    private final String payUrl;
    private final String deepLink;
    private final String txHash;
    private final Integer includedBlock;
    private final Integer confirmations;
    private final Integer requiredConfirmations;
    private final String includedAt;
    private final String confirmedAt;
    private final String finalizedAt;
    private final String user;
    private final Map<String, Object> metadata;
    private final String expiresAt;

    private Payment(Map<String, Object> m) {
        payId = str(m, "pay_id");
        appId = str(m, "app_id");
        item = str(m, "item");
        amount = str(m, "amount");
        amountRaw = num(m, "amount_raw");
        currency = str(m, "currency");
        status = str(m, "status");
        settle = str(m, "settle");
        payee = integer(m, "payee");
        payUrl = str(m, "pay_url");
        deepLink = str(m, "deeplink");
        txHash = str(m, "tx_hash");
        includedBlock = integer(m, "included_block");
        confirmations = integer(m, "confirmations");
        requiredConfirmations = integer(m, "required_confirmations");
        includedAt = str(m, "included_at");
        confirmedAt = str(m, "confirmed_at");
        finalizedAt = str(m, "finalized_at");
        user = str(m, "user");
        metadata = map(m.get("metadata"));
        expiresAt = str(m, "expires_at");
    }

    static Payment from(Map<String, Object> m) {
        return new Payment(m == null ? Map.of() : m);
    }

    private static String str(Map<String, Object> m, String k) {
        Object v = m.get(k);
        return v == null ? null : String.valueOf(v);
    }

    private static long num(Map<String, Object> m, String k) {
        Object v = m.get(k);
        return v instanceof Number n ? n.longValue() : 0L;
    }

    private static Integer integer(Map<String, Object> m, String k) {
        Object v = m.get(k);
        return v instanceof Number n ? n.intValue() : null;
    }

    @SuppressWarnings("unchecked")
    private static Map<String, Object> map(Object v) {
        if (v instanceof Map<?, ?> m) return Collections.unmodifiableMap(new LinkedHashMap<>((Map<String, Object>) m));
        return Map.of();
    }

    public String getPayId() { return payId; }
    public String getAppId() { return appId; }
    public String getItem() { return item; }
    public String getAmount() { return amount; }
    public long getAmountRaw() { return amountRaw; }
    public String getCurrency() { return currency; }
    public String getStatus() { return status; }
    public PaymentStatus getStatusEnum() { return PaymentStatus.from(status); }
    public String getSettle() { return settle; }
    public Integer getPayee() { return payee; }
    public String getPayUrl() { return payUrl; }
    public String getDeepLink() { return deepLink; }
    public String getTxHash() { return txHash; }
    public Integer getIncludedBlock() { return includedBlock; }
    public Integer getConfirmations() { return confirmations; }
    public Integer getRequiredConfirmations() { return requiredConfirmations; }
    public String getIncludedAt() { return includedAt; }
    public String getConfirmedAt() { return confirmedAt; }
    public String getFinalizedAt() { return finalizedAt; }
    public String getUser() { return user; }
    public Map<String, Object> getMetadata() { return metadata; }
    public String getExpiresAt() { return expiresAt; }

    public boolean isConfirmed() {
        return PaymentStatus.CONFIRMED == getStatusEnum() || PaymentStatus.FINALIZED == getStatusEnum();
    }

    public boolean isFinalized() {
        return PaymentStatus.FINALIZED == getStatusEnum();
    }

    public boolean isTerminal() {
        PaymentStatus s = getStatusEnum();
        return s == PaymentStatus.CONFIRMED || s == PaymentStatus.FINALIZED ||
               s == PaymentStatus.EXPIRED || s == PaymentStatus.FAILED;
    }
}
