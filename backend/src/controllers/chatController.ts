import { Request, Response } from 'express';
import Product from '../models/Product';
import Order from '../models/Order';

export const handleChatQuery = async (req: Request, res: Response): Promise<any> => {
    console.log('--- CHAT REQUEST RECEIVED ---');
    console.log('Body:', req.body);
    console.log('Headers:', req.headers);
    try {
        const { message } = req.body;
        if (!message) {
            return res.status(400).json({ reply: 'Please provide a message.' });
        }

        const query = message.toLowerCase();

        // 1. Low stock products
        if (query.includes('low stock') || query.includes('low in stock')) {
            const lowStockProducts = await Product.find({ ...(req as any).storeFilter, 
                $expr: { $lte: ['$stockQuantity', '$lowStockThreshold'] }
            }).limit(5);

            if (lowStockProducts.length === 0) {
                return res.json({ reply: 'All products are sufficiently stocked.' });
            }

            const productList = lowStockProducts.map(p => `- ${p.name} (Stock: ${p.stockQuantity})`).join('\n');
            return res.json({ reply: `Here are the low stock products:\n${productList}` });
        }

        // 2. Top selling products
        if (query.includes('top selling') || query.includes('best selling')) {
             const topSelling = await Order.aggregate([
                { $unwind: "$items" },
                { $group: { _id: "$items.product", totalSold: { $sum: "$items.quantity" } } },
                { $sort: { totalSold: -1 } },
                { $limit: 5 },
                { $lookup: { from: "products", localField: "_id", foreignField: "_id", as: "productDetails" } },
                { $unwind: "$productDetails" }
            ]);

            if (topSelling.length === 0) {
                return res.json({ reply: 'No sales data available to determine top products.' });
            }

            const productList = topSelling.map(p => `- ${p.productDetails.name} (Sold: ${p.totalSold})`).join('\n');
            return res.json({ reply: `Here are the top selling products:\n${productList}` });
        }

        // 3. Today's sales
        if (query.includes('today') && query.includes('sale')) {
            const startOfDay = new Date();
            startOfDay.setHours(0, 0, 0, 0);
            
            const endOfDay = new Date();
            endOfDay.setHours(23, 59, 59, 999);

            const todayOrders = await Order.find({ ...(req as any).storeFilter, 
                createdAt: { $gte: startOfDay, $lte: endOfDay }
            });

            const totalSales = todayOrders.reduce((sum, order) => sum + order.totalAmount, 0);

            return res.json({ reply: `Today's total sales amount to Rs. ${totalSales.toFixed(2)} from ${todayOrders.length} orders.` });
        }
        
        // Default response
        return res.json({ 
            reply: 'I am an inventory bot. I can help you with:\n- "What products are low in stock?"\n- "Show top selling products"\n- "What is today\'s total sales?"' 
        });

    } catch (error) {
        console.error('--- CHAT ERROR ---', error);
        res.status(500).json({ reply: 'An error occurred while processing your query.', error: error instanceof Error ? error.message : 'Unknown error' });
    }
};
