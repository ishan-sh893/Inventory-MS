import { Request, Response, NextFunction } from 'express';
import Subscription from '../models/Subscription';

export const checkSubscription = () => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user._id;
      let subscription = await Subscription.findOne({ user: userId });

      if (!subscription) {
        // Automatically give them a free plan if they don't have a record
        subscription = await Subscription.create({
          user: userId,
          plan: 'Free',
          status: 'active',
          startDate: new Date(),
          endDate: new Date(new Date().setFullYear(new Date().getFullYear() + 10))
        });
      }

      // Check if plan has expired
      const now = new Date();
      if (subscription.plan !== 'Free' && subscription.endDate < now) {
        // Downgrade to Free
        subscription.plan = 'Free';
        subscription.status = 'expired';
        subscription.endDate = new Date(now.getFullYear() + 10, now.getMonth(), now.getDate());
        await subscription.save();
      }

      (req as any).subscription = subscription;
      next();
    } catch (error) {
      console.error('Check subscription error:', error);
      res.status(500).json({ message: 'Error checking subscription' });
    }
  };
};

export const requireProOrBusiness = () => {
  return (req: Request, res: Response, next: NextFunction) => {
    const sub = (req as any).subscription;
    if (!sub || sub.plan === 'Free') {
      return res.status(403).json({ message: 'This feature requires a Pro or Business subscription.' });
    }
    next();
  };
};
