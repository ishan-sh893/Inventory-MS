require('dotenv').config({ path: require('path').resolve(__dirname, '..', '.env') });
const mongoose = require('mongoose');

async function dropIndex() {
  try {
    await mongoose.connect(process.env.MONGO_URI, { dbName: undefined });
    const db = mongoose.connection.db;
    await db.collection('products').dropIndex('storeId_1_sku_1');
    console.log('✓ Index storeId_1_sku_1 dropped successfully');
    await mongoose.disconnect();
  } catch (err) {
    if (err.message.includes('index not found')) {
      console.log('✓ Index does not exist (already dropped or never created)');
    } else {
      console.error('✗ Error:', err.message);
    }
    process.exitCode = err.message.includes('index not found') ? 0 : 1;
    await mongoose.disconnect().catch(() => {});
  }
}

dropIndex();
