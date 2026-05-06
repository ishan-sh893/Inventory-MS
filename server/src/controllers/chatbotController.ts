import { Request, Response } from 'express';
import Faq from '../models/Faq';
import Product from '../models/Product';
import Order from '../models/Order';
import Purchase from '../models/Purchase';
import PurchaseReturn from '../models/PurchaseReturn';
import SaleReturn from '../models/SaleReturn';
import { gatherBusinessSnapshot } from '../services/businessDataService';
import { buildBusinessAnalysisPrompt } from '../services/aiPromptBuilder';

export const getFaqs = async (req: Request, res: Response): Promise<any> => {
    try {
        const faqs = await Faq.find({});
        return res.json(faqs);
    } catch (error) {
        console.error('Error fetching FAQs:', error);
        return res.status(500).json({ message: 'Server error' });
    }
};

export const askChatbot = async (req: Request, res: Response): Promise<any> => {
    console.log('--- CHATBOT REQUEST RECEIVED ---');
    console.log('Body:', req.body);
    try {
        const { message, mode } = req.body;
        if (!message) {
            return res.status(400).json({ reply: 'Please provide a message.' });
        }

        const query = message.toLowerCase();

        console.log("Incoming message:", message);
        console.log("Mode:", mode);

        // 0. AI Analysis & Fallback (FORCE AI MODE ROUTING BEFORE ANY NORMAL LOGIC)
        const BUSINESS_INTENTS = [
            'increase sales', 'boost sales', 'improve sales', 'sales strategy',
            'sales declining', 'sales decrease', 'revenue', 'sales analysis',
            'sales trend', 'sales performance', 'how to sell more',
            'reduce stock', 'inventory optimization', 'overstocked',
            'dead stock', 'stock management', 'inventory turnover',
            'increase profit', 'profit margin', 'reduce cost',
            'most profitable', 'losing money', 'pricing strategy',
            'business advice', 'business suggestion', 'business insight',
            'what should i do', 'recommendations', 'how to improve',
            'analyze', 'analysis', 'forecast', 'predict',
            'reduce returns', 'too many returns', 'return rate'
        ];
        
        const isBusinessQuery = BUSINESS_INTENTS.some(intent => query.includes(intent));

        // If caller requested AI mode or it's a business query, use the enriched context
        if (mode === 'ai' || isBusinessQuery) {
            console.log('--- AI BUSINESS ANALYSIS REQUESTED ---');
            if (!process.env.GROQ_API_KEY) {
                console.error('Groq not configured. GROQ_API_KEY is missing');
                return res.status(503).json({ reply: 'AI mode is not configured on the server. Missing GROQ_API_KEY.' });
            }

            try {
                console.log('Gathering business snapshot for AI context...');
                const snapshot = await gatherBusinessSnapshot();
                console.log('Business Data Snapshot generated.');
                const { systemPrompt, userPrompt } = buildBusinessAnalysisPrompt(message, snapshot);
                
                const { queryGroqWithSystem } = await import('../services/groqService');
                const groqReply = await queryGroqWithSystem(systemPrompt, userPrompt);
                console.log('Groq enriched response received, length:', groqReply.length);
                return res.json({ reply: groqReply, type: 'ai-analysis' });
            } catch (err) {
                console.error('Groq AI error (business logic):', err instanceof Error ? err.message : err);
                return res.status(500).json({ reply: 'AI service error. Please try again later.', error: err instanceof Error ? err.message : 'Unknown error' });
            }
        }

        // 1. Dynamic specific queries (Prioritize dynamic queries for realtime data)
        if (query.includes('help') || query.includes('what can i ask') || query.includes('questions')) {
            return res.json({ 
                reply: `You can ask me questions about your inventory data or system usage! Try these:\n\n**Data Queries:**\n- "What are my total sales today?"\n- "Show top selling products"\n- "What products are low in stock?"\n- "What are my purchase returns?"\n\n**System Help:**\n- "How do I add a new product?"\n- "How do I clear notifications?"\n- "Why am I not receiving email alerts?"` 
            });
        }

        if (query.includes('low stock') || query.includes('low in stock')) {
            const lowStockProducts = await Product.find({
                $expr: { $lte: ['$stockQuantity', '$lowStockThreshold'] }
            }).limit(5);

            if (lowStockProducts.length === 0) {
                return res.json({ reply: 'All products are sufficiently stocked.' });
            }

            const productList = lowStockProducts.map(p => `- ${p.name} (Stock: ${p.stockQuantity})`).join('\n');
            return res.json({ reply: `Here are the low stock products:\n${productList}` });
        }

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

        // Helper for date ranges
        const startOfDay = new Date();
        startOfDay.setHours(0, 0, 0, 0);
        const endOfDay = new Date();
        endOfDay.setHours(23, 59, 59, 999);

        if (query.includes('sale return') || query.includes('sales return')) {
            const todayReturns = await SaleReturn.find({ createdAt: { $gte: startOfDay, $lte: endOfDay } });
            const todayTotal = todayReturns.reduce((sum, r) => sum + r.refundAmount, 0);
            let reply = `Today's sales returns amount to Rs. ${todayTotal.toFixed(2)} from ${todayReturns.length} returns.`;
            
            if (query.includes('total') || query.includes('all')) {
                const allReturns = await SaleReturn.find({});
                const total = allReturns.reduce((sum, r) => sum + r.refundAmount, 0);
                reply += `\nAll-time sales returns: Rs. ${total.toFixed(2)} from ${allReturns.length} returns.`;
            }
            return res.json({ reply });
        }

        if (query.includes('purchase return')) {
            const todayReturns = await PurchaseReturn.find({ createdAt: { $gte: startOfDay, $lte: endOfDay } });
            const todayTotal = todayReturns.reduce((sum, r) => sum + r.refundAmount, 0);
            let reply = `Today's purchase returns amount to Rs. ${todayTotal.toFixed(2)} from ${todayReturns.length} returns.`;
            
            if (query.includes('total') || query.includes('all')) {
                const allReturns = await PurchaseReturn.find({});
                const total = allReturns.reduce((sum, r) => sum + r.refundAmount, 0);
                reply += `\nAll-time purchase returns: Rs. ${total.toFixed(2)} from ${allReturns.length} returns.`;
            }
            return res.json({ reply });
        }

        if (query.includes('sale')) {
            const todayOrders = await Order.find({ createdAt: { $gte: startOfDay, $lte: endOfDay } });
            const todaySales = todayOrders.reduce((sum, order) => sum + order.totalAmount, 0);
            let reply = `Today's sales amount to Rs. ${todaySales.toFixed(2)} from ${todayOrders.length} orders.`;

            if (query.includes('total') || query.includes('all')) {
                const allOrders = await Order.find({});
                const totalSales = allOrders.reduce((sum, order) => sum + order.totalAmount, 0);
                reply += `\nAll-time total sales: Rs. ${totalSales.toFixed(2)} from ${allOrders.length} orders.`;
            }
            return res.json({ reply });
        }

        if (query.includes('purchase')) {
            const todayPurchases = await Purchase.find({ createdAt: { $gte: startOfDay, $lte: endOfDay } });
            const todayTotal = todayPurchases.reduce((sum, p) => sum + p.totalCost, 0);
            let reply = `Today's purchases amount to Rs. ${todayTotal.toFixed(2)} from ${todayPurchases.length} purchases.`;

            if (query.includes('total') || query.includes('all')) {
                const allPurchases = await Purchase.find({});
                const total = allPurchases.reduce((sum, p) => sum + p.totalCost, 0);
                reply += `\nAll-time total purchases: Rs. ${total.toFixed(2)} from ${allPurchases.length} purchases.`;
            }
            return res.json({ reply });
        }

        if (query.includes('order')) {
            const todayOrders = await Order.find({ createdAt: { $gte: startOfDay, $lte: endOfDay } });
            let reply = `You have ${todayOrders.length} orders today.`;

            if (query.includes('total') || query.includes('all')) {
                const allOrders = await Order.find({});
                reply += `\nYou have a total of ${allOrders.length} all-time orders.`;
            }
            return res.json({ reply });
        }

        // 2. FAQ matches using simple Jaccard Similarity for better accuracy
        const faqs = await Faq.find({});
        const queryTokens = new Set<string>(query.replace(/[^\w\s]/g, '').split(/\s+/).filter((w: string) => w.length > 2));
        
        let bestMatch = null;
        let bestScore = 0;

        for (const faq of faqs) {
            const faqTokens = new Set<string>(faq.question.toLowerCase().replace(/[^\w\s]/g, '').split(/\s+/).filter((w: string) => w.length > 2));
            
            // Calculate overlap (Intersection / Query Length) to penalize generic words
            let overlap = 0;
            for (const token of queryTokens) {
                if (faqTokens.has(token)) overlap++;
            }
            
            // Score = Overlap / Total unique words in both (Jaccard Index)
            const unionSize = new Set([...queryTokens, ...faqTokens]).size;
            const score = unionSize === 0 ? 0 : overlap / unionSize;

            if (score > bestScore) {
                bestScore = score;
                bestMatch = faq;
            }
        }

        // Require a minimum overlap score of 0.25 (e.g., 1 word match out of 4 total words)
        if (bestMatch && bestScore >= 0.25) {
            return res.json({ reply: bestMatch.answer, intent: bestMatch.intent, category: bestMatch.category });
        }



        // 4. Ultimate Fallback: if configured, forward to Groq AI for a regular reply
        if (process.env.GROQ_API_KEY) {
            try {
                console.log('--- FAQ NO MATCH, TRYING GROQ FALLBACK ---');
                // lazy import to avoid loading network code when not configured
                const { queryGroq } = await import('../services/groqService');
                const groqReply = await queryGroq(message);
                if (groqReply) {
                    console.log('Groq fallback response received, length:', groqReply.length);
                    return res.json({ reply: groqReply, source: 'groq' });
                }
            } catch (err) {
                console.error('Groq AI error (fallback):', err instanceof Error ? err.message : err);
                // continue to fallback reply below
            }
        }

        console.log('--- NO MATCH, RETURNING DEFAULT RESPONSE ---');

        return res.json({
            reply: 'I am your inventory bot. I didn\'t quite catch that. You can ask me questions about products, stock levels, orders, or try one of the suggested questions.'
        });

    } catch (error) {
        console.error('--- CHATBOT ERROR ---', error);
        res.status(500).json({ reply: 'An error occurred while processing your query.', error: error instanceof Error ? error.message : 'Unknown error' });
    }
};
