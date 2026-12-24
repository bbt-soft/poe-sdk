#!/usr/bin/env node
// Zero-dependency local mock of the PoE App API for SDK/UI development.
// It keeps payments in memory, does not touch L1/L2 and does not send webhooks.
import { randomBytes } from 'node:crypto';
import { createServer } from 'node:http';

const PORT = Number(process.env.POE_SANDBOX_PORT || 8090);
const HOST = process.env.POE_SANDBOX_HOST || '127.0.0.1';
const API_KEY = process.env.POE_SANDBOX_API_KEY || 'sk_test';
const APP_ID = process.env.POE_SANDBOX_APP_ID || 'my_game';
const PAYEE = Number(process.env.POE_SANDBOX_PAYEE || 100);
const PUBLIC_BASE = (process.env.POE_SANDBOX_PUBLIC_BASE || `http://${HOST}:${PORT}`).replace(/\/+$/, '');
const TTL_MS = Number(process.env.POE_SANDBOX_TTL_MS || 15 * 60 * 1000);
const REQUIRED_CONFIRMATIONS = Number(process.env.POE_SANDBOX_REQUIRED_CONFIRMATIONS || 6);

const payments = new Map();

function nowIso() {
  return new Date().toISOString();
}

function json(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(body),
    'access-control-allow-origin': '*',
    'access-control-allow-headers': 'authorization, content-type, accept, x-sandbox-admin',
    'access-control-allow-methods': 'GET, POST, OPTIONS',
  });
  res.end(body);
}

function html(res, status, body) {
  res.writeHead(status, {
    'content-type': 'text/html; charset=utf-8',
    'content-length': Buffer.byteLength(body),
  });
  res.end(body);
}

function authorized(req) {
  return req.headers.authorization === `Bearer ${API_KEY}`;
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.setEncoding('utf8');
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1_000_000) {
        reject(new Error('request body too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!raw.trim()) return resolve({});
      try {
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          return reject(new Error('JSON object required'));
        }
        resolve(parsed);
      } catch {
        reject(new Error('invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

function paymentView(p) {
  if (p.status === 'pending' && Date.now() > p.expiresAtMs) {
    p.status = 'expired';
  }
  const view = {
    pay_id: p.pay_id,
    app_id: p.app_id,
    merchant: p.app_id,
    item: p.item,
    amount: p.amount,
    amount_raw: p.amount_raw,
    currency: 'PAR',
    status: p.status,
    settle: 'l2',
    payee: p.payee,
    pay_url: p.pay_url,
    deeplink: p.deeplink,
    user: p.user,
    expires_at: p.expires_at,
    required_confirmations: REQUIRED_CONFIRMATIONS,
  };
  if (p.metadata !== undefined) view.metadata = p.metadata;
  if (p.included_block) view.included_block = p.included_block;
  if (p.confirmations) view.confirmations = p.confirmations;
  if (p.included_at) view.included_at = p.included_at;
  if (p.confirmed_at) view.confirmed_at = p.confirmed_at;
  if (p.finalized_at) view.finalized_at = p.finalized_at;
  if (p.tx_hash) view.tx_hash = p.tx_hash;
  return view;
}

function checkoutView(p) {
  const view = paymentView(p);
  return {
    pay_id: view.pay_id,
    merchant: view.app_id,
    item: view.item,
    amount: view.amount,
    currency: view.currency,
    status: view.status,
    payee: view.payee,
    pay_url: view.pay_url,
    deeplink: view.deeplink,
    settle: view.settle,
    expires_at: view.expires_at,
  };
}

function newPayId() {
  return `pay_${randomBytes(8).toString('hex')}`;
}

function parseAmount(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return null;
  return { raw: Math.round(n * 10000), text: n.toFixed(4) };
}

async function handle(req, res, url) {
  const path = url.pathname;

  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'access-control-allow-origin': '*',
      'access-control-allow-headers': 'authorization, content-type, accept, x-sandbox-admin',
      'access-control-allow-methods': 'GET, POST, OPTIONS',
    });
    return res.end();
  }

  if (req.method === 'GET' && path === '/healthz') {
    return json(res, 200, { ok: true, service: 'poe-sdk-sandbox', sandbox: true });
  }

  if (req.method === 'GET' && path.startsWith('/pay/')) {
    const payId = decodeURIComponent(path.slice('/pay/'.length));
    const p = payments.get(payId);
    if (!p) return html(res, 404, '<h1>Payment not found</h1>');
    const view = paymentView(p);
    return html(
      res,
      200,
      `<!doctype html><meta charset="utf-8"><title>PoE Sandbox Pay</title>
<body style="font-family:system-ui;max-width:640px;margin:40px auto">
<h1>PoE App API Sandbox</h1>
<p><b>pay_id:</b> ${view.pay_id}</p>
<p><b>item:</b> ${view.item}</p>
<p><b>amount:</b> ${view.amount} ${view.currency}</p>
<p><b>status:</b> ${view.status}</p>
<p>本地 mock 沙盒：请在商户端/SDK 示例中点击 Simulate payment，或调用
<code>POST /v1/sandbox/pay/${view.pay_id}/simulate</code>。</p>
</body>`,
    );
  }

  if (req.method === 'GET' && path.startsWith('/v1/checkout/')) {
    const payId = decodeURIComponent(path.slice('/v1/checkout/'.length));
    const p = payments.get(payId);
    if (!p) return json(res, 404, { error: 'payment not found', code: 'not_found' });
    return json(res, 200, checkoutView(p));
  }

  if (path.startsWith('/v1/app/') || path.startsWith('/v1/sandbox/')) {
    if (!authorized(req)) {
      return json(res, 401, { error: 'invalid API key', code: 'unauthorized' });
    }
  }

  if (req.method === 'GET' && path === '/v1/app/balance') {
    const user = url.searchParams.get('user');
    if (!user) return json(res, 400, { error: 'user is required', code: 'invalid_request' });
    const account = Number(String(user).split('-')[0]);
    if (!Number.isSafeInteger(account) || account <= 0) {
      return json(res, 400, { error: 'invalid user account', code: 'invalid_request' });
    }
    const raw = Number(process.env.POE_SANDBOX_BALANCE_RAW || 10000000);
    const balance = (raw / 10000).toFixed(4);
    return json(res, 200, {
      app_id: APP_ID,
      user,
      account,
      source: 'l2',
      par: balance,
      par_raw: raw,
      l1: { balance, balance_raw: raw },
      l2: { balance, balance_raw: raw },
      tokens: [],
    });
  }

  if (req.method === 'POST' && path === '/v1/app/pay') {
    let body;
    try {
      body = await readJson(req);
    } catch (e) {
      return json(res, 400, { error: e.message, code: 'invalid_request' });
    }
    const item = typeof body.item === 'string' ? body.item.trim() : '';
    if (!item) return json(res, 400, { error: 'item is required', code: 'invalid_request' });
    const amount = parseAmount(body.amount);
    if (!amount) return json(res, 400, { error: 'amount must be positive', code: 'invalid_request' });
    const id = newPayId();
    const now = Date.now();
    const p = {
      pay_id: id,
      app_id: APP_ID,
      item,
      amount: amount.text,
      amount_raw: amount.raw,
      payee: PAYEE,
      user: typeof body.user === 'string' ? body.user : '',
      metadata: body.metadata,
      callback_url: body.callback_url,
      status: 'pending',
      pay_url: `${PUBLIC_BASE}/pay/${encodeURIComponent(id)}`,
      deeplink: `poe://pay/${encodeURIComponent(id)}`,
      expiresAtMs: now + TTL_MS,
      expires_at: new Date(now + TTL_MS).toISOString(),
      created_at: new Date(now).toISOString(),
    };
    payments.set(id, p);
    return json(res, 200, paymentView(p));
  }

  const appMatch = path.match(/^\/v1\/app\/pay\/([^/]+)(?:\/(finalize))?$/);
  if (appMatch) {
    const payId = decodeURIComponent(appMatch[1]);
    const action = appMatch[2];
    const p = payments.get(payId);
    if (!p) return json(res, 404, { error: 'payment not found', code: 'not_found' });
    if (!action && req.method === 'GET') {
      return json(res, 200, paymentView(p));
    }
    if (action === 'finalize' && req.method === 'POST') {
      const view = paymentView(p);
      if (p.status === 'finalized') return json(res, 200, view);
      if (p.status !== 'confirmed') {
        return json(res, 409, { error: 'payment must be confirmed before finalize', code: 'conflict' });
      }
      p.status = 'finalized';
      p.finalized_at = nowIso();
      return json(res, 200, paymentView(p));
    }
  }

  const simMatch = path.match(/^\/v1\/sandbox\/pay\/([^/]+)\/simulate$/);
  if (simMatch && req.method === 'POST') {
    const payId = decodeURIComponent(simMatch[1]);
    const p = payments.get(payId);
    if (!p) return json(res, 404, { error: 'payment not found', code: 'not_found' });
    const view = paymentView(p);
    if (p.status !== 'pending') {
      return json(res, 409, { error: `cannot simulate payment in status ${p.status}`, code: 'conflict' });
    }
    p.status = 'confirmed';
    p.included_block = 1;
    p.confirmations = REQUIRED_CONFIRMATIONS;
    p.included_at = nowIso();
    p.confirmed_at = nowIso();
    p.tx_hash = `sandbox:${p.pay_id}`;
    return json(res, 200, paymentView(p));
  }

  return json(res, 404, { error: 'not found', code: 'not_found' });
}

const server = createServer((req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || `${HOST}:${PORT}`}`);
  handle(req, res, url).catch((err) => {
    if (!res.headersSent) json(res, 500, { error: err.message || 'internal error', code: 'internal_error' });
    else res.end();
  });
});

server.listen(PORT, HOST, () => {
  console.log(`PoE App API sandbox listening on http://${HOST}:${PORT}`);
  console.log(`API key: ${API_KEY}  app_id: ${APP_ID}  payee: ${PAYEE}`);
});

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => server.close(() => process.exit(0)));
}
