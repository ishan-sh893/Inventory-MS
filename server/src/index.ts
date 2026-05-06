import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';
import { connectDB } from './db';

// Routes imports will go here
import authRoutes from './routes/auth';
import productRoutes from './routes/products';
import categoryRoutes from './routes/categories';
import orderRoutes from './routes/orders';
import supplierRoutes from './routes/suppliers';
import userRoutes from './routes/users';
import purchaseRoutes from './routes/purchases';
import saleRoutes from './routes/sales';
import dashboardRoutes from './routes/dashboard';
import saleReturnRoutes from './routes/saleReturns';
import purchaseReturnRoutes from './routes/purchaseReturns';
import chatbotRoutes from './routes/chatbot';
import passwordResetRoutes from './routes/passwordReset';
import billingRoutes from './routes/billing';
import ActivityLog from './models/ActivityLog';
import StockLedger from './models/StockLedger';
import { authenticate, requireRole } from './middleware/auth';

import { errorHandler } from './middleware/errorHandler';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '..', '.env'), override: true });
console.log('--- ENV CHECK AT STARTUP ---');
console.log('GROQ_MODEL:', process.env.GROQ_MODEL);
console.log('GROQ_API_KEY configured:', !!process.env.GROQ_API_KEY);

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
const clientOrigin = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
app.use(cors({ origin: clientOrigin, credentials: true }));
app.use(express.json());
app.use(cookieParser());

// Connect to MongoDB
connectDB();
app.get('/api/activity-logs', authenticate, requireRole('admin'), async (req, res) => {
    try {
        const page = Math.max(1, parseInt(String(req.query.page), 10) || 1);
        const limit = Math.max(1, parseInt(String(req.query.limit), 10) || 25);
        const skip = (page - 1) * limit;
        const filter: any = {};
        if (req.query.resource) filter.resource = req.query.resource;
        
        const [total, data] = await Promise.all([
            ActivityLog.countDocuments(filter),
            ActivityLog.find(filter).populate('actor', 'name email role').sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
        ]);
        res.json({ data, page, limit, total });
    } catch (err: any) {
        res.status(500).json({ message: 'Server Error' });
    }
});

app.get('/api/stock-ledger', authenticate, requireRole('admin'), async (req, res) => {
    try {
        const page = Math.max(1, parseInt(String(req.query.page), 10) || 1);
        const limit = Math.max(1, parseInt(String(req.query.limit), 10) || 50);
        const skip = (page - 1) * limit;
        const filter: any = {};
        if (req.query.source) filter.source = req.query.source;
        const [total, data] = await Promise.all([
            StockLedger.countDocuments(filter),
            StockLedger.find(filter).populate('product', 'name sku').populate('warehouse', 'name code').sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
        ]);
        res.json({ data, page, limit, total });
    } catch (err: any) {
        res.status(500).json({ message: 'Server Error' });
    }
});

app.use('/api/auth', authRoutes);
app.use('/api/password-reset', passwordResetRoutes);
app.use('/api/products', productRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/suppliers', supplierRoutes);
app.use('/api/users', userRoutes);
app.use('/api/purchases', purchaseRoutes);
app.use('/api/sales', saleRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/sales-returns', saleReturnRoutes);
app.use('/api/purchase-returns', purchaseReturnRoutes);
app.use('/api/chatbot', chatbotRoutes);
app.use('/api/billing', billingRoutes);



app.get('/api/health', (req, res) => {
    res.json({ 
        status: 'ok', 
        message: 'Server is healthy',
        groq_configured: !!process.env.GROQ_API_KEY,
        model: process.env.GROQ_MODEL
    });
});

// Global Error Handler
app.use(errorHandler);

// Fallback 404 handler
app.use((req, res) => {
    console.error(`[404 NOT FOUND] ${req.method} ${req.url}`);
    res.status(404).json({ message: `Route ${req.method} ${req.url} not found` });
});

app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});
