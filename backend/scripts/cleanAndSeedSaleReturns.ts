import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';

// Load env vars
dotenv.config({ path: path.resolve(__dirname, '../.env') });

// Import models
import Product from '../src/models/Product';
import Sale from '../src/models/Sale';
import SaleReturn from '../src/models/SaleReturn';
import User from '../src/models/User';
import StockLedger from '../src/models/StockLedger';
import Warehouse from '../src/models/Warehouse';

const RETURN_REASONS = ['Defective', 'Wrong Item', 'Customer Request', 'Other'];

const cleanAndSeedSaleReturns = async () => {
    try {
        console.log('Connecting to MongoDB...');
        await mongoose.connect(process.env.MONGO_URI as string);
        console.log('✅ Connected to MongoDB');

        const adminUser = await User.findOne({ role: 'admin' });
        if (!adminUser) {
            console.error('❌ Error: No admin user found.');
            process.exit(1);
        }

        const warehouse = await Warehouse.findOne();
        if (!warehouse) {
            console.error('❌ Error: No warehouse found.');
            process.exit(1);
        }

        // ─── Step 1: Find and Remove Invalid Sales Returns ───────────────

        console.log('\n🧹 Cleaning up invalid sales returns...');

        // Find all sales returns with invalid product references
        const invalidReturnsToDelete = await SaleReturn.aggregate([
            {
                $lookup: {
                    from: 'products',
                    localField: 'product',
                    foreignField: '_id',
                    as: 'prod'
                }
            },
            {
                $match: {
                    $or: [
                        { prod: { $eq: [] } },  // No matching product
                        { 'prod.name': { $exists: false } },  // Product has no name
                        { 'prod.name': '' }  // Product name is empty
                    ]
                }
            },
            { $project: { _id: 1 } }
        ]);

        if (invalidReturnsToDelete.length > 0) {
            const invalidIds = invalidReturnsToDelete.map(r => r._id);
            const deleteResult = await SaleReturn.deleteMany({
                _id: { $in: invalidIds }
            });
            console.log(`✅ Deleted ${deleteResult.deletedCount} invalid sale returns with empty/missing product names`);
        } else {
            console.log('✅ No invalid sales returns found');
        }

        // ─── Step 2: Get Valid Sales Data ─────────────────────────────

        console.log('\n📊 Fetching valid sales data...');
        
        const sales = await Sale.aggregate([
            {
                $lookup: {
                    from: 'products',
                    localField: 'product',
                    foreignField: '_id',
                    as: 'productData'
                }
            },
            { $unwind: '$productData' },
            { $match: { 'productData.name': { $exists: true, $ne: '' } } },
            { $limit: 200 },
            { $sort: { createdAt: -1 } },
            {
                $project: {
                    _id: 1,
                    product: 1,
                    quantity: 1,
                    unitPrice: 1,
                    saleDate: 1,
                    'productData._id': 1,
                    'productData.name': 1,
                    'productData.price': 1
                }
            }
        ]) as any[];

        if (sales.length === 0) {
            console.error('❌ Error: No valid sales found to create returns from.');
            process.exit(1);
        }

        console.log(`Found ${sales.length} valid sales to create returns from`);

        // ─── Step 3: Create New Valid Sales Returns ───────────────────

        console.log('\n✨ Creating new valid sales returns...');

        const returnsToCreate: any[] = [];
        const existingReturnSaleIds = await SaleReturn.find().select('sale').then(ret => 
            ret.map(r => r.sale.toString())
        );

        for (const sale of sales) {
            // Skip if already has returns
            if (existingReturnSaleIds.includes(sale._id.toString())) {
                continue;
            }

            // Skip if product data is invalid
            if (!sale.productData || !sale.productData.name) {
                continue;
            }

            // 40% chance to create a return for this sale
            if (Math.random() > 0.4) {
                continue;
            }

            // Return 10-50% of the sale quantity
            const returnQty = Math.max(1, Math.floor(sale.quantity * (Math.random() * 0.4 + 0.1)));
            const reason = RETURN_REASONS[Math.floor(Math.random() * RETURN_REASONS.length)];
            const status = ['Pending', 'Approved', 'Rejected'][Math.floor(Math.random() * 3)] as 'Pending' | 'Approved' | 'Rejected';

            // Return date is 2-20 days after sale
            const returnDate = new Date(sale.saleDate);
            returnDate.setDate(returnDate.getDate() + Math.floor(Math.random() * 18) + 2);

            returnsToCreate.push({
                sale: sale._id,
                product: sale.product,
                returnQty,
                unitPrice: sale.unitPrice,
                refundAmount: returnQty * sale.unitPrice,
                reason,
                notes: `${reason} - returned on ${returnDate.toLocaleDateString()}`,
                returnDate,
                status,
                createdBy: adminUser._id,
                createdAt: returnDate,
                updatedAt: returnDate
            });
        }

        if (returnsToCreate.length === 0) {
            console.log('⚠️  No new returns to create');
        } else {
            const createdReturns = await SaleReturn.insertMany(returnsToCreate);
            console.log(`✅ Created ${createdReturns.length} new valid sales returns`);
        }

        // ─── Step 4: Generate Statistics ─────────────────────────────

        console.log('\n📋 Final Statistics:\n');

        const returnStats = await SaleReturn.aggregate([
            {
                $lookup: {
                    from: 'products',
                    localField: 'product',
                    foreignField: '_id',
                    as: 'product'
                }
            },
            { $unwind: '$product' },
            {
                $group: {
                    _id: null,
                    totalReturns: { $sum: 1 },
                    totalRefunded: { $sum: '$refundAmount' },
                    approvedReturns: { $sum: { $cond: [{ $eq: ['$status', 'Approved'] }, 1, 0] } },
                    pendingReturns: { $sum: { $cond: [{ $eq: ['$status', 'Pending'] }, 1, 0] } },
                    rejectedReturns: { $sum: { $cond: [{ $eq: ['$status', 'Rejected'] }, 1, 0] } }
                }
            }
        ]);

        if (returnStats.length > 0) {
            const stats = returnStats[0];
            console.log('🔄 Sales Returns Summary:');
            console.log(`  ├─ Total Returns: ${stats.totalReturns}`);
            console.log(`  ├─ Approved: ${stats.approvedReturns}`);
            console.log(`  ├─ Pending: ${stats.pendingReturns}`);
            console.log(`  ├─ Rejected: ${stats.rejectedReturns}`);
            console.log(`  └─ Total Refunded: Rs. ${stats.totalRefunded.toLocaleString()}`);
        }

        const reasonStats = await SaleReturn.aggregate([
            {
                $group: {
                    _id: '$reason',
                    count: { $sum: 1 }
                }
            },
            { $sort: { count: -1 } }
        ]);

        console.log('\n📊 Return Reasons Distribution:');
        for (const stat of reasonStats) {
            const percentage = returnStats.length > 0 
                ? ((stat.count / returnStats[0].totalReturns) * 100).toFixed(1)
                : '0.0';
            console.log(`  ├─ ${stat._id}: ${stat.count} (${percentage}%)`);
        }

        // Verify no returns with empty product names
        const invalidReturnsFound = await SaleReturn.aggregate([
            {
                $lookup: {
                    from: 'products',
                    localField: 'product',
                    foreignField: '_id',
                    as: 'prod'
                }
            },
            {
                $match: {
                    $or: [
                        { prod: { $eq: [] } },
                        { 'prod.name': { $exists: false } },
                        { 'prod.name': '' }
                    ]
                }
            }
        ]);

        const hasInvalid = invalidReturnsFound.length > 0;
        
        if (hasInvalid) {
            console.log('\n⚠️  WARNING: Found returns with invalid product names!');
        } else {
            console.log('\n✅ All sales returns have valid product data!');
        }

        console.log('\n✅ Cleanup and seeding completed successfully!');
        process.exit(0);

    } catch (err) {
        console.error('❌ Error during cleanup and seeding:', err);
        process.exit(1);
    }
};

cleanAndSeedSaleReturns();
