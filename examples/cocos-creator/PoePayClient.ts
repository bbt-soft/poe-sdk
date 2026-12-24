// Framework-free TypeScript client for Cocos Creator 3.x (web/native via fetch).
// Sandbox only: keep the merchant API key on your game server in production.

export interface PayRequest {
  pay_id: string;
  item: string;
  amount: string;
  amount_raw: number;
  currency: string;
  status: string;
  settle: string;
  payee?: number;
  pay_url: string;
  deeplink: string;
  tx_hash?: string;
}

export class PoePayError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = 'PoePayError';
  }
}

export class PoePayClient {
  constructor(
    private readonly baseUrl: string,
    private readonly apiKey: string,
  ) {}

  create(item: string, amount: string, user?: string,
         callbackUrl?: string, metadata?: Record<string, unknown>): Promise<PayRequest> {
    const body: Record<string, unknown> = { item, amount };
    if (user) body.user = user;
    if (callbackUrl) body.callback_url = callbackUrl;
    if (metadata) body.metadata = metadata;
    return this.request<PayRequest>('POST', '/v1/app/pay', body);
  }

  get(payId: string, wait?: string): Promise<PayRequest> {
    const q = wait ? `?wait=${encodeURIComponent(wait)}` : '';
    return this.request<PayRequest>('GET', `/v1/app/pay/${encodeURIComponent(payId)}${q}`);
  }

  /** Sandbox only: confirms without touching the chain. */
  simulate(payId: string): Promise<PayRequest> {
    return this.request<PayRequest>(
      'POST', `/v1/sandbox/pay/${encodeURIComponent(payId)}/simulate`);
  }

  private request<T>(
    method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> {
    // XMLHttpRequest works on Cocos web and native (engine polyfill); fetch is
    // not guaranteed on all native targets.
    return new Promise<T>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open(method, this.baseUrl.replace(/\/$/, '') + path, true);
      xhr.setRequestHeader('Authorization', `Bearer ${this.apiKey}`);
      xhr.setRequestHeader('Accept', 'application/json');
      if (body) xhr.setRequestHeader('Content-Type', 'application/json');
      xhr.onerror = () => reject(new PoePayError(0, 'network error'));
      xhr.onload = () => {
        let data: any = null;
        if (xhr.responseText) {
          try { data = JSON.parse(xhr.responseText); } catch { data = null; }
        }
        if (xhr.status < 200 || xhr.status >= 300) {
          reject(new PoePayError(xhr.status, data?.error ?? `HTTP ${xhr.status}`));
          return;
        }
        if (!data) {
          reject(new PoePayError(0, 'invalid JSON response'));
          return;
        }
        resolve(data as T);
      };
      xhr.send(body ? JSON.stringify(body) : null);
    });
  }
}
