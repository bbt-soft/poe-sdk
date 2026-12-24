import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { ml_dsa44 } from '@noble/post-quantum/ml-dsa.js';
import { signChallenge } from './sign.mjs';
import { findAnchoredEpoch, verifySparseProof } from './proof-anchor.mjs';

test('wallet challenge signing produces a valid PoE ML-DSA-44 proof', () => {
  const challengeHex = '5a71dfdf954a5c5277b3f8a1456ae2ad7baa3260b244aed3da403698d7c38a1d';
  const proof = signChallenge({ phrase: 'unit-test-seed', challengeHex });
  assert.match(proof.enc_pubkey, /^012005[0-9a-f]{2624}$/);
  assert.equal(proof.signature.length, 2420 * 2);
  const env = Buffer.from(proof.enc_pubkey, 'hex');
  const pub = env.subarray(3);
  assert.equal(pub.length, 1312);
  const ok = ml_dsa44.internal.verify(
    Buffer.from(proof.signature, 'hex'),
    Buffer.from(challengeHex, 'hex'),
    pub,
  );
  assert.equal(ok, true);
});

test('sparse Merkle exclusion proof verifies and tampering fails', () => {
  const h = (...parts) => createHash('sha256').update(Buffer.concat(parts)).digest();
  const empty = Buffer.alloc(32);
  const defaults = [empty];
  for (let i = 1; i <= 32; i++) defaults.push(h(Buffer.from([1]), defaults[i - 1], defaults[i - 1]));
  const siblings = [];
  for (let level = 0; level < 32; level++) {
    siblings.push(defaults[31 - level].toString('hex'));
  }
  const proof = { account: 0, cumulative: 0, exists: false, siblings, root: defaults[32].toString('hex').toUpperCase() };
  assert.equal(verifySparseProof(proof), true);
  assert.equal(verifySparseProof({ ...proof, root: '00'.repeat(32) }), false);
  const bad = { ...proof, siblings: [...siblings] };
  bad.siblings[0] = 'ff'.repeat(32);
  assert.equal(verifySparseProof(bad), false);
});

test('anchor root window selects the correct epoch', () => {
  const roots = ['11'.repeat(32), '22'.repeat(32), '33'.repeat(32)];
  const data = roots.join('');
  assert.equal(findAnchoredEpoch(data, 5, roots[2].toUpperCase()), 5);
  assert.equal(findAnchoredEpoch(data, 5, roots[1]), 4);
  assert.equal(findAnchoredEpoch(data, 5, roots[0]), 3);
  assert.equal(findAnchoredEpoch(data, 5, '44'.repeat(32)), null);
});
