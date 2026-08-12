import { Request, Response, NextFunction } from 'express';
import Product from '../models/Product';
import { ISubscription } from '../models/Subscription';

export const checkProductLimit = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const subscription = (req as any).subscription as ISubscription;
    
    // Pro and Business plans have unlimited products
    if (subscription && (subscription.plan === 'Pro' || subscription.plan === 'Business')) {
      return next();
    }

    // Free plan is limited to 50 products
    const productCount = await Product.countDocuments();
    if (productCount >= 50) {
      return res.status(403).json({ 
        message: 'Product limit reached for Free plan. Please upgrade to Pro or Business to add more products.',
        limit: 50,
        current: productCount
      });
    }

    next();
  } catch (error) {
    console.error('Check limit error:', error);
    res.status(500).json({ message: 'Server error while checking limits' });
  }
};
