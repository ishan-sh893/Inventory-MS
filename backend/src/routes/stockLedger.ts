import express from 'express';
import { authenticate, requireRole } from '../middleware/auth';
import { getStockLedger, getStockLedgerSummary, exportStockLedgerCsv } from '../controllers/stockLedgerController';

const router = express.Router();

// GET /api/stock-ledger  — paginated list with advanced filters
router.get('/', authenticate, requireRole('admin'), getStockLedger);

// GET /api/stock-ledger/summary  — summary stats cards
router.get('/summary', authenticate, requireRole('admin'), getStockLedgerSummary);

// GET /api/stock-ledger/export/csv  — CSV download
router.get('/export/csv', authenticate, requireRole('admin'), exportStockLedgerCsv);

export default router;
