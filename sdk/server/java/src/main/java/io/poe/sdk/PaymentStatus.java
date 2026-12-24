package io.poe.sdk;

public enum PaymentStatus {
    PENDING("pending"),
    INCLUDED("included"),
    CONFIRMED("confirmed"),
    FINALIZED("finalized"),
    EXPIRED("expired"),
    FAILED("failed"),
    UNKNOWN("");

    private final String value;

    PaymentStatus(String value) {
        this.value = value;
    }

    public String value() {
        return value;
    }

    public static PaymentStatus from(String value) {
        for (PaymentStatus s : values()) {
            if (s.value.equals(value)) return s;
        }
        return UNKNOWN;
    }
}
