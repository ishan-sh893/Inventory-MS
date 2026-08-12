import { signAccessToken, verifyAccessToken, signRefreshToken, verifyRefreshToken } from '../utils/jwtTokens';

describe('JWT token utilities', () => {
  beforeAll(() => {
    process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-key-32chars-minimum';
    process.env.JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET;
  });

  it('JWT-01: signAccessToken returns a valid JWT with expected payload', () => {
    const token = signAccessToken('uid123', 'staff', 0);
    const decoded = verifyAccessToken(token);
    expect(decoded.userId).toBe('uid123');
    expect(decoded.role).toBe('staff');
    expect(decoded.typ).toBe('access');
    expect(typeof decoded.v).toBe('number');
  });

  it('JWT-05: signRefreshToken and verifyRefreshToken round-trip', () => {
    const rt = signRefreshToken('uid2', 'admin', 1);
    const decoded = verifyRefreshToken(rt);
    expect(decoded.userId).toBe('uid2');
    expect(decoded.typ).toBe('refresh');
    expect(decoded.v).toBe(1);
  });

  it('JWT-03: verifyAccessToken on a refresh token throws INVALID_TOKEN_TYPE', () => {
    const rt = signRefreshToken('uid3', 'staff', 0);
    expect(() => verifyAccessToken(rt as any)).toThrow(/INVALID_TOKEN_TYPE/);
  });
});
