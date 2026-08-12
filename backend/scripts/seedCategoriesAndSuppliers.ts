import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';

// Load env vars
dotenv.config({ path: path.resolve(__dirname, '../.env') });

// Import models
import Product from '../src/models/Product';
import Supplier from '../src/models/Supplier';
import Category from '../src/models/Category';
import User from '../src/models/User';

const categoryMapping: Record<string, string[]> = {
    'Electronics & Tech': ['Keyboard', 'Mouse', 'Monitor', 'Computer', 'Printer', 'Cable', 'Charger', 'Camera', 'Drive', 'Memory', 'Tablet', 'Phone', 'Signal', 'Fax', 'Headset', 'Bluetooth', 'Webcam', 'Card', 'USB', 'Speaker', 'Router', 'Keypad', 'Booster'],
    'Furniture': ['Chair', 'Table', 'Desk', 'Cabinet', 'Bookcase', 'Armchair', 'Sofa', 'Shelf', 'Library'],
    'Office Supplies': ['Pen', 'Pencil', 'Paper', 'Notebook', 'Folder', 'Stapler', 'Marker', 'Highlighter', 'Envelope', 'Eraser', 'Binder', 'Clip', 'Label', 'Ruler', 'Tape', 'Glue', 'Scissors', 'Board', 'Pad', 'Ink', 'Toner', 'Canvas', 'Message', 'Books', 'Mailers', 'Tacks', 'Tray'],
    'Home & Kitchen': ['Mug', 'Cup', 'Glass', 'Plate', 'Bowl', 'Knife', 'Fork', 'Spoon', 'Coffee', 'Tea', 'Water', 'Appliance', 'Microwave', 'Fridge', 'Oven', 'Blender', 'Toaster', 'Pan', 'Pot', 'Dish', 'Towel', 'Cleaner', 'Detergent', 'Soap', 'Shampoo', 'Conditioner', 'Lotion', 'Cream', 'Brush', 'Comb', 'Mirror', 'Scale', 'Thermometer'],
    'Apparel & Accessories': ['Shirt', 'Pants', 'Jeans', 'Jacket', 'Coat', 'Sweater', 'Hoodie', 'Shoes', 'Boots', 'Sneakers', 'Socks', 'Hat', 'Cap', 'Gloves', 'Scarf', 'Belt', 'Tie', 'Watch', 'Jewelry', 'Ring', 'Necklace', 'Bracelet', 'Earrings', 'Bag', 'Backpack', 'Wallet', 'Purse', 'Umbrella', 'Sunglasses'],
    'Food & Beverage': ['Snack', 'Candy', 'Chocolate', 'Cookie', 'Cracker', 'Chips', 'Nuts', 'Fruit', 'Vegetable', 'Meat', 'Cheese', 'Milk', 'Yogurt', 'Butter', 'Bread', 'Cereal', 'Pasta', 'Rice', 'Beans', 'Soup', 'Sauce', 'Spice', 'Salt', 'Pepper', 'Sugar', 'Oil', 'Vinegar', 'Juice', 'Soda', 'Beer', 'Wine', 'Liquor']
};

function inferCategory(productName: string): string {
    const nameUpper = productName.toUpperCase();
    for (const [category, keywords] of Object.entries(categoryMapping)) {
        for (const keyword of keywords) {
            if (nameUpper.includes(keyword.toUpperCase())) {
                return category;
            }
        }
    }
    return 'General Merchandise';
}

const supplierTemplates = [
    { name: 'TechSource Direct', contactPerson: 'Alice Smith', email: 'alice@techsource.com', phone: '1-800-555-0101', address: '123 Tech Blvd, Silicon Valley, CA 94000', country: 'USA' },
    { name: 'Office Essentials Inc', contactPerson: 'Bob Johnson', email: 'bob.j@officeessentials.com', phone: '1-800-555-0102', address: '456 Supply Chain Way, Chicago, IL 60601', country: 'USA' },
    { name: 'Global Furniture Co', contactPerson: 'Carol Williams', email: 'cwilliams@globalfurniture.co', phone: '1-800-555-0103', address: '789 Wood St, High Point, NC 27260', country: 'USA' },
    { name: 'Food & Beverage Dist', contactPerson: 'David Brown', email: 'david@fbdist.com', phone: '1-800-555-0104', address: '101 Market St, New York, NY 10001', country: 'USA' },
    { name: 'General Goods Supplier', contactPerson: 'Eve Davis', email: 'eve@generalgoods.com', phone: '1-800-555-0105', address: '202 Warehouse Ave, Los Angeles, CA 90001', country: 'USA' },
    { name: 'Apparel Wholesalers', contactPerson: 'Frank Miller', email: 'frank@apparelwhole.com', phone: '1-800-555-0106', address: '303 Fashion Dr, Miami, FL 33101', country: 'USA' }
];

const categoryToSupplierMap: Record<string, string> = {
    'Electronics & Tech': 'TechSource Direct',
    'Furniture': 'Global Furniture Co',
    'Office Supplies': 'Office Essentials Inc',
    'Home & Kitchen': 'General Goods Supplier',
    'Apparel & Accessories': 'Apparel Wholesalers',
    'Food & Beverage': 'Food & Beverage Dist',
    'General Merchandise': 'General Goods Supplier'
};

const seedCategoriesAndSuppliers = async () => {
    try {
        console.log('Connecting to MongoDB...');
        await mongoose.connect(process.env.MONGO_URI as string);
        console.log('✅ Connected to MongoDB');

        const adminUser = await User.findOne({ role: 'admin' });
        if (!adminUser) {
            console.error('❌ Error: No admin user found. Cannot set createdBy.');
            process.exit(1);
        }

        // 1. Fetch all products
        const products = await Product.find();
        if (products.length === 0) {
            console.error('❌ No products found. Nothing to do.');
            process.exit(0);
        }
        console.log(`Found ${products.length} products to process.`);

        // 2. Identify unique categories needed
        const uniqueCategoryNames = new Set<string>();
        for (const product of products) {
            const catName = inferCategory(product.name);
            uniqueCategoryNames.add(catName);
        }

        // 3. Create Categories in DB
        console.log(`Creating ${uniqueCategoryNames.size} categories...`);
        const categoryMap = new Map<string, mongoose.Types.ObjectId>();
        
        for (const catName of uniqueCategoryNames) {
            let category = await Category.findOne({ name: catName });
            if (!category) {
                category = new Category({
                    name: catName,
                    description: `All products related to ${catName}`,
                    createdBy: adminUser._id
                });
                await category.save();
            }
            categoryMap.set(catName, category._id as mongoose.Types.ObjectId);
        }
        console.log('✅ Categories created/retrieved.');

        // 4. Create Suppliers in DB
        console.log(`Creating suppliers...`);
        const supplierMap = new Map<string, mongoose.Types.ObjectId>();
        
        for (const tmpl of supplierTemplates) {
            let supplier = await Supplier.findOne({ name: tmpl.name });
            if (!supplier) {
                supplier = new Supplier({
                    name: tmpl.name,
                    contactPerson: tmpl.contactPerson,
                    email: tmpl.email,
                    phone: tmpl.phone,
                    address: tmpl.address,
                    country: tmpl.country,
                    createdBy: adminUser._id
                });
                await supplier.save();
            }
            supplierMap.set(tmpl.name, supplier._id as mongoose.Types.ObjectId);
        }
        console.log('✅ Suppliers created/retrieved.');

        // 5. Update Products with inferred category and mapped supplier
        console.log('Updating products with new category and supplier...');
        let updatedCount = 0;
        for (const product of products) {
            const catName = inferCategory(product.name);
            const categoryId = categoryMap.get(catName);
            
            const supplierName = categoryToSupplierMap[catName] || 'General Goods Supplier';
            const supplierId = supplierMap.get(supplierName);

            if (categoryId && supplierId) {
                // If it already matches, no need to save
                if (product.category?.toString() !== categoryId.toString() || 
                    product.supplier?.toString() !== supplierId.toString()) {
                    
                    product.category = categoryId;
                    product.supplier = supplierId;
                    await product.save();
                    updatedCount++;
                }
            }
        }
        
        console.log(`✅ Successfully updated ${updatedCount} products.`);
        console.log('✅ Task completed successfully!');
        process.exit(0);

    } catch (err) {
        console.error('❌ Error during seeding:', err);
        process.exit(1);
    }
};

seedCategoriesAndSuppliers();
