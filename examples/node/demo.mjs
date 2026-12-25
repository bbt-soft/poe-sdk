// One-command, read-only end-to-end PoE TESTNET demo:
//   1) L1 RPC: block height + latest block + account query
//   2) Wallet convention: deterministic ML-DSA-44 challenge signature (verified locally)
//   3) L2: sparse Merkle exit proof verification + L1 anchor-window check
//
// Usage:
//   npm install
//   npm run demo
//   POE_ACCOUNT=3 POE_L2_ACCOUNT=0 POE_ANCHOR_ACCOUNT=3 npm run demo
//
// This script never sends transactions, never uses a real wallet phrase, and
// never prints private keys. Default endpoints are the public TESTNET proxy.
import { createHash } from 'node:crypto';
import { ml_dsa44 } from '@noble/post-quantum/ml-dsa.js';
import { signChallenge } from './sign.mjs';
import { verifySparseProof, findAnchoredEpoch } from './proof-anchor.mjs';

const RPC = process.env.POE_RPC_URL || 'https://poe.myhelp.vip/rpc';
const L2 = (process.env.POE_L2_URL || 'https://poe.myhelp.vip/l2').replace(/\/+$/, '');
const ACCOUNT = Number(process.env.POE_ACCOUNT || 3);
const L2_ACCOUNT = Number(process.env.POE_L2_ACCOUNT || 0);
const ANCHOR = Number(process.env.POE_ANCHOR_ACCOUNT || 3);
const PHRASE = process.env.WALLET_PHRASE || 'poe-demo-phrase-not-a-real-wallet';

async function rpc(method, params) {
  const r = await fetch(RPC, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params: params || {} }),
  });
  const j = await r.json();
  if (j.error) throw new Error(`${method}: ${j.error.message}`);
  return j.result;
}

const challengeHex = createHash('sha3-256').update('poe-sdk-demo-challenge').digest('hex');

const height = await rpc('getblockcount', {});
const latestHeight = Math.max(0, Number(height) - 1);
const [latestBlock, account, anchor, proof] = await Promise.all([
  rpc('getblock', { block: latestHeight }),
  rpc('getaccount', { account: ACCOUNT }),
  rpc('getaccount', { account: ANCHOR }),
  fetch(`${L2}/proof?account=${L2_ACCOUNT}`).then(async (r) => {
    if (!r.ok) throw new Error(`L2 /proof HTTP ${r.status}`);
    return r.json();
  }),
]);

if (!verifySparseProof(proof)) {
  throw new Error('L2 sparse Merkle proof does not verify against proof.root');
}

const signature = signChallenge({ phrase: PHRASE, challengeHex });
const env = Buffer.from(signature.enc_pubkey, 'hex');
const sigOk = ml_dsa44.internal.verify(
  Buffer.from(signature.signature, 'hex'),
  Buffer.from(challengeHex, 'hex'),
  env.subarray(3),
);
if (!sigOk) throw new Error('wallet challenge signature failed local verification');

const epoch = findAnchoredEpoch(anchor.data || '', anchor.n_operation, proof.root);

console.log(JSON.stringify({
  ok: true,
  network: 'TESTNET',
  l1: {
    rpc: RPC,
    height: Number(height),
    latest_block: latestHeight,
    latest_timestamp: latestBlock.timestamp,
    account: account.account,
    balance: account.balance,
    locked_balance: account.locked_balance,
    n_operation: account.n_operation,
  },
  wallet: {
    algorithm: 'ML-DSA-44',
    challenge_hex: challengeHex,
    signature_valid: sigOk,
    signature_bytes: signature.signature.length / 2,
    enc_pubkey_prefix: signature.enc_pubkey.slice(0, 16),
  },
  l2: {
    url: L2,
    account: L2_ACCOUNT,
    merkle_valid: true,
    cumulative: proof.cumulative,
    root: proof.root,
    anchor_account: ANCHOR,
    anchored: epoch !== null,
    anchor_epoch: epoch,
    note: epoch === null ? 'anchor account has no matching root window (normal on an unanchored TESTNET)' : 'found anchor root window',
  },
}, null, 2));
