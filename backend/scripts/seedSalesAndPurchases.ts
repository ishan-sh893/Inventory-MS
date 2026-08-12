import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';

// Load env vars
dotenv.config({ path: path.resolve(__dirname, '../.env') });

// Import models
import Product from '../src/models/Product';
import Supplier from '../src/models/Supplier';
import User from '../src/models/User';
import Sale from '../src/models/Sale';
import Purchase from '../src/models/Purchase';
import StockLedger from '../src/models/StockLedger';
import ActivityLog from '../src/models/ActivityLog';
import Warehouse from '../src/models/Warehouse';

const seedSalesAndPurchases = async () => {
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
            console.error('❌ Error: No warehouse found. Please run backfillInventoryBalances first or create a warehouse.');
            process.exit(1);
        }

        const products = await Product.find();
        const suppliers = await Supplier.find();

        if (products.length === 0 || suppliers.length === 0) {
            console.error('❌ Error: Need products and suppliers in DB to seed sales/purchases.');
            process.exit(1);
        }

        console.log('Adding sample purchases...');
        const newPurchases = [];
        for (let i = 0; i < 500; i++) {
            const product = products[Math.floor(Math.random() * products.length)];
            const supplier = suppliers[Math.floor(Math.random() * suppliers.length)];
            const quantity = Math.floor(Math.random() * 50) + 10;
            const costPrice = product.costPrice || 10;
            
            const purchase = new Purchase({
                product: product._id,
                supplier: supplier._id,
                quantity,
                costPrice,
                totalCost: quantity * costPrice,
                invoiceNo: `INV-PUR-${Date.now()}-${i}`,
                createdBy: adminUser._id,
                purchaseDate: new Date(Date.now() - Math.floor(Math.random() * 30) * 24 * 60 * 60 * 1000)
            });
            
            await purchase.save();
            newPurchases.push(purchase);
            
            // Update stock
            product.stockQuantity += quantity;
            await product.save();
            
            // Add stock ledger
            await StockLedger.create({
                product: product._id,
                warehouse: warehouse._id,
                delta: quantity,
                quantityAfter: product.stockQuantity,
                productTotalAfter: product.stockQuantity,
                source: 'purchase',
                sourceId: purchase._id,
                actor: adminUser._id
            });
            
            // Add activity log
            await ActivityLog.create({
                action: 'created',
                resource: 'Purchase',
                resourceId: purchase._id,
                actor: adminUser._id,
                details: `Created purchase for ${quantity} of product ${product._id}`
            });
        }
        console.log(`✅ Added ${newPurchases.length} sample purchases.`);

        console.log('Adding sample sales...');
        const newSales = [];
        const customers = ['John Doe', 'Alice Smith', 'Tech Corp', 'Global Industries'];
        
        for (let i = 0; i < 500; i++) {
            const product = products[Math.floor(Math.random() * products.length)];
            const quantity = Math.floor(Math.random() * 5) + 1;
            
            if (product.stockQuantity < quantity) continue;
            
            const unitPrice = product.price || 20;
            
            const sale = new Sale({
                product: product._id,
                quantity,
                unitPrice,
                totalPrice: quantity * unitPrice,
                customer: customers[Math.floor(Math.random() * customers.length)],
                createdBy: adminUser._id,
                saleDate: new Date(Date.now() - Math.floor(Math.random() * 10) * 24 * 60 * 60 * 1000)
            });
            
            await sale.save();
            newSales.push(sale);
            
            // Update stock
            product.stockQuantity -= quantity;
            await product.save();
            
            // Add stock ledger
            await StockLedger.create({
                product: product._id,
                warehouse: warehouse._id,
                delta: -quantity,
                quantityAfter: product.stockQuantity,
                productTotalAfter: product.stockQuantity,
                source: 'sale',
                sourceId: sale._id,
                actor: adminUser._id
            });
            
            // Add activity log
            await ActivityLog.create({
                action: 'created',
                resource: 'Sale',
                resourceId: sale._id,
                actor: adminUser._id,
                details: `Created sale of ${quantity} for product ${product._id}`
            });
        }
        console.log(`✅ Added ${newSales.length} sample sales.`);
        
        console.log('✅ Seed completed successfully!');
        process.exit(0);
    } catch (err) {
        console.error('❌ Error during seeding:', err);
        process.exit(1);
    }
};

seedSalesAndPurchases();
