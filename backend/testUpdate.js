require('dotenv').config();
const mongoose = require('mongoose');
mongoose.connect(process.env.MONGODB_URI).then(async () => {
  const Product = require('./src/models/Product').default;
  const Store = require('./src/models/Store').default;
  const store = await Store.findOne();
  if(!store) { console.log('No store found'); process.exit(0); }
  let p = await Product.findOne();
  if(!p) { console.log('No product found'); process.exit(0); }
  
  console.log('Testing update for product:', p.name);
  const updates = { storeId: store._id.toString() };
  await Product.findByIdAndUpdate(p._id, { $set: updates });
  
  const p2 = await Product.findById(p._id);
  console.log('After update storeId is:', p2.storeId);
  console.log('Store id is:', store._id);
  console.log('Match?', p2.storeId.toString() === store._id.toString());
  
  const found = await Product.find({ storeId: store._id.toString() });
  console.log('Found with query:', found.some(x => x._id.toString() === p._id.toString()));
  process.exit(0);
}).catch(console.error);
