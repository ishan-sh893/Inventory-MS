import mongoose from 'mongoose';
import dotenv from 'dotenv';
import bcrypt from 'bcrypt';
import User from './models/User';
import Category from './models/Category';
import Supplier from './models/Supplier';
import Product from './models/Product';
import Order from './models/Order';
import Sale from './models/Sale';
import SaleReturn from './models/SaleReturn';
import Warehouse from './models/Warehouse';
import InventoryBalance from './models/InventoryBalance';
import StockLedger from './models/StockLedger';
import { clearDefaultWarehouseCache } from './services/inventory.service';

dotenv.config();

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/inventory_system_design';

async function seedDatabase() {
    try {
        console.log('Connecting to MongoDB...');
        await mongoose.connect(MONGO_URI);
        console.log('Connected.');

        console.log('Connecting services and checking existing data (no deletions)...');
        clearDefaultWarehouseCache();

        console.log('Ensuring admin/staff users (no duplicates)...');
        const hashedAdminPassword = await bcrypt.hash('admin123', 10);
        const hashedStaffPassword = await bcrypt.hash('staff123', 10);

        const desiredUsers = [
            { name: 'Admin User', email: 'admin@inventoryms.com', passwordHash: hashedAdminPassword, role: 'admin' },
            { name: 'Jane Cooper', email: 'jane@inventoryms.com', passwordHash: hashedStaffPassword, role: 'staff' },
            { name: 'Robert Fox', email: 'robert@inventoryms.com', passwordHash: hashedStaffPassword, role: 'staff' },
        ];

        const upsertedUsers: any[] = [];
        for (const u of desiredUsers) {
            const doc = await User.findOneAndUpdate(
                { email: u.email },
                { $setOnInsert: u },
                { upsert: true, new: true }
            ).lean();
            upsertedUsers.push(doc);
        }
        const [admin, staff1, staff2] = upsertedUsers;
        console.log(`Users ensured: ${upsertedUsers.length}`);

        console.log('Ensuring Categories (8-12)...');
        const desiredCategories = [
            { name: 'Electronics', description: 'Consumer electronics and gadgets' },
            { name: 'Computing', description: 'Laptops, desktops, and components' },
            { name: 'Office Furniture', description: 'Desks, chairs, and office decor' },
            { name: 'Peripherals', description: 'Keyboards, mice, and monitors' },
            { name: 'Home Appliances', description: 'Small and large home appliances' },
            { name: 'Clothing', description: 'Apparel for men, women and children' },
            { name: 'Groceries', description: 'Packaged food, beverages and staples' },
            { name: 'Accessories', description: 'Bags, chargers, adapters and small items' },
            { name: 'Networking', description: 'Routers, switches and network accessories' },
            { name: 'Mobile Accessories', description: 'Cases, chargers, screen protectors' },
        ];

        const existingCategories = await Category.find().lean();
        const existingCategoryNames = new Set(existingCategories.map((c: any) => c.name));
        const categoriesToCreate = desiredCategories.filter(c => !existingCategoryNames.has(c.name));
        if (categoriesToCreate.length) {
            await Category.insertMany(categoriesToCreate);
        }
        const categories = await Category.find();
        console.log(`Categories present: ${categories.length}`);

        console.log('Ensuring 5-10 Suppliers...');
        const desiredSuppliers = [
            { name: 'Pacific Tech Distributors', contactInfo: 'John Smith', email: 'john.smith@pacifictech.com', phone: '+1-206-555-0101', address: '1200 4th Ave, Seattle, WA' },
            { name: 'ElectroWorld Wholesale', contactInfo: 'Sarah Johnson', email: 's.johnson@electroworld.com', phone: '+1-415-555-0102', address: '450 Market St, San Francisco, CA' },
            { name: 'Office Essentials Co.', contactInfo: 'Mike Brown', email: 'mike.brown@officeessentials.com', phone: '+1-312-555-0103', address: '200 W Madison St, Chicago, IL' },
            { name: 'Hardware Hub Ltd.', contactInfo: 'Lisa Davis', email: 'lisa.davis@hardwarehub.com', phone: '+1-214-555-0104', address: '800 Commerce St, Dallas, TX' },
            { name: 'Digital Distribution Group', contactInfo: 'Tom Wilson', email: 'tom.wilson@ddgroup.com', phone: '+1-917-555-0105', address: '55 Hudson Yards, New York, NY' },
            { name: 'Northern Components', contactInfo: 'Aisha Khan', email: 'aisha.khan@northerncomp.com', phone: '+1-647-555-0110', address: '77 King St W, Toronto, ON' },
            { name: 'Global Gadgets Co.', contactInfo: 'Marco Silva', email: 'marco.silva@globalgadgets.com', phone: '+44-20-5555-0111', address: '10 Downing St, London, UK' },
        ];

        const existingSuppliers = await Supplier.find().lean();
        const existingSupplierNames = new Set(existingSuppliers.map((s: any) => s.name));
        const suppliersToCreate = desiredSuppliers.filter(s => !existingSupplierNames.has(s.name)).slice(0, 10 - existingSuppliers.length);
        if (suppliersToCreate.length) await Supplier.insertMany(suppliersToCreate);
        const suppliers = await Supplier.find();
        console.log(`Suppliers present: ${suppliers.length}`);

        console.log('Expanding Products to 100-200 (no duplicates)...');

        const existingProducts = await Product.find().lean();
        const existingSkus = new Set(existingProducts.map((p: any) => p.sku));
        const productsTarget = 150; // target between 100-200
        const productsToAddCount = Math.max(0, productsTarget - existingProducts.length);

        // Basic product templates per category id
        const categoryMap: Record<string, { templates: any[] }> = {};
        categories.forEach((c: any) => { categoryMap[c.name] = { templates: [] }; });

        // Define templates for common categories
        const templates = {
            Electronics: [
                { base: 'Wireless Earbuds', priceRange: [49, 299], stockRange: [10, 200] },
                { base: 'Over-Ear Headphones', priceRange: [79, 399], stockRange: [5, 120] },
                { base: '4K Webcam', priceRange: [79, 399], stockRange: [5, 80] },
                { base: 'Bluetooth Speaker', priceRange: [29, 249], stockRange: [20, 300] },
            ],
            Computing: [
                { base: 'Laptop', priceRange: [499, 3499], stockRange: [2, 50] },
                { base: 'SSD 1TB', priceRange: [79, 249], stockRange: [40, 500] },
                { base: 'RAM 16GB', priceRange: [49, 149], stockRange: [30, 400] },
            ],
            'Office Furniture': [
                { base: 'Ergonomic Chair', priceRange: [129, 899], stockRange: [5, 100] },
                { base: 'Standing Desk', priceRange: [199, 899], stockRange: [2, 30] },
            ],
            Peripherals: [
                { base: 'Mechanical Keyboard', priceRange: [59, 249], stockRange: [20, 300] },
                { base: 'Gaming Mouse', priceRange: [29, 199], stockRange: [30, 300] },
                { base: 'USB-C Hub', priceRange: [19, 129], stockRange: [50, 600] },
            ],
            'Home Appliances': [
                { base: 'Air Fryer', priceRange: [49, 249], stockRange: [10, 200] },
                { base: 'Blender', priceRange: [29, 199], stockRange: [20, 250] },
            ],
            Clothing: [
                { base: 'T-Shirt', priceRange: [9, 49], stockRange: [50, 1000] },
                { base: 'Jeans', priceRange: [29, 129], stockRange: [20, 400] },
            ],
            Groceries: [
                { base: 'Olive Oil 1L', priceRange: [6, 25], stockRange: [30, 800] },
                { base: 'Coffee Beans 1kg', priceRange: [8, 35], stockRange: [20, 400] },
            ],
            Accessories: [
                { base: 'Phone Case', priceRange: [5, 49], stockRange: [50, 1000] },
                { base: 'Charging Cable', priceRange: [3, 39], stockRange: [100, 2000] },
            ],
            Networking: [
                { base: 'Wi-Fi Router', priceRange: [49, 399], stockRange: [5, 150] },
            ],
            'Mobile Accessories': [
                { base: 'Wireless Charger', priceRange: [19, 79], stockRange: [30, 500] },
            ],
        } as any;

        const suppliersCount = suppliers.length;
        const rnd = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;

        const newProducts: any[] = [];
        let productIndex = existingProducts.length + 1;
        const categoryList = categories;

        while (newProducts.length < productsToAddCount) {
            const cat = categoryList[Math.floor(Math.random() * categoryList.length)];
            const catName = cat.name;
            const catTemplates = (templates as any)[catName] || [{ base: `${catName} Item`, priceRange: [10, 500], stockRange: [5, 200] }];
            const tmpl = catTemplates[Math.floor(Math.random() * catTemplates.length)];
            const brand = ['Acme', 'ProTech', 'Nova', 'Zenith', 'Apex'][Math.floor(Math.random() * 5)];
            const variant = rnd(1, 999);
            const name = `${brand} ${tmpl.base} ${variant}`;
            const sku = `${catName.substring(0,3).toUpperCase()}-${productIndex}`;
            if (existingSkus.has(sku)) { productIndex++; continue; }
            const price = Math.round((Math.random() * (tmpl.priceRange[1] - tmpl.priceRange[0]) + tmpl.priceRange[0]) * 100) / 100;
            const stockQuantity = rnd(tmpl.stockRange[0], tmpl.stockRange[1]);
            const supplier = suppliers[Math.floor(Math.random() * suppliersCount)]._id;
            newProducts.push({ name, description: `${name} - ${catName}`, price, stockQuantity, category: cat._id, supplier, sku });
            existingSkus.add(sku);
            productIndex++;
        }

        const insertedProducts = newProducts.length ? await Product.insertMany(newProducts) : [];
        const allProducts = (await Product.find()).map(p => p.toObject());
        console.log(`Products present after seed: ${allProducts.length}`);

        console.log('Ensuring default warehouse & inventory balances for new products...');
        let mainWh = await Warehouse.findOne({ isDefault: true });
        if (!mainWh) mainWh = await Warehouse.create({ name: 'Main', code: 'MAIN', isDefault: true });

        // Insert balances only for products that don't already have a balance
        const existingBalances = await InventoryBalance.find().lean();
        const balancedProductIds = new Set(existingBalances.map((b: any) => String(b.product)));
        const balanceInserts = allProducts.filter(p => !balancedProductIds.has(String(p._id))).map((p: any) => ({ product: p._id, warehouse: mainWh._id, quantity: Math.max(0, Number(p.stockQuantity) || 0) }));
        if (balanceInserts.length) await InventoryBalance.insertMany(balanceInserts);
        console.log('Warehouse and inventory balances ensured.');

        console.log('Generating Orders (100-300) spread across last 90 days...');

        const existingOrders = await Order.find().lean();
        const existingOrdersCount = existingOrders.length;
        const ordersTarget = 220; // pick a number in 100-300 range
        const ordersToAdd = Math.max(0, ordersTarget - existingOrdersCount);

        const getRandomElement = (arr: any[]) => arr[Math.floor(Math.random() * arr.length)];
        const getRandomInt = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;

        const generateOrderItems = (numItems: number, productsPool: any[]) => {
            const items: any[] = [];
            let total = 0;
            const used = new Set();
            for (let i = 0; i < numItems; i++) {
                let product = getRandomElement(productsPool);
                // avoid duplicate product within same order
                let attempts = 0;
                while (used.has(String(product._id)) && attempts < 10) {
                    product = getRandomElement(productsPool);
                    attempts++;
                }
                used.add(String(product._id));
                const quantity = getRandomInt(1, 4);
                items.push({ product: product._id, quantity, price: product.price });
                total += product.price * quantity;
            }
            return { items, total };
        };

        const ordersToInsert: any[] = [];
        const salesToInsert: any[] = [];
        const now = new Date();
        for (let i = 0; i < ordersToAdd; i++) {
            const numItems = getRandomInt(2, 5);
            const { items, total } = generateOrderItems(numItems, allProducts);
            // spread date across last 90 days
            const daysAgo = getRandomInt(0, 89);
            const orderDate = new Date(now);
            orderDate.setDate(now.getDate() - daysAgo);
            const status = getRandomElement(['completed', 'delivered', 'processing', 'pending', 'cancelled']);
            const userRef = getRandomElement([admin, staff1, staff2])._id;
            ordersToInsert.push({ orderDate, status: status === 'completed' ? 'delivered' : (status === 'processing' ? 'processing' : (status === 'pending' ? 'pending' : 'cancelled')), totalAmount: total, user: userRef, items });

            // Create Sale entries for items (used for SaleReturn linking)
            items.forEach((it: any) => {
                salesToInsert.push({ product: it.product, quantity: it.quantity, unitPrice: it.price, totalPrice: it.price * it.quantity, createdBy: userRef, saleDate: orderDate });
            });
        }

        const seededOrders = ordersToInsert.length ? await Order.insertMany(ordersToInsert) : [];
        const seededSales = salesToInsert.length ? await Sale.insertMany(salesToInsert) : [];
        console.log(`Orders present after seed: ${existingOrdersCount + seededOrders.length}`);
        console.log(`Sales inserted for order items: ${seededSales.length}`);

        // Generate SaleReturns for ~8% of orders (within 5-10%)
        const totalOrdersNow = existingOrdersCount + seededOrders.length;
        const returnsTarget = Math.max(10, Math.min(30, Math.round(totalOrdersNow * 0.08)));
        const saleDocs = await Sale.find().lean();
        const saleCount = saleDocs.length;
        const saleReturnsToCreate: any[] = [];
        let createdReturns = 0;
        const returnReasons = ['Defective', 'Wrong Item', 'Customer Request', 'Other'];

        while (createdReturns < returnsTarget && saleDocs.length) {
            const sale = getRandomElement(saleDocs);
            const returnQty = Math.min(sale.quantity, getRandomInt(1, Math.max(1, Math.floor(sale.quantity))));
            const refund = returnQty * sale.unitPrice;
            const reason = getRandomElement(returnReasons);
            saleReturnsToCreate.push({ sale: sale._id, product: sale.product, returnQty, unitPrice: sale.unitPrice, refundAmount: refund, reason, notes: `Return linked to sale; related order may exist`, returnDate: new Date(sale.saleDate || Date.now()), status: 'Pending', createdBy: getRandomElement([admin, staff1, staff2])._id });
            createdReturns++;
        }

        if (saleReturnsToCreate.length) await SaleReturn.insertMany(saleReturnsToCreate);
        console.log(`Sale returns created: ${saleReturnsToCreate.length}`);

        console.log('Database Seeding Complete!');
        process.exit(0);
    } catch (error) {
        console.error('Error seeding database:', error);
        process.exit(1);
    }
}

seedDatabase();
