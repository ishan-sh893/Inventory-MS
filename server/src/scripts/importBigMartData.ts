import fs from 'fs';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import Product from '../models/Product';
import Category from '../models/Category';
import Supplier from '../models/Supplier';
import User from '../models/User';
import { applyAbsoluteProductTotal } from '../services/inventory.service';

dotenv.config({ path: path.join(__dirname, '../../.env') });

const TRAIN_CSV = 'c:\\Users\\lenovo\\Desktop\\Train-Set Inventory.csv';
const TEST_CSV = 'c:\\Users\\lenovo\\Desktop\\Test-Set Inventory.csv';

async function parseCSV(filePath: string) {
    const content = fs.readFileSync(filePath, 'utf-8');
    const lines = content.split('\n').filter(line => line.trim().length > 0);
    const headers = lines[0].split(',').map(h => h.trim());
    const data = [];
    
    for (let i = 1; i < lines.length; i++) {
        const row = lines[i].split(',').map(r => r.trim());
        const obj: any = {};
        for (let j = 0; j < headers.length; j++) {
            obj[headers[j]] = row[j];
        }
        data.push(obj);
    }
    return data;
}

async function run() {
    try {
        console.log('Connecting to MongoDB...');
        await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/inventory_system_design');
        console.log('Connected.');

        // 1. Get an admin user for createdBy
        const adminUser = await User.findOne({ role: 'admin' });
        const adminId = adminUser ? adminUser._id : null;

        // 2. Create Default Supplier
        let supplier = await Supplier.findOne({ name: 'BigMart Suppliers' });
        if (!supplier) {
            supplier = new Supplier({
                name: 'BigMart Suppliers',
                contactInfo: 'BigMart HQ',
                createdBy: adminId
            });
            await supplier.save();
            console.log('Created generic supplier.');
        }

        // 3. Parse CSVs
        console.log('Parsing CSVs...');
        let trainData: any[] = [];
        let testData: any[] = [];
        
        if (fs.existsSync(TRAIN_CSV)) {
            trainData = await parseCSV(TRAIN_CSV);
        } else {
            console.warn(`Warning: Could not find ${TRAIN_CSV}`);
        }
        
        if (fs.existsSync(TEST_CSV)) {
            testData = await parseCSV(TEST_CSV);
        } else {
            console.warn(`Warning: Could not find ${TEST_CSV}`);
        }
        
        const allData = [...trainData, ...testData];

        if (allData.length === 0) {
            console.error('No data found in either CSV. Aborting.');
            process.exit(1);
        }

        console.log(`Found ${trainData.length} train items and ${testData.length} test items. Total: ${allData.length}`);

        // Deduplicate by ProductID
        const uniqueProducts = new Map();
        for (const item of allData) {
            if (item.ProductID && !uniqueProducts.has(item.ProductID)) {
                uniqueProducts.set(item.ProductID, item);
            }
        }
        
        const productsToImport = Array.from(uniqueProducts.values());
        console.log(`Unique products to import: ${productsToImport.length}`);

        // 4. Gather Unique Categories (ProductType)
        const productTypes = new Set<string>(productsToImport.map(p => p.ProductType).filter(t => t));
        const categoryMap = new Map();

        for (const pt of Array.from(productTypes)) {
            let cat = await Category.findOne({ name: pt });
            if (!cat) {
                cat = new Category({
                    name: pt,
                    description: `Imported Category for ${pt}`,
                    createdBy: adminId
                });
                await cat.save();
                console.log(`Created category: ${pt}`);
            }
            categoryMap.set(pt, cat._id);
        }

        // 5. Upsert Products
        console.log('Importing products...');
        let imported = 0;
        let updated = 0;

        for (const item of productsToImport) {
            const price = parseFloat(item.MRP) || 0;
            const costPrice = price * 0.8;
            const stockQuantity = 100;
            
            const payload = {
                name: `Product ${item.ProductID}`,
                sku: item.ProductID,
                price: price,
                costPrice: costPrice,
                stockQuantity: stockQuantity,
                lowStockThreshold: 10,
                category: categoryMap.get(item.ProductType),
                supplier: supplier._id,
                createdBy: adminId
            };

            let existing = await Product.findOne({ sku: item.ProductID });
            if (existing) {
                // To avoid duplicate name errors, check if name is different
                if (existing.name !== payload.name) {
                    payload.name = existing.name; // Keep existing name
                }
                await Product.findByIdAndUpdate(existing._id, { $set: payload });
                
                // Also update stock ledger if needed
                await applyAbsoluteProductTotal(
                    existing._id as mongoose.Types.ObjectId,
                    stockQuantity,
                    null,
                    adminId ? String(adminId) : undefined
                );
                
                updated++;
            } else {
                // Ensure name isn't clashing with something else (highly unlikely since it's "Product [ProductID]")
                const product = new Product(payload);
                await product.save();
                
                // Apply global stock total to InventoryBalance & Ledgers
                await applyAbsoluteProductTotal(
                    product._id as mongoose.Types.ObjectId,
                    stockQuantity,
                    null,
                    adminId ? String(adminId) : undefined
                );
                imported++;
            }

            if ((imported + updated) % 100 === 0) {
                console.log(`Progress: ${imported + updated}/${productsToImport.length}`);
            }
        }

        console.log(`Import finished! Imported: ${imported}, Updated: ${updated}`);
        process.exit(0);
    } catch (e) {
        console.error('Import failed:', e);
        process.exit(1);
    }
}

run();
