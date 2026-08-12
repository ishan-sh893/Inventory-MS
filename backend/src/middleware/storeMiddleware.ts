import { Request, Response, NextFunction } from 'express';
import User from '../models/User';

// Extend Express Request
declare global {
  namespace Express {
    interface Request {
      user?: any;
      storeFilter?: any;
    }
  }
}

export const applyStoreFilter = async (req: Request, res: Response, next: NextFunction) => {
  if (!req.user) {
    return res.status(401).json({ message: 'Unauthorized' });
  }

  const tokenUser = req.user as any;
  const storeFilter: any = {};

  if (tokenUser.role === 'admin') {
    // Admin can query a specific store, or see all if none is provided
    if (req.query.storeId) {
      storeFilter.storeId = req.query.storeId;
    }
  } else {
    // Fetch user from DB to get storeIds
    const dbUser = await User.findById(tokenUser.userId);
    if (!dbUser || !dbUser.storeIds || dbUser.storeIds.length === 0) {
      return res.status(403).json({ message: 'You are not assigned to any store' });
    }
    
    // Non-admin users are restricted to their assigned stores
    storeFilter.storeId = { $in: dbUser.storeIds };
      
    // If they requested a specific store, make sure they have access to it
    if (req.query.storeId) {
      if (dbUser.storeIds.some(id => id.toString() === req.query.storeId)) {
        storeFilter.storeId = req.query.storeId;
      } else {
        return res.status(403).json({ message: 'Access denied for this store' });
      }
    }
  }

  req.storeFilter = storeFilter;
  next();
};
