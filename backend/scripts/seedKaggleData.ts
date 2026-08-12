import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';
import csv from 'csv-parser';
import dotenv from 'dotenv';
import Product from '../src/models/Product';
import Category from '../src/models/Category';
import Supplier from '../src/models/Supplier';
import User from '../src/models/User';

// Load environment variables
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const CSV_FILE_PATH = path.resolve(__dirname, '../data/superstore.csv');

interface CSVRow {
  product_id: string;
  category: string;
  sub_category: string;
  product_name: string;
  sales: string;
  quantity: string;
}

const seedKaggleData = async () => {
  try {
    if (!fs.existsSync(CSV_FILE_PATH)) {
      console.error(`\n❌ Error: CSV file not found at ${CSV_FILE_PATH}`);
      console.log('Please download the "Superstore Sales Dataset" from Kaggle, rename it to "superstore.csv", and place it in the server/data/ folder.');
      process.exit(1);
    }

    console.log('Connecting to MongoDB...');
    await mongoose.connect(process.env.MONGO_URI as string);
    console.log('✅ Connected to MongoDB');

    // Get an admin user to assign as the creator
    const adminUser = await User.findOne({ role: 'admin' });
    if (!adminUser) {
      console.error('❌ Error: No admin user found. Please run the default seed script first to create an admin.');
      process.exit(1);
    }

    console.log('\n🗑️  Clearing existing Products, Categories, and Suppliers...');
    await Product.deleteMany({});
    await Category.deleteMany({});
    await Supplier.deleteMany({});

    // Create a default supplier for Kaggle data since Superstore doesn't specify manufacturers
    const defaultSupplier = await Supplier.create({
      name: 'Superstore Logistics Inc.',
      contactInfo: '1-800-SUPERSTORE',
      email: 'vendor@superstore.com',
      createdBy: adminUser._id
    });
    console.log(`✅ Created Default Supplier: ${defaultSupplier.name}`);

    const categoryMap = new Map<string, mongoose.Types.ObjectId>();
    const productsToInsert = new Map<string, any>(); // Map by SKU to remove duplicates

    console.log('\n⏳ Reading and parsing CSV file...');

    fs.createReadStream(CSV_FILE_PATH)
      .pipe(csv())
      .on('data', async (row: CSVRow) => {
        // Only process rows that have required product data
        if (!row.product_id || !row.product_name || !row.category) return;

        const categoryName = row.category.trim();
        const sku = row.product_id.trim();
        const productName = row.product_name.trim();
        const sales = parseFloat(row.sales) || 0;
        const quantity = parseInt(row.quantity) || 1;
        
        // Estimate a unit price (Sales / Quantity)
        const unitPrice = sales > 0 ? Number((sales / quantity).toFixed(2)) : 19.99;
        
        // Randomly generate a stock level between 10 and 500 for testing
        const stockQuantity = Math.floor(Math.random() * 490) + 10;

        // Skip if we already tracked this SKU in the CSV to avoid duplicates
        if (productsToInsert.has(sku)) return;

        productsToInsert.set(sku, {
          name: productName,
          sku: sku,
          price: unitPrice,
          costPrice: Number((unitPrice * 0.6).toFixed(2)), // Assume 40% margin
          stockQuantity: stockQuantity,
          lowStockThreshold: 15,
          categoryName: categoryName,
        });
      })
      .on('end', async () => {
        console.log(`✅ Parsed ${productsToInsert.size} unique products from CSV.`);
        
        // 1. Insert Categories
        console.log('⏳ Creating Categories...');
        for (const product of productsToInsert.values()) {
          if (!categoryMap.has(product.categoryName)) {
            const newCategory = await Category.create({
              name: product.categoryName,
              description: `Imported from Kaggle Superstore Dataset`,
              createdBy: adminUser._id
            });
            categoryMap.set(product.categoryName, newCategory._id as mongoose.Types.ObjectId);
          }
        }
        console.log(`✅ Created ${categoryMap.size} Categories.`);

        // 2. Insert Products
        console.log('⏳ Inserting Products into MongoDB...');
        const productDocs = Array.from(productsToInsert.values()).map(p => ({
          name: p.name,
          sku: p.sku,
          price: p.price,
          costPrice: p.costPrice,
          stockQuantity: p.stockQuantity,
          lowStockThreshold: p.lowStockThreshold,
          category: categoryMap.get(p.categoryName),
          supplier: defaultSupplier._id,
          createdBy: adminUser._id
        }));

        // Insert in batches of 1000 to prevent memory issues
        const batchSize = 1000;
        for (let i = 0; i < productDocs.length; i += batchSize) {
          const batch = productDocs.slice(i, i + batchSize);
          await Product.insertMany(batch);
          console.log(`   Inserted batch ${i} to ${i + batch.length}...`);
        }

        console.log(`\n🎉 SUCCESS! Inserted ${productDocs.length} real products into your Inventory Management System.`);
        console.log('You can now log into the frontend and test the system with real data!');
        
        process.exit(0);
      });

  } catch (error) {
    console.error('❌ Fatal Error:', error);
    process.exit(1);
  }
};

seedKaggleData();
