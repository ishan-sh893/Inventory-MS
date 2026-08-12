const mongoose = require('mongoose');

async function seedData() {
  await mongoose.connect('mongodb://127.0.0.1:27017/inventory');
  const db = mongoose.connection;
  
  try {
    // 1. Find the store and assign to apistore
    const store = await db.collection('stores').findOne({ name: 'Main Downtown Store' });
    const user = await db.collection('users').findOne({ email: 'store@example.com' });
    
    await db.collection('users').updateOne(
      { _id: user._id },
      { $set: { storeIds: [store._id] } }
    );
    console.log('Assigned store to user');

    // 2. Create Category
    const catRes = await db.collection('categories').insertOne({
      name: "Electronics",
      description: "Electronic items",
      createdAt: new Date(),
      updatedAt: new Date()
    });
    const categoryId = catRes.insertedId;

    // 3. Create Supplier
    const supRes = await db.collection('suppliers').insertOne({
      name: "TechCorp",
      contactPerson: "John Doe",
      email: "john@techcorp.com",
      phone: "1234567890",
      createdAt: new Date(),
      updatedAt: new Date()
    });
    const supplierId = supRes.insertedId;

    // 4. Create Product for this store
    const prodRes = await db.collection('products').insertOne({
      storeId: store._id,
      name: "Wireless Headphones",
      description: "High quality noise cancelling headphones",
      sku: "WH-1000",
      price: 150,
      costPrice: 100,
      stockQuantity: 50,
      lowStockThreshold: 10,
      category: categoryId,
      supplier: supplierId,
      createdAt: new Date(),
      updatedAt: new Date()
    });
    const productId = prodRes.insertedId;

    // 5. Create a Sale
    await db.collection('sales').insertOne({
      storeId: store._id,
      invoiceNumber: "INV-001",
      customer: "Walk-in Customer",
      items: [
        {
          product: productId,
          quantity: 2,
          price: 150,
          total: 300
        }
      ],
      totalAmount: 300,
      paymentMethod: "Credit Card",
      status: "completed",
      createdAt: new Date(),
      updatedAt: new Date()
    });

    console.log('Successfully seeded dummy data for the store!');
  } catch(e) {
    console.log('Error:', e.message);
  }
  
  mongoose.disconnect();
}

seedData();
