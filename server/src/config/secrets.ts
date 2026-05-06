/**
 * Central JWT secret access. In production, missing JWT_SECRET is fatal at startup (see index.ts).
 */
export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (process.env.NODE_ENV === 'production') {
    if (!secret || secret.length < 32) {
      throw new Error('JWT_SECRET must be set to a strong value (min 32 chars) in production');
    }
    return secret;
  }
  return secret || 'dev-only-insecure-secret-do-not-use-in-prod';
}
