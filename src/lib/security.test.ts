import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildOtpAuthUri,
  decodeBase32,
  encodeBase32,
  generateRecoveryCodes,
  generateTotpCode,
  generateTotpSecret,
  hashPassword,
  hashRecoveryCode,
  signAuthToken,
  validatePasswordStrength,
  verifyAndConsumeRecoveryCode,
  verifyAuthToken,
  verifyPassword,
  verifyTotpCode,
} from './security';

test('password hashing and verification rejects invalid passwords', async () => {
  assert.equal(validatePasswordStrength('short'), 'Password must be at least 8 characters long.');
  assert.equal(validatePasswordStrength('onlyletters'), 'Password must include at least one letter and one number.');
  assert.equal(validatePasswordStrength('StrongPass1'), null);

  const hash = await hashPassword('CediKicks2026!');
  assert.equal(await verifyPassword('CediKicks2026!', hash), true);
  assert.equal(await verifyPassword('WrongPass2026!', hash), false);
  assert.equal(await verifyPassword('CediKicks2026!', null), false);
});

test('Base32 encode and decode roundtrip preserves bytes', () => {
  const sample = Buffer.from('GhanaPremierLeague2026', 'utf8');
  const encoded = encodeBase32(sample);
  const decoded = decodeBase32(encoded);
  assert.equal(decoded.toString('utf8'), sample.toString('utf8'));
});

test('TOTP code verification accepts current and +/-1 window step and rejects stale codes', () => {
  const secret = generateTotpSecret();
  const uri = buildOtpAuthUri('admin@cedikicks.gh', secret);
  assert.match(uri, /^otpauth:\/\/totp\/Cedi%20Kicks/);

  const now = 1_760_000_000_000;
  const codeNow = generateTotpCode(secret, now);
  const codePrev = generateTotpCode(secret, now - 30_000);
  const codeStale = generateTotpCode(secret, now - 120_000);

  assert.equal(verifyTotpCode(secret, codeNow, now), true);
  assert.equal(verifyTotpCode(secret, codePrev, now), true);
  assert.equal(verifyTotpCode(secret, codeStale, now), false);
  assert.equal(verifyTotpCode(secret, 'abcdef', now), false);
});

test('recovery codes verify once and are consumed on use', () => {
  const codes = generateRecoveryCodes(4);
  assert.equal(codes.length, 4);
  const hashesJson = JSON.stringify(codes.map((c) => hashRecoveryCode(c)));

  const firstAttempt = verifyAndConsumeRecoveryCode(hashesJson, codes[1]);
  assert.equal(firstAttempt.valid, true);
  assert.equal(JSON.parse(firstAttempt.remainingHashesJson).length, 3);

  const replayAttempt = verifyAndConsumeRecoveryCode(firstAttempt.remainingHashesJson, codes[1]);
  assert.equal(replayAttempt.valid, false);
});

test('signed auth tokens verify payload, type, and detect tampering', () => {
  const token = signAuthToken(
    {
      typ: 'session',
      sub: 42,
      uid: 'uid-42',
      email: 'user@cedikicks.gh',
      mfaVerified: true,
    },
    300
  );

  const verified = verifyAuthToken(token, 'session');
  assert.ok(verified);
  assert.equal(verified.sub, 42);
  assert.equal(verified.mfaVerified, true);
  assert.equal(verifyAuthToken(token, 'mfa_challenge'), null);

  const tampered = `${token.slice(0, -4)}XXXX`;
  assert.equal(verifyAuthToken(tampered, 'session'), null);
});
