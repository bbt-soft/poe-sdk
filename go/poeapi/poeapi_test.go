package poeapi

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestClientPaymentLifecycle(t *testing.T) {
	var calls []string
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("Authorization") != "Bearer sk_test" {
			t.Fatalf("auth header = %q", r.Header.Get("Authorization"))
		}
		calls = append(calls, r.Method+" "+r.URL.Path)
		w.Header().Set("Content-Type", "application/json")
		switch {
		case r.Method == http.MethodPost && r.URL.Path == "/v1/app/pay":
			var in CreatePaymentRequest
			_ = json.NewDecoder(r.Body).Decode(&in)
			if in.Item != "sword" || in.Amount != "1.00" {
				t.Fatalf("create input = %+v", in)
			}
			_ = json.NewEncoder(w).Encode(map[string]any{
				"pay_id": "pay_x", "app_id": "app", "item": in.Item, "amount": in.Amount,
				"amount_raw": 10000, "currency": "PAR", "status": StatusPending,
				"required_confirmations": 6, "settle": "l1", "pay_url": "https://pay/pay_x",
				"deeplink": "poe://pay/pay_x", "expires_at": "2026-12-24T00:00:00Z",
			})
		case r.Method == http.MethodGet && r.URL.Path == "/v1/app/pay/pay_x":
			if r.URL.Query().Get("wait") != "30s" {
				t.Fatalf("wait = %q", r.URL.Query().Get("wait"))
			}
			_ = json.NewEncoder(w).Encode(map[string]any{
				"pay_id": "pay_x", "status": StatusConfirmed,
				"confirmations": 6, "required_confirmations": 6,
			})
		case r.Method == http.MethodPost && r.URL.Path == "/v1/app/pay/pay_x/finalize":
			_ = json.NewEncoder(w).Encode(map[string]any{"pay_id": "pay_x", "status": StatusFinalized})
		case r.Method == http.MethodPost && r.URL.Path == "/v1/sandbox/pay/pay_x/simulate":
			_ = json.NewEncoder(w).Encode(map[string]any{"pay_id": "pay_x", "status": StatusConfirmed})
		default:
			w.WriteHeader(http.StatusNotFound)
			_ = json.NewEncoder(w).Encode(map[string]any{"code": "not_found", "error": "unknown"})
		}
	}))
	defer srv.Close()
	c := New(srv.URL+"/", "sk_test")
	p, err := c.CreatePayment(context.Background(), CreatePaymentRequest{Item: "sword", Amount: "1.00"})
	if err != nil || p.PayID != "pay_x" || p.RequiredConfirmations != 6 {
		t.Fatalf("CreatePayment: %+v err=%v", p, err)
	}
	p, err = c.GetPayment(context.Background(), "pay_x", "30s")
	if err != nil || p.Status != StatusConfirmed || p.Confirmations != 6 {
		t.Fatalf("GetPayment: %+v err=%v", p, err)
	}
	p, err = c.FinalizePayment(context.Background(), "pay_x")
	if err != nil || p.Status != StatusFinalized {
		t.Fatalf("FinalizePayment: %+v err=%v", p, err)
	}
	p, err = c.SimulatePayment(context.Background(), "pay_x")
	if err != nil || p.Status != StatusConfirmed {
		t.Fatalf("SimulatePayment: %+v err=%v", p, err)
	}
	if len(calls) != 4 {
		t.Fatalf("calls = %v", calls)
	}
}

func TestClientAPIErrorAndValidation(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusTooManyRequests)
		_ = json.NewEncoder(w).Encode(map[string]any{"code": "rate_limited", "error": "rate limit exceeded"})
	}))
	defer srv.Close()
	c := New(srv.URL, "sk")
	_, err := c.CreatePayment(context.Background(), CreatePaymentRequest{Item: "x", Amount: "1"})
	var ae *APIError
	if !errors.As(err, &ae) || ae.Status != http.StatusTooManyRequests || ae.Code != "rate_limited" {
		t.Fatalf("error = %#v", err)
	}
	if _, err := c.CreatePayment(context.Background(), CreatePaymentRequest{}); err == nil {
		t.Fatal("empty request accepted")
	}
}
