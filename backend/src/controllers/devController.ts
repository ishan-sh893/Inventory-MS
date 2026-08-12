import { Request, Response } from 'express';
import { signAccessToken } from '../utils/jwtTokens';

export const getDevToken = async (req: Request, res: Response) => {
  try {
    const userId = String(req.query.userId || '69da56516a6a4cfdc6f3ea4b');
    const role = String(req.query.role || 'admin');
    const token = signAccessToken(userId, role, 1);
    return res.json({ token, userId, role });
  } catch (err: any) {
    console.error('getDevToken error:', err?.message || err);
    return res.status(500).json({ message: 'Failed to create token' });
  }
};
