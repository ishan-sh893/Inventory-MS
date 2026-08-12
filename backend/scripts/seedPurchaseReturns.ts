import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';

// Load env vars
dotenv.config({ path: path.resolve(__dirname, '../.env') });

import Purchase from '../src/models/Purchase';
import PurchaseReturn from '../src/models/PurchaseReturn';
import User from '../src/models/User';
import { applyInventoryDelta, getDefaultWarehouseId } from '../src/services/inventory.service';

const seedPurchaseReturns = async () => {
    try {
        console.log('Connecting to MongoDB...');
        await mongoose.connect(process.env.MONGO_URI as string);
        console.log('✅ Connected to MongoDB');

        const adminUser = await User.findOne({ role: 'admin' });
        if (!adminUser) {
            console.error('❌ Error: No admin user found.');
            process.exit(1);
        }

        // Find existing purchases
        const purchases = await Purchase.find().limit(100);
        if (purchases.length === 0) {
            console.error('❌ Error: No purchases found. Please seed purchases first.');
            process.exit(1);
        }

        console.log(`Found ${purchases.length} purchases. Creating returns...`);

        const reasons = ['Defective', 'Wrong Item', 'Overstock', 'Supplier Error', 'Other'];
        const statuses = ['Pending', 'Approved', 'Rejected'];

        let newReturnsCount = 0;
        
        for (let i = 0; i < 50; i++) {
            // Pick a random purchase
            const purchase = purchases[Math.floor(Math.random() * purchases.length)];
            
            // Only return if quantity > 1
            if (purchase.quantity <= 1) continue;

            // Make sure we haven't already returned the full amount
            const existingReturns = await PurchaseReturn.aggregate([
                { $match: { purchase: purchase._id, status: { $ne: 'Rejected' } } },
                { $group: { _id: null, totalReturned: { $sum: '$returnQty' } } },
            ]);
            const alreadyReturned = existingReturns[0]?.totalReturned || 0;
            
            const maxReturnable = purchase.quantity - alreadyReturned;
            if (maxReturnable <= 0) continue;

            const returnQty = Math.floor(Math.random() * maxReturnable) + 1;
            const costPrice = purchase.costPrice || 0;
            const status = statuses[Math.floor(Math.random() * statuses.length)];
            const reason = reasons[Math.floor(Math.random() * reasons.length)];

            // Random return date after purchase date
            const purchaseTime = new Date(purchase.purchaseDate).getTime();
            const nowTime = Date.now();
            const returnDate = new Date(purchaseTime + Math.random() * (nowTime - purchaseTime));

            const purchaseReturn = new PurchaseReturn({
                purchase: purchase._id,
                supplier: purchase.supplier,
                product: purchase.product,
                returnQty,
                costPrice,
                refundAmount: returnQty * costPrice,
                reason,
                status,
                returnDate,
                createdBy: adminUser._id
            });

            if (status === 'Approved') {
                const wh = await getDefaultWarehouseId();
                await applyInventoryDelta({
                    productId: purchase.product as mongoose.Types.ObjectId,
                    warehouseId: wh,
                    delta: -returnQty,
                    source: 'purchase_return.approve',
                    sourceId: purchaseReturn._id as mongoose.Types.ObjectId,
                    actorId: adminUser._id as mongoose.Types.ObjectId,
                    notifyLowStock: false,
                });
                await purchaseReturn.save();
            } else {
                await purchaseReturn.save();
            }

            newReturnsCount++;
        }

        console.log(`✅ Successfully added ${newReturnsCount} purchase returns.`);
        process.exit(0);
    } catch (err) {
        console.error('❌ Error during seeding:', err);
        process.exit(1);
    }
};

seedPurchaseReturns();
