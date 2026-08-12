import { Request, Response, NextFunction } from 'express';
import Subscription from '../models/Subscription';

export const checkSubscription = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = (req as any).user.userId; // fixed: auth middleware sets userId, not _id
    let subscription = await Subscription.findOne({ user: userId });

    if (!subscription) {
      // Create a Free plan for new users if not found
      subscription = await Subscription.create({
        user: userId,
        plan: 'Free',
        status: 'active',
        startDate: new Date(),
        endDate: new Date(new Date().setFullYear(new Date().getFullYear() + 10))
      });
    }

    // Check if the subscription is expired
    if (subscription.plan !== 'Free' && subscription.endDate < new Date()) {
      // Downgrade to Free plan
      subscription.plan = 'Free';
      subscription.status = 'expired';
      await subscription.save();
    }

    // Attach subscription to the request
    (req as any).subscription = subscription;
    next();
  } catch (error) {
    console.error('Subscription check error:', error);
    res.status(500).json({ message: 'Server error while checking subscription' });
  }
};
