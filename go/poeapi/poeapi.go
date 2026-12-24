package poeapi

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"
)

// Payment statuses returned by the PoE App API.
const (
	StatusPending   = "pending"
	StatusIncluded  = "included"
	StatusConfirmed = "confirmed"
	StatusFinalized = "finalized"
	StatusExpired   = "expired"
	StatusFailed    = "failed"
)

// Client is a small dependency-free client for the PoE merchant App API.
type Client struct {
	BaseURL    string
	APIKey     string
	HTTPClient *http.Client
}

func New(baseURL, apiKey string) *Client {
	return &Client{
		BaseURL:    strings.TrimRight(strings.TrimSpace(baseURL), "/"),
		APIKey:     strings.TrimSpace(apiKey),
		HTTPClient: &http.Client{Timeout: 30 * time.Second},
	}
}

type APIError struct {
	Status  int
	Code    string
	Message string
	Body    string
}

func (e *APIError) Error() string {
	if e.Code != "" {
		return fmt.Sprintf("poe api %d %s: %s", e.Status, e.Code, e.Message)
	}
	return fmt.Sprintf("poe api %d: %s", e.Status, e.Message)
}

type CreatePaymentRequest struct {
	Item        string         `json:"item"`
	Amount      string         `json:"amount"`
	Currency    string         `json:"currency,omitempty"`
	User        string         `json:"user,omitempty"`
	Payee       string         `json:"payee,omitempty"`
	CallbackURL string         `json:"callback_url,omitempty"`
	Metadata    map[string]any `json:"metadata,omitempty"`
	Mode        string         `json:"mode,omitempty"`
}

type Payment struct {
	PayID                 string         `json:"pay_id"`
	AppID                 string         `json:"app_id"`
	Item                  string         `json:"item"`
	Amount                string         `json:"amount"`
	AmountRaw             uint64         `json:"amount_raw"`
	Currency              string         `json:"currency"`
	Status                string         `json:"status"`
	Settle                string         `json:"settle"`
	Payee                 uint32         `json:"payee,omitempty"`
	PayURL                string         `json:"pay_url"`
	DeepLink              string         `json:"deeplink"`
	TxHash                string         `json:"tx_hash,omitempty"`
	IncludedBlock         uint32         `json:"included_block,omitempty"`
	Confirmations         uint32         `json:"confirmations,omitempty"`
	RequiredConfirmations uint32         `json:"required_confirmations,omitempty"`
	IncludedAt            *time.Time     `json:"included_at,omitempty"`
	ConfirmedAt           *time.Time     `json:"confirmed_at,omitempty"`
	FinalizedAt           *time.Time     `json:"finalized_at,omitempty"`
	User                  string         `json:"user,omitempty"`
	Metadata              map[string]any `json:"metadata,omitempty"`
	ExpiresAt             time.Time      `json:"expires_at"`
}

// CreatePayment creates a pending payment intent.
func (c *Client) CreatePayment(ctx context.Context, in CreatePaymentRequest) (*Payment, error) {
	if strings.TrimSpace(in.Item) == "" {
		return nil, errors.New("item is required")
	}
	if strings.TrimSpace(in.Amount) == "" {
		return nil, errors.New("amount is required")
	}
	var out Payment
	if err := c.do(ctx, http.MethodPost, "/v1/app/pay", in, &out); err != nil {
		return nil, err
	}
	return &out, nil
}

// GetPayment fetches a payment. wait may be e.g. "30s" (server caps at 60s).
func (c *Client) GetPayment(ctx context.Context, payID, wait string) (*Payment, error) {
	if strings.TrimSpace(payID) == "" {
		return nil, errors.New("pay_id is required")
	}
	path := "/v1/app/pay/" + url.PathEscape(payID)
	if strings.TrimSpace(wait) != "" {
		path += "?wait=" + url.QueryEscape(wait)
	}
	var out Payment
	if err := c.do(ctx, http.MethodGet, path, nil, &out); err != nil {
		return nil, err
	}
	return &out, nil
}

// FinalizePayment marks a confirmed payment finalized under merchant/API policy.
func (c *Client) FinalizePayment(ctx context.Context, payID string) (*Payment, error) {
	if strings.TrimSpace(payID) == "" {
		return nil, errors.New("pay_id is required")
	}
	var out Payment
	if err := c.do(ctx, http.MethodPost, "/v1/app/pay/"+url.PathEscape(payID)+"/finalize", nil, &out); err != nil {
		return nil, err
	}
	return &out, nil
}

// SimulatePayment accelerates a sandbox payment without touching L1/L2.
func (c *Client) SimulatePayment(ctx context.Context, payID string) (*Payment, error) {
	if strings.TrimSpace(payID) == "" {
		return nil, errors.New("pay_id is required")
	}
	var out Payment
	if err := c.do(ctx, http.MethodPost, "/v1/sandbox/pay/"+url.PathEscape(payID)+"/simulate", nil, &out); err != nil {
		return nil, err
	}
	return &out, nil
}

func (c *Client) do(ctx context.Context, method, path string, body any, out any) error {
	if c == nil {
		return errors.New("client is nil")
	}
	if c.BaseURL == "" || c.APIKey == "" {
		return errors.New("base URL and API key are required")
	}
	var rdr io.Reader
	if body != nil {
		b, err := json.Marshal(body)
		if err != nil {
			return err
		}
		rdr = bytes.NewReader(b)
	}
	req, err := http.NewRequestWithContext(ctx, method, c.BaseURL+path, rdr)
	if err != nil {
		return err
	}
	req.Header.Set("Authorization", "Bearer "+c.APIKey)
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	hc := c.HTTPClient
	if hc == nil {
		hc = http.DefaultClient
	}
	resp, err := hc.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	data, err := io.ReadAll(io.LimitReader(resp.Body, 4<<20))
	if err != nil {
		return err
	}
	if resp.StatusCode >= 300 {
		ae := &APIError{Status: resp.StatusCode, Body: string(data)}
		var envelope struct {
			Code  string `json:"code"`
			Error string `json:"error"`
		}
		if json.Unmarshal(data, &envelope) == nil {
			ae.Code = envelope.Code
			ae.Message = envelope.Error
		}
		if ae.Message == "" {
			ae.Message = strings.TrimSpace(string(data))
		}
		return ae
	}
	if out != nil && len(data) > 0 {
		if err := json.Unmarshal(data, out); err != nil {
			return fmt.Errorf("decode payment response: %w", err)
		}
	}
	return nil
}
