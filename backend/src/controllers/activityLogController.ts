import { Response } from 'express';
import ActivityLog from '../models/ActivityLog';
import { AuthRequest } from '../middleware/auth';

export const getActivityLogs = async (req: AuthRequest, res: Response) => {
  try {
    const page = Math.max(1, parseInt(String(req.query.page), 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit), 10) || 25));
    const skip = (page - 1) * limit;

    const filter: Record<string, unknown> = {};
    if (req.query.resource) filter.resource = String(req.query.resource);
    if (req.query.actor && /^[0-9a-fA-F]{24}$/.test(String(req.query.actor))) {
      filter.actor = String(req.query.actor);
    }

    const [total, data] = await Promise.all([
      ActivityLog.countDocuments(filter),
      ActivityLog.find(filter)
        .populate('actor', 'name email role')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
    ]);

    res.json({
      data,
      page,
      limit,
      total,
    });
  } catch (err: unknown) {
    console.error('getActivityLogs error:', (err as Error).message);
    res.status(500).json({ message: 'Server Error' });
  }
};
