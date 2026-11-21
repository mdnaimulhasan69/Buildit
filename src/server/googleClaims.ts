/**
 * What BuildIt accepts from Google after the sign-in token has been checked (signature, audience, expiry).
 * Kept free of any Google or database code so it is easy to test.
 *
 * The account is found (or made) by the email address, so only an email that Google says is verified may sign in.
 */
export interface GoogleProfile {
  email: string;
  name: string;
  picture?: string;
  sub: string;
}

export type GoogleClaimsResult = { valid: true; payload: GoogleProfile } | { valid: false; error: string };

export const GOOGLE_NOT_SET_UP = 'Google sign-in is not set up yet';
export const GOOGLE_EMAIL_NOT_VERIFIED = 'Your Google email address is not verified, so it cannot be used to sign in.';
export const GOOGLE_BAD_PAYLOAD = 'Invalid Google token payload';

export function readGoogleClaims(claims: unknown): GoogleClaimsResult {
  const c = (claims && typeof claims === 'object' ? claims : {}) as Record<string, unknown>;

  const email = typeof c.email === 'string' ? c.email.trim().toLowerCase() : '';
  const sub = typeof c.sub === 'string' ? c.sub : '';
  if (!email || !email.includes('@') || !sub) return { valid: false, error: GOOGLE_BAD_PAYLOAD };

  // Google writes this as true/false in the token (the older tokeninfo page wrote "true"/"false").
  const verified = c.email_verified === true || c.email_verified === 'true';
  if (!verified) return { valid: false, error: GOOGLE_EMAIL_NOT_VERIFIED };

  const name = typeof c.name === 'string' && c.name.trim() ? c.name.trim() : email.split('@')[0];
  // A picture is only kept when it is a secure web address.
  const picture = typeof c.picture === 'string' && /^https:\/\//i.test(c.picture) ? c.picture : undefined;

  return { valid: true, payload: { email, name, picture, sub } };
}
