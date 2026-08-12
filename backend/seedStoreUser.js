const mongoose = require('mongoose');
const bcrypt = require('bcrypt');

async function seedStoreUser() {
  await mongoose.connect('mongodb://127.0.0.1:27017/inventory');
  
  const db = mongoose.connection;
  
  try {
    // 1. Create a Store
    const storeObj = {
      name: "Main Downtown Store",
      address: "123 Main St",
      city: "New York",
      country: "USA",
      phone: "555-0100",
      email: "downtown@example.com",
      currency: "USD",
      status: "active",
      createdAt: new Date(),
      updatedAt: new Date()
    };
    
    const storeRes = await db.collection('stores').insertOne(storeObj);
    const storeId = storeRes.insertedId;
    console.log('Created test store with ID:', storeId);
    
    // 2. Create a Store User
    const passwordHash = await bcrypt.hash("password123", 10);
    const userObj = {
      name: "Test Store Manager",
      email: "store@example.com",
      passwordHash: passwordHash,
      role: "store",
      storeIds: [storeId],
      tokenVersion: 0,
      createdAt: new Date(),
      updatedAt: new Date()
    };
    
    // Remove old test user if exists
    await db.collection('users').deleteOne({ email: "store@example.com" });
    
    await db.collection('users').insertOne(userObj);
    console.log('Created test store user (email: store@example.com, password: password123)');
    
  } catch(e) {
    console.log('Error:', e.message);
  }
  
  mongoose.disconnect();
}

seedStoreUser();
