// Minimal L2 exit-tree proof verification + L1 anchor-window check.
// Usage:
//   node proof-anchor.mjs
//   POE_RPC_URL=... POE_L2_URL=... POE_ANCHOR_ACCOUNT=3 POE_ACCOUNT=0 node proof-anchor.mjs
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const RPC = process.env.POE_RPC_URL || 'https://poe.myhelp.vip/rpc';
const L2 = (process.env.POE_L2_URL || 'https://poe.myhelp.vip/l2').replace(/\/+$/, '');
const ANCHOR = Number(process.env.POE_ANCHOR_ACCOUNT || 3);
const account = Number(process.env.POE_ACCOUNT || 0);

const h = (...parts) => createHash('sha256').update(Buffer.concat(parts)).digest();
const u32 = (n) => { const b = Buffer.alloc(4); b.writeUInt32BE(n); return b; };
const u64 = (n) => { const b = Buffer.alloc(8); b.writeBigUInt64BE(BigInt(n)); return b; };

export function verifySparseProof(proof) {
  if (!proof || !Array.isArray(proof.siblings) || proof.siblings.length !== 32) return false;
  const empty = Buffer.alloc(32);
  let node = proof.exists ? h(Buffer.from([0]), u32(Number(proof.account)), u64(Number(proof.cumulative))) : empty;
  for (let level = 31; level >= 0; level--) {
    const sib = Buffer.from(proof.siblings[level], 'hex');
    if (sib.length !== 32) return false;
    const bit = Number((BigInt(Number(proof.account)) >> BigInt(31 - level)) & 1n);
    node = h(Buffer.from([1]), ...(bit === 0 ? [node, sib] : [sib, node]));
  }
  return node.toString('hex').toUpperCase() === String(proof.root || '').toUpperCase();
}

export function findAnchoredEpoch(anchorDataHex, anchorNOperation, proofRoot) {
  const data = Buffer.from(anchorDataHex || '', 'hex');
  const roots = [];
  for (let i = 0; i + 32 <= data.length; i += 32) {
    roots.push(data.subarray(i, i + 32).toString('hex').toUpperCase());
  }
  const idx = roots.lastIndexOf(String(proofRoot || '').toUpperCase());
  if (idx < 0) return null;
  const age = roots.length - 1 - idx;
  return Number(anchorNOperation) - age;
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const rpc = async (method, params) => {
    const r = await fetch(RPC, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    });
    const j = await r.json();
    if (j.error) throw new Error(j.error.message);
    return j.result;
  };
  const proof = await (await fetch(`${L2}/proof?account=${account}`)).json();
  if (!verifySparseProof(proof)) throw new Error('Merkle proof does not verify against proof.root');

  const anchor = await rpc('getaccount', { account: ANCHOR });
  const epoch = findAnchoredEpoch(anchor.data || '', anchor.n_operation, proof.root);
  if (epoch === null) {
    console.log({
      merkle_valid: true,
      anchored: false,
      account,
      cumulative: proof.cumulative,
      root: proof.root,
      anchor: ANCHOR,
      note: 'anchor account has no matching root window',
    });
  } else {
    console.log({
      merkle_valid: true,
      anchored: true,
      account,
      cumulative: proof.cumulative,
      root: proof.root,
      anchor: ANCHOR,
      epoch,
    });
  }
}
