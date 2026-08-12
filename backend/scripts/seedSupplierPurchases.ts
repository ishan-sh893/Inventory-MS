import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';

// Load env vars
dotenv.config({ path: path.resolve(__dirname, '../.env') });

// Import models
import Product from '../src/models/Product';
import Supplier from '../src/models/Supplier';
import Purchase from '../src/models/Purchase';
import User from '../src/models/User';

const seedSupplierPurchases = async () => {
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
        const suppliers = await Supplier.find().limit(6);
        const products = await Product.find().limit(50);

        if (suppliers.length === 0 || products.length === 0) {
            console.error('❌ Error: No suppliers or products found.');
            process.exit(1);
        }

        console.log(`Found ${suppliers.length} suppliers and ${products.length} products.`);

        // Delete existing purchases for clean seeding
        const deletedCount = await Purchase.deleteMany({});
        console.log(`Deleted ${deletedCount.deletedCount} existing purchase records.`);

        // Create purchase records
        let createdCount = 0;
        const purchasesToCreate: any[] = [];

        for (const supplier of suppliers) {
            // Create 5-8 purchases per supplier
            const purchaseCount = Math.floor(Math.random() * 4) + 5;
            
            for (let i = 0; i < purchaseCount; i++) {
                const randomProduct = products[Math.floor(Math.random() * products.length)];
                const quantity = Math.floor(Math.random() * 100) + 10;
                const costPrice = Math.floor(Math.random() * 5000) + 500;
                const totalCost = quantity * costPrice;
                
                // Create dates from last 90 days
                const daysAgo = Math.floor(Math.random() * 90);
                const purchaseDate = new Date();
                purchaseDate.setDate(purchaseDate.getDate() - daysAgo);

                purchasesToCreate.push({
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
                });
            }
        }

        // Bulk insert all purchases
        const created = await Purchase.insertMany(purchasesToCreate);
        createdCount = created.length;

        console.log(`✅ Created ${createdCount} purchase records for suppliers.`);

        // Get stats
        const purchasesBySupplier = await Purchase.aggregate([
            {
                $group: {
                    _id: '$supplier',
                    count: { $sum: 1 },
                    totalSpent: { $sum: '$totalCost' }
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
            { $unwind: '$supplier' }
        ]);

        console.log('\n📊 Purchase Summary by Supplier:');
        purchasesBySupplier.forEach((ps: any) => {
            console.log(`  ${ps.supplier.name}: ${ps.count} purchases, Total: Rs. ${ps.totalSpent.toLocaleString()}`);
        });

        console.log('\n✅ Task completed successfully!');
        process.exit(0);

    } catch (err) {
        console.error('❌ Error during seeding:', err);
        process.exit(1);
    }
};

seedSupplierPurchases();
