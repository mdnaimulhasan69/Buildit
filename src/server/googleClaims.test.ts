import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GOOGLE_BAD_PAYLOAD, GOOGLE_EMAIL_NOT_VERIFIED, readGoogleClaims } from './googleClaims.ts';

const good = {
  email: 'Naimul.Hasan@Gmail.com ',
  email_verified: true,
  sub: '109876543210',
  name: ' Naimul Hasan ',
  picture: 'https://lh3.googleusercontent.com/a/photo'
};

test('a verified Google person is accepted, with a tidy email, name and picture', () => {
  const r = readGoogleClaims(good);
  assert.equal(r.valid, true);
  if (r.valid) {
    assert.equal(r.payload.email, 'naimul.hasan@gmail.com');
    assert.equal(r.payload.name, 'Naimul Hasan');
    assert.equal(r.payload.picture, 'https://lh3.googleusercontent.com/a/photo');
    assert.equal(r.payload.sub, '109876543210');
  }
});

test('an email that Google has not verified is refused', () => {
  for (const flag of [false, undefined, 'false', 'yes', 1, null]) {
    const r = readGoogleClaims({ ...good, email_verified: flag });
    assert.deepEqual(r, { valid: false, error: GOOGLE_EMAIL_NOT_VERIFIED }, String(flag));
  }
});

test('the older tokeninfo style "true" is accepted', () => {
  assert.equal(readGoogleClaims({ ...good, email_verified: 'true' }).valid, true);
});

test('a token without an email or a subject is refused', () => {
  assert.deepEqual(readGoogleClaims({ ...good, email: undefined }), { valid: false, error: GOOGLE_BAD_PAYLOAD });
  assert.deepEqual(readGoogleClaims({ ...good, email: 'not-an-email' }), { valid: false, error: GOOGLE_BAD_PAYLOAD });
  assert.deepEqual(readGoogleClaims({ ...good, sub: '' }), { valid: false, error: GOOGLE_BAD_PAYLOAD });
  for (const bad of [null, undefined, 'text', 42, []]) {
    assert.equal(readGoogleClaims(bad as any).valid, false, String(bad));
  }
});

test('without a name the start of the email is used', () => {
  const r = readGoogleClaims({ ...good, name: '   ' });
  assert.equal(r.valid && r.payload.name, 'naimul.hasan');
});

test('a picture that is not a secure web address is dropped', () => {
  for (const pic of ['javascript:alert(1)', 'http://example.com/a.png', 'data:image/png;base64,AAAA', 5, '']) {
    const r = readGoogleClaims({ ...good, picture: pic });
    assert.equal(r.valid && r.payload.picture, undefined, String(pic));
  }
});
