require('dotenv').config({ path: require('path').resolve(__dirname, '..', '.env') });
const mongoose = require('mongoose');

const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/inventory_ms';

async function run() {
  try {
    await mongoose.connect(uri, { dbName: process.env.MONGO_DB_NAME || undefined });
    const Product = mongoose.model('Product', new mongoose.Schema({}, { strict: false }), 'products');
    const count = await Product.countDocuments();
    console.log('products_count:', count);
    const docs = await Product.find().limit(5).lean();
    console.log('samples:', JSON.stringify(docs, null, 2));
    await mongoose.disconnect();
  } catch (err) {
    console.error('error:', err && err.message ? err.message : err);
    process.exitCode = 1;
  }
}
run();
