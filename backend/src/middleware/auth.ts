import { Request, Response, NextFunction } from 'express';
import { verifyAccessToken } from '../utils/jwtTokens';
import User from '../models/User';

export interface AuthRequest extends Request {
  user?: {
    userId: string;
    role: string;
  };
}

export const authenticate = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const token = req.header('Authorization')?.split(' ')[1];

  if (!token) {
    return res.status(401).json({ message: 'No token, authorization denied' });
  }

  try {
    const decoded = verifyAccessToken(token);

    const user = await User.findById(decoded.userId).select('tokenVersion role').lean();
    if (!user) return res.status(401).json({ message: 'User not found' });

    const tokenVersion = (user as any).tokenVersion ?? 0;
    if (decoded.v !== tokenVersion) {
      return res.status(401).json({ message: 'Token has been invalidated. Please log in again.' });
    }

    req.user = { userId: decoded.userId, role: decoded.role };
    next();
  } catch (err) {
    res.status(401).json({ message: 'Token is not valid' });
  }
};

export const requireAuth = authenticate;

export const requireRole = (roles: string | string[]) => {
  const allowed = Array.isArray(roles) ? roles : [roles];
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Unauthorized: authentication required' });
    }
    if (!allowed.includes(req.user.role)) {
      return res.status(403).json({ message: 'Access denied: insufficient permissions' });
    }
    next();
  };
};
