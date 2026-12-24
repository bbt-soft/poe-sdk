package io.poe.sdk;

public final class PoeApiException extends RuntimeException {
    private final int status;
    private final String code;
    private final String body;

    public PoeApiException(int status, String code, String message, String body) {
        super(message == null || message.isBlank() ? "PoE API HTTP " + status : message);
        this.status = status;
        this.code = code == null ? "" : code;
        this.body = body == null ? "" : body;
    }

    public int status() {
        return status;
    }

    public String code() {
        return code;
    }

    public String body() {
        return body;
    }
}
