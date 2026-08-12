import { Request, Response } from 'express';
import mongoose from 'mongoose';
import { AuthRequest } from '../middleware/auth';
import Product from '../models/Product';
import Sale from '../models/Sale';
import Purchase from '../models/Purchase';
import Order from '../models/Order';
import SaleReturn from '../models/SaleReturn';
import PurchaseReturn from '../models/PurchaseReturn';

export const getDashboardStats = async (req: AuthRequest, res: Response) => {
    try {
        const userId = req.user?.userId ? new mongoose.Types.ObjectId(req.user.userId) : null;

        const productFilter: any = userId ? { createdBy: userId } : {};
        const saleFilter: any = userId ? { createdBy: userId } : {};
        const purchaseFilter: any = userId ? { createdBy: userId } : {};
        const orderFilter: any = userId ? { $or: [{ user: userId }, { createdBy: userId }] } : {};
        const saleReturnFilter: any = userId ? { createdBy: userId } : {};
        const purchaseReturnFilter: any = userId ? { createdBy: userId } : {};

        const totalProducts = await Product.countDocuments(productFilter);

        // Totals using aggregation (more efficient than fetching all docs)
        const totalSalesCount = await Sale.countDocuments(saleFilter);
        const totalPurchasesCount = await Purchase.countDocuments(purchaseFilter);
        const activeOrdersCount = await Order.countDocuments({ ...(req as any).storeFilter,  ...orderFilter, status: { $in: ['pending', 'processing'] } });
        const totalReturnsCount = (await SaleReturn.countDocuments({ ...(req as any).storeFilter,  ...saleReturnFilter, status: 'Approved' })) + (await PurchaseReturn.countDocuments({ ...(req as any).storeFilter,  ...purchaseReturnFilter, status: 'Approved' }));
        
        const salesAgg = await Sale.aggregate([{ $match: saleFilter }, { $group: { _id: null, total: { $sum: '$totalPrice' } } }]);
        const purchasesAgg = await Purchase.aggregate([{ $match: purchaseFilter }, { $group: { _id: null, total: { $sum: '$totalCost' } } }]);
        const saleReturnsAgg = await SaleReturn.aggregate([ { $match: { ...(req as any).storeFilter,  ...saleReturnFilter, status: 'Approved' } }, { $group: { _id: null, total: { $sum: '$refundAmount' } } }]);
        const purchaseReturnsAgg = await PurchaseReturn.aggregate([ { $match: { ...(req as any).storeFilter,  ...purchaseReturnFilter, status: 'Approved' } }, { $group: { _id: null, total: { $sum: '$refundAmount' } } }]);
        
        const totalSalesRevenue = (salesAgg[0]?.total || 0) - (saleReturnsAgg[0]?.total || 0);
        const totalPurchasesCost = (purchasesAgg[0]?.total || 0) - (purchaseReturnsAgg[0]?.total || 0);
        
        // Low stock products
        const lowStockProducts = await Product.find({ ...(req as any).storeFilter,  
            ...productFilter,
            $expr: { $lt: ["$stockQuantity", "$lowStockThreshold"] } 
        }).populate('supplier', 'name').lean();
        
        // Recent tables
        const recentSales = await Sale.find(saleFilter).sort({ createdAt: -1 }).limit(5).populate('product', 'name').lean();
        const recentOrders = await Order.find(orderFilter).sort({ createdAt: -1 }).limit(5).lean();

        // Revenue and Purchases Chart: Last 7 Days
        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
        
        const revenueMatch: any = { createdAt: { $gte: sevenDaysAgo }, ...saleFilter };
        const revenueChart = await Sale.aggregate([
            { $match: revenueMatch },
            {
                $group: {
                    _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
                    revenue: { $sum: "$totalPrice" }
                }
            }
        ]);

        const returnsMatch: any = { status: 'Approved', returnDate: { $gte: sevenDaysAgo }, ...saleReturnFilter };
        const returnsChart = await SaleReturn.aggregate([
            { $match: returnsMatch },
            {
                $group: {
                    _id: { $dateToString: { format: "%Y-%m-%d", date: "$returnDate" } },
                    refund: { $sum: "$refundAmount" }
                }
            }
        ]);

        const purchaseMatch: any = { createdAt: { $gte: sevenDaysAgo }, ...purchaseFilter };
        const purchasesChart = await Purchase.aggregate([
            { $match: purchaseMatch },
            {
                $group: {
                    _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
                    purchases: { $sum: "$totalCost" }
                }
            }
        ]);
        
        const purchaseReturnsMatch: any = { status: 'Approved', returnDate: { $gte: sevenDaysAgo }, ...purchaseReturnFilter };
        const purchaseReturnsChart = await PurchaseReturn.aggregate([
            { $match: purchaseReturnsMatch },
            {
                $group: {
                    _id: { $dateToString: { format: "%Y-%m-%d", date: "$returnDate" } },
                    refund: { $sum: "$refundAmount" }
                }
            }
        ]);

        // Merge daily sales and daily returns for the last 7 days
        const last7Days = Array.from({length: 7}, (_, i) => {
            const d = new Date();
            d.setDate(d.getDate() - (6 - i));
            return d.toISOString().split('T')[0];
        });

        const mergedChartData = last7Days.map(date => {
            const rev = revenueChart.find(r => r._id === date);
            const ret = returnsChart.find(r => r._id === date);
            const pur = purchasesChart.find(r => r._id === date);
            const purRet = purchaseReturnsChart.find(r => r._id === date);
            return {
                _id: date,
                revenue: (rev?.revenue || 0) - (ret?.refund || 0),
                purchases: (pur?.purchases || 0) - (purRet?.refund || 0)
            };
        });

        res.json({
            totalProducts,
            totalSalesCount,
            totalPurchasesCount,
            totalSalesRevenue,
            totalPurchasesCost,
            activeOrdersCount,
            totalReturnsCount,
            lowStockProducts,
            recentSales,
            recentOrders,
            revenueChart: mergedChartData
        });
    } catch (err: any) {
        console.error('getDashboardStats error:', err.message);
        res.status(500).json({ message: 'Server Error' });
    }
};


/**
 * GET /api/dashboard/notifications/summary
 * Returns a lightweight notification summary for the top-nav bell icon.
 */
export const getNotificationSummary = async (req: AuthRequest, res: Response) => {
    try {
        const userId = req.user?.userId ? new mongoose.Types.ObjectId(req.user.userId) : null;
        const productFilter: any = userId ? { createdBy: userId } : {};
        const orderFilter: any = userId ? { $or: [{ user: userId }, { createdBy: userId }] } : {};

        // Low-stock products (stock < threshold)
        const lowStockProducts = await Product.find({ ...(req as any).storeFilter, 
            ...productFilter,
            $expr: { $lt: ['$stockQuantity', '$lowStockThreshold'] }
        }).select('name sku stockQuantity lowStockThreshold').lean();

        // Pending orders
        const pendingOrders = await Order.find({ ...(req as any).storeFilter, 
            ...orderFilter,
            status: 'pending'
        }).populate('user', 'name').populate('items.product', 'name').select('_id orderNumber totalAmount status createdAt user items').sort({ createdAt: -1 }).lean();

        // Out-of-stock products (stockQuantity <= 0)
        const outOfStockCount = lowStockProducts.filter(p => (p.stockQuantity || 0) <= 0).length;
        const lowOnlyCount = lowStockProducts.length - outOfStockCount;

        // Build notification items
        const notifications: { id: string; type: string; title: string; description: string; severity: 'critical' | 'warning' | 'info'; timestamp: string }[] = [];

        if (outOfStockCount > 0) {
            notifications.push({
                id: 'out-of-stock',
                type: 'stock',
                title: `${outOfStockCount} product${outOfStockCount === 1 ? ' is' : 's are'} out of stock`,
                description: lowStockProducts.filter(p => (p.stockQuantity || 0) <= 0).slice(0, 3).map(p => p.name).join(', ') + (outOfStockCount > 3 ? ` and ${outOfStockCount - 3} more` : ''),
                severity: 'critical',
                timestamp: new Date().toISOString()
            });
        }

        if (lowOnlyCount > 0) {
            notifications.push({
                id: 'low-stock',
                type: 'stock',
                title: `${lowOnlyCount} product${lowOnlyCount === 1 ? ' is' : 's are'} low in stock`,
                description: lowStockProducts.filter(p => (p.stockQuantity || 0) > 0).slice(0, 3).map(p => `${p.name} (${p.stockQuantity} left)`).join(', ') + (lowOnlyCount > 3 ? ` and ${lowOnlyCount - 3} more` : ''),
                severity: 'warning',
                timestamp: new Date().toISOString()
            });
        }

        if (pendingOrders.length > 0) {
            notifications.push({
                id: 'pending-orders',
                type: 'orders',
                title: `${pendingOrders.length} order${pendingOrders.length === 1 ? ' is' : 's are'} pending approval`,
                description: `Oldest pending since ${new Date(pendingOrders[pendingOrders.length - 1].createdAt).toLocaleDateString()}`,
                severity: 'info',
                timestamp: new Date().toISOString()
            });
        }

        res.json({
            lowStockCount: lowStockProducts.length,
            pendingOrdersCount: pendingOrders.length,
            outOfStockCount,
            totalCount: lowStockProducts.length + pendingOrders.length,
            notifications,
            lowStockItems: lowStockProducts.map(p => ({ 
                id: p._id,
                name: p.name, 
                stock: p.stockQuantity,
                threshold: p.lowStockThreshold 
            })),
            pendingOrderItems: pendingOrders.map((o: any) => {
                const productSummary = o.items && o.items.length > 0
                    ? o.items.map((i: any) => i.product?.name || 'Unknown Item').join(', ')
                    : 'No items';
                
                return {
                    id: o._id,
                    orderId: o.orderNumber || o._id,
                    customerName: o.user?.name || 'Unknown Customer',
                    date: o.createdAt,
                    productSummary,
                    totalAmount: o.totalAmount || 0,
                    itemsCount: o.items ? o.items.reduce((sum: number, item: any) => sum + (item.quantity || 1), 0) : 0
                };
            })
        });
    } catch (err: any) {
        console.error('getNotificationSummary error:', err.message);
        res.status(500).json({ message: 'Server Error' });
    }
};
