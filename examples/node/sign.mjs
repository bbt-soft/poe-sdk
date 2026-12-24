// Minimal PoE wallet challenge signing example (ML-DSA-44, deterministic seed).
// Matches the PoE wallet / MCP wallet-auth convention:
//   seed = SHA3-256(passphrase)
//   ML-DSA-44 FIPS 204 internal raw message signature
//
// Usage:
//   npm install
//   WALLET_PHRASE='my-seed' node sign.mjs <64-hex-challenge>
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { ml_dsa44 } from '@noble/post-quantum/ml-dsa.js';

export function signChallenge({ phrase, challengeHex }) {
  if (!phrase) throw new Error('phrase is required');
  if (!/^[0-9a-fA-F]{64}$/.test(String(challengeHex || ''))) {
    throw new Error('challenge must be 64 hex characters (32 bytes)');
  }
  const seed = createHash('sha3-256').update(phrase).digest();
  const keys = ml_dsa44.keygen(seed);
  const sig = ml_dsa44.internal.sign(Buffer.from(challengeHex, 'hex'), keys.secretKey);
  const enc = Buffer.alloc(3 + keys.publicKey.length);
  enc[0] = 0x01;
  enc.writeUInt16LE(keys.publicKey.length, 1);
  Buffer.from(keys.publicKey).copy(enc, 3);
  return {
    enc_pubkey: enc.toString('hex'),
    signature: Buffer.from(sig).toString('hex'),
  };
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const challengeHex = process.argv[2] || '';
  if (!/^[0-9a-fA-F]{64}$/.test(challengeHex)) {
    console.error('usage: WALLET_PHRASE=... node sign.mjs <64-hex-challenge>');
    process.exit(2);
  }
  const phrase = process.env.WALLET_PHRASE || '';
  if (!phrase) {
    console.error('set WALLET_PHRASE (never hardcode real wallet phrases)');
    process.exit(2);
  }
  console.log(JSON.stringify(signChallenge({ phrase, challengeHex }), null, 2));
}
