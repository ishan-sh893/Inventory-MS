const mongoose = require('mongoose');

async function fixIndex() {
  await mongoose.connect('mongodb://127.0.0.1:27017/inventory', {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  });
  
  const db = mongoose.connection;
  
  try {
    await db.collection('products').dropIndex('sku_1');
    console.log('Dropped index sku_1');
  } catch (e) {
    console.log('Index sku_1 not found or already dropped', e.message);
  }
  
  try {
    await db.collection('products').createIndex({ storeId: 1, sku: 1 }, { unique: true });
    console.log('Created compound index on storeId and sku');
  } catch (e) {
    console.log('Could not create index', e.message);
  }
  
  mongoose.disconnect();
}

fixIndex();
