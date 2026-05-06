import express from 'express';
import { authenticate, requireRole } from '../middleware/auth';
import ActivityLog from '../models/ActivityLog';

const router = express.Router();

// GET /api/activity-logs
router.get('/', authenticate, requireRole('admin'), async (req: any, res: any) => {
  try {
    const page = Math.max(1, parseInt(String(req.query.page), 10) || 1);
    const limit = Math.max(1, parseInt(String(req.query.limit), 10) || 25);
    const skip = (page - 1) * limit;

    const [total, data] = await Promise.all([
      ActivityLog.countDocuments({}),
      ActivityLog.find({})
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
  } catch (err: any) {
    console.error('getActivityLogs error:', err.message);
    res.status(500).json({ message: 'Server Error' });
  }
});

export default router;
