import test from 'node:test';
import assert from 'node:assert/strict';
import { PoeClient, PoeApiError, PaymentStatus, isTerminalStatus } from './poe-api.mjs';

function mockFetch(handler) {
  return async (url, init) => {
    const body = init?.body ? JSON.parse(init.body) : undefined;
    return handler({ url, init, body });
  };
}

function response(status, data) {
  return {
    ok: status >= 200 && status < 300,
    status,
    async text() { return data === undefined ? '' : JSON.stringify(data); },
  };
}

test('payment lifecycle and auth header', async () => {
  const calls = [];
  const client = new PoeClient({
    baseUrl: 'http://127.0.0.1:8090/',
    apiKey: 'sk_test',
    fetchImpl: mockFetch(({ url, init, body }) => {
      calls.push(`${init.method} ${url}`);
      assert.equal(init.headers.authorization, 'Bearer sk_test');
      if (url.endsWith('/v1/app/pay') && init.method === 'POST') {
        assert.equal(body.item, 'sword');
        return response(200, { pay_id: 'pay_x', status: PaymentStatus.PENDING, required_confirmations: 6 });
      }
      if (url.endsWith('/v1/app/pay/pay_x?wait=30s')) {
        return response(200, { pay_id: 'pay_x', status: PaymentStatus.CONFIRMED, confirmations: 6 });
      }
      if (url.endsWith('/v1/app/pay/pay_x/finalize')) {
        return response(200, { pay_id: 'pay_x', status: PaymentStatus.FINALIZED });
      }
      if (url.endsWith('/v1/sandbox/pay/pay_x/simulate')) {
        return response(200, { pay_id: 'pay_x', status: PaymentStatus.CONFIRMED });
      }
      return response(404, { code: 'not_found', error: 'unknown' });
    }),
  });
  const created = await client.createPayment({ item: 'sword', amount: '1.00' });
  assert.equal(created.status, PaymentStatus.PENDING);
  const got = await client.getPayment('pay_x', { wait: '30s' });
  assert.equal(got.status, PaymentStatus.CONFIRMED);
  assert.equal(isTerminalStatus(got.status), true);
  const finalized = await client.finalizePayment('pay_x');
  assert.equal(finalized.status, PaymentStatus.FINALIZED);
  const simulated = await client.simulatePayment('pay_x');
  assert.equal(simulated.status, PaymentStatus.CONFIRMED);
  assert.equal(calls.length, 4);
});

test('API errors and validation', async () => {
  const client = new PoeClient({
    baseUrl: 'http://127.0.0.1:8090',
    apiKey: 'sk',
    fetchImpl: mockFetch(() => response(429, { code: 'rate_limited', error: 'rate limit exceeded' })),
  });
  await assert.rejects(
    () => client.createPayment({ item: 'x', amount: '1' }),
    (err) => err instanceof PoeApiError && err.status === 429 && err.code === 'rate_limited',
  );
  assert.throws(() => client.createPayment({}), /item is required/);
});
