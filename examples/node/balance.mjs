// Minimal L1 balance query using PoE JSON-RPC.
// Usage: node balance.mjs
//        POE_RPC_URL=http://127.0.0.1:4303/ POE_ACCOUNT=3 node balance.mjs
const RPC = process.env.POE_RPC_URL || 'https://poe.myhelp.vip/rpc';
const account = Number(process.env.POE_ACCOUNT || 12345);

const r = await fetch(RPC, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'getaccount', params: { account } }),
});
const j = await r.json();
if (j.error) throw new Error(j.error.message);
console.log({
  account: j.result.account,
  balance: j.result.balance,
  locked_balance: j.result.locked_balance,
  n_operation: j.result.n_operation,
});
