export const PaymentStatus = Object.freeze({
  PENDING: 'pending',
  INCLUDED: 'included',
  CONFIRMED: 'confirmed',
  FINALIZED: 'finalized',
  EXPIRED: 'expired',
  FAILED: 'failed',
});

export class PoeApiError extends Error {
  constructor(status, code, message, body = '') {
    super(message || `PoE API HTTP ${status}`);
    this.name = 'PoeApiError';
    this.status = status;
    this.code = code || '';
    this.body = body;
  }
}

export class PoeClient {
  constructor({ baseUrl, apiKey, fetchImpl = fetch, timeoutMs = 30000 }) {
    if (!baseUrl) throw new Error('baseUrl is required');
    if (!apiKey) throw new Error('apiKey is required');
    this.baseUrl = String(baseUrl).replace(/\/+$/, '');
    this.apiKey = String(apiKey);
    this.fetchImpl = fetchImpl;
    this.timeoutMs = timeoutMs;
  }

  async request(method, path, body) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const headers = { authorization: `Bearer ${this.apiKey}`, accept: 'application/json' };
      if (body !== undefined) headers['content-type'] = 'application/json';
      const res = await this.fetchImpl(this.baseUrl + path, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: controller.signal,
      });
      const text = await res.text();
      let data = null;
      if (text) {
        try { data = JSON.parse(text); } catch { data = null; }
      }
      if (!res.ok) {
        throw new PoeApiError(res.status, data?.code, data?.error || `HTTP ${res.status}`, text);
      }
      return data;
    } finally {
      clearTimeout(timer);
    }
  }

  createPayment(input) {
    if (!input || !input.item) throw new Error('item is required');
    if (input.amount === undefined || input.amount === null || input.amount === '') throw new Error('amount is required');
    return this.request('POST', '/v1/app/pay', input);
  }

  getPayment(payId, { wait } = {}) {
    if (!payId) throw new Error('pay_id is required');
    const query = wait ? `?wait=${encodeURIComponent(wait)}` : '';
    return this.request('GET', `/v1/app/pay/${encodeURIComponent(payId)}${query}`);
  }

  finalizePayment(payId) {
    if (!payId) throw new Error('pay_id is required');
    return this.request('POST', `/v1/app/pay/${encodeURIComponent(payId)}/finalize`);
  }

  simulatePayment(payId) {
    if (!payId) throw new Error('pay_id is required');
    return this.request('POST', `/v1/sandbox/pay/${encodeURIComponent(payId)}/simulate`);
  }

  health() {
    return this.request('GET', '/healthz');
  }
}

export function isTerminalStatus(status) {
  return status === PaymentStatus.CONFIRMED || status === PaymentStatus.FINALIZED ||
    status === PaymentStatus.EXPIRED || status === PaymentStatus.FAILED;
}
