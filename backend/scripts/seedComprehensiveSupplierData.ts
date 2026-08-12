import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';

// Load env vars
dotenv.config({ path: path.resolve(__dirname, '../.env') });

// Import models
import Product from '../src/models/Product';
import Supplier from '../src/models/Supplier';
import Purchase from '../src/models/Purchase';
import PurchaseReturn from '../src/models/PurchaseReturn';
import User from '../src/models/User';

const RETURN_REASONS = ['Defective', 'Wrong Item', 'Overstock', 'Supplier Error', 'Other'];
const RETURN_STATUSES = ['Pending', 'Approved', 'Rejected'];

const seedComprehensiveSupplierData = async () => {
    try {
        console.log('Connecting to MongoDB...');
        await mongoose.connect(process.env.MONGO_URI as string);
        console.log('✅ Connected to MongoDB');

        const adminUser = await User.findOne({ role: 'admin' });
        if (!adminUser) {
            console.error('❌ Error: No admin user found. Cannot create purchases.');
            process.exit(1);
        }

        // Get all suppliers and products
        const suppliers = await Supplier.find();
        const products = await Product.find();

        if (suppliers.length === 0 || products.length === 0) {
            console.error('❌ Error: No suppliers or products found.');
            process.exit(1);
        }

        console.log(`Found ${suppliers.length} suppliers and ${products.length} products.\n`);

        // ─── Clean up existing data ───────────────────────────────────────
        console.log('🧹 Cleaning up existing data...');
        const deletedPurchases = await Purchase.deleteMany({});
        const deletedReturns = await PurchaseReturn.deleteMany({});
        console.log(`  Deleted ${deletedPurchases.deletedCount} purchase records`);
        console.log(`  Deleted ${deletedReturns.deletedCount} purchase return records\n`);

        // ─── Create comprehensive purchase records ───────────────────────

        console.log('📦 Creating purchase records...');
        let totalPurchases = 0;
        let totalReturnAmount = 0;
        const purchasesToCreate: any[] = [];
        const returnedPurchases: string[] = [];

        for (const supplier of suppliers) {
            // Create 8-15 purchases per supplier (more than before)
            const purchaseCount = Math.floor(Math.random() * 8) + 8;
            
            for (let i = 0; i < purchaseCount; i++) {
                const randomProduct = products[Math.floor(Math.random() * products.length)];
                const quantity = Math.floor(Math.random() * 200) + 20;
                const costPrice = Math.floor(Math.random() * 8000) + 1000;
                const totalCost = quantity * costPrice;
                
                // Create dates from last 120 days
                const daysAgo = Math.floor(Math.random() * 120);
                const purchaseDate = new Date();
                purchaseDate.setDate(purchaseDate.getDate() - daysAgo);

                const purchase = {
                    product: randomProduct._id,
                    supplier: supplier._id,
                    quantity,
                    costPrice,
                    totalCost,
                    invoiceNo: `INV-${Date.now()}-${Math.random().toString(36).substring(7).toUpperCase()}`,
                    createdBy: adminUser._id,
                    purchaseDate,
                    createdAt: purchaseDate,
                    updatedAt: purchaseDate
                };

                purchasesToCreate.push(purchase);
                totalPurchases++;
                
                // Mark some purchases for returns (30% chance)
                if (Math.random() < 0.3) {
                    returnedPurchases.push(JSON.stringify({
                        supplier: supplier._id.toString(),
                        product: randomProduct._id.toString(),
                        costPrice,
                        purchaseDate
                    }));
                }
            }
        }

        // Bulk insert all purchases
        const createdPurchases = await Purchase.insertMany(purchasesToCreate);
        console.log(`✅ Created ${createdPurchases.length} purchase records`);

        // ─── Create purchase returns ───────────────────────────────────

        console.log('\n🔄 Creating purchase return records...');
        const returnsToCreate: any[] = [];

        for (const returnedPurchaseStr of returnedPurchases) {
            const returnedPurchaseData = JSON.parse(returnedPurchaseStr);
            
            // Find a purchase matching this supplier/product combo
            const purchase = await Purchase.findOne({
                supplier: mongoose.Types.ObjectId.createFromHexString(returnedPurchaseData.supplier),
                product: mongoose.Types.ObjectId.createFromHexString(returnedPurchaseData.product)
            });

            if (!purchase) continue;

            // Return 10-40% of the purchased quantity
            const returnQty = Math.floor(purchase.quantity * (Math.random() * 0.3 + 0.1));
            const refundAmount = returnQty * purchase.costPrice;
            const reason = RETURN_REASONS[Math.floor(Math.random() * RETURN_REASONS.length)];
            const status = RETURN_STATUSES[Math.floor(Math.random() * RETURN_STATUSES.length)];
            
            // Return date is after purchase date (2-30 days after)
            const returnDate = new Date(purchase.purchaseDate);
            returnDate.setDate(returnDate.getDate() + Math.floor(Math.random() * 28) + 2);

            returnsToCreate.push({
                purchase: purchase._id,
                supplier: purchase.supplier,
                product: purchase.product,
                returnQty,
                costPrice: purchase.costPrice,
                refundAmount,
                reason,
                notes: `Return initiated for ${reason.toLowerCase()}`,
                returnDate,
                status,
                createdBy: adminUser._id,
                createdAt: returnDate,
                updatedAt: returnDate
            });

            totalReturnAmount += refundAmount;
        }

        // Bulk insert all returns
        const createdReturns = await PurchaseReturn.insertMany(returnsToCreate);
        console.log(`✅ Created ${createdReturns.length} purchase return records`);

        // ─── Generate Statistics ───────────────────────────────────────

        console.log('\n📊 Comprehensive Supplier Data Summary:\n');

        const supplierStats = await Purchase.aggregate([
            {
                $group: {
                    _id: '$supplier',
                    purchaseCount: { $sum: 1 },
                    totalSpent: { $sum: '$totalCost' },
                    avgOrderValue: { $avg: '$totalCost' }
                }
            },
            {
                $lookup: {
                    from: 'suppliers',
                    localField: '_id',
                    foreignField: '_id',
                    as: 'supplier'
                }
            },
            { $unwind: '$supplier' },
            { $sort: { totalSpent: -1 } }
        ]);

        console.log('📦 Purchase Statistics by Supplier:');
        console.log('─'.repeat(80));
        
        let grandTotalSpent = 0;
        for (const stat of supplierStats) {
            grandTotalSpent += stat.totalSpent;
            console.log(`  ${stat.supplier.name}`);
            console.log(`    ├─ Purchases: ${stat.purchaseCount}`);
            console.log(`    ├─ Total Spent: Rs. ${stat.totalSpent.toLocaleString()}`);
            console.log(`    └─ Avg Order Value: Rs. ${stat.avgOrderValue.toLocaleString(undefined, {maximumFractionDigits: 0})}`);
        }
        console.log('─'.repeat(80));

        const returnStats = await PurchaseReturn.aggregate([
            {
                $group: {
                    _id: '$supplier',
                    returnCount: { $sum: 1 },
                    totalRefunded: { $sum: '$refundAmount' },
                    approvedReturns: { $sum: { $cond: [{ $eq: ['$status', 'Approved'] }, 1, 0] } },
                    pendingReturns: { $sum: { $cond: [{ $eq: ['$status', 'Pending'] }, 1, 0] } }
                }
            },
            {
                $lookup: {
                    from: 'suppliers',
                    localField: '_id',
                    foreignField: '_id',
                    as: 'supplier'
                }
            },
            { $unwind: '$supplier' },
            { $sort: { totalRefunded: -1 } }
        ]);

        console.log('\n🔄 Purchase Return Statistics by Supplier:');
        console.log('─'.repeat(80));
        
        let grandTotalRefunded = 0;
        for (const stat of returnStats) {
            grandTotalRefunded += stat.totalRefunded;
            console.log(`  ${stat.supplier.name}`);
            console.log(`    ├─ Returns: ${stat.returnCount} (Approved: ${stat.approvedReturns}, Pending: ${stat.pendingReturns})`);
            console.log(`    └─ Total Refunded: Rs. ${stat.totalRefunded.toLocaleString()}`);
        }
        console.log('─'.repeat(80));

        const returnReasonStats = await PurchaseReturn.aggregate([
            {
                $group: {
                    _id: '$reason',
                    count: { $sum: 1 }
                }
            },
            { $sort: { count: -1 } }
        ]);

        console.log('\n📋 Return Reasons Breakdown:');
        console.log('─'.repeat(80));
        for (const stat of returnReasonStats) {
            const percentage = ((stat.count / createdReturns.length) * 100).toFixed(1);
            console.log(`  ${stat._id}: ${stat.count} returns (${percentage}%)`);
        }
        console.log('─'.repeat(80));

        console.log('\n✨ Overall Summary:');
        console.log(`  ✅ Total Purchase Records: ${totalPurchases}`);
        console.log(`  ✅ Total Return Records: ${createdReturns.length}`);
        console.log(`  ✅ Total Purchase Amount: Rs. ${grandTotalSpent.toLocaleString()}`);
        console.log(`  ✅ Total Refunded Amount: Rs. ${grandTotalRefunded.toLocaleString()}`);
        console.log(`  ✅ Return Rate: ${((createdReturns.length / totalPurchases) * 100).toFixed(2)}%\n`);

        console.log('✅ Task completed successfully!');
        process.exit(0);

    } catch (err) {
        console.error('❌ Error during seeding:', err);
        process.exit(1);
    }
};

seedComprehensiveSupplierData();
