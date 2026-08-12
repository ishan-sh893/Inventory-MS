const fs = require('fs');
const path = require('path');

const modelsDir = path.join(__dirname, 'server/src/models');
const modelsToUpdate = [
  'Product.ts',
  'Sale.ts',
  'Purchase.ts',
  'Order.ts',
  'Supplier.ts',
  'StockLedger.ts',
  'InventoryBalance.ts'
];

modelsToUpdate.forEach(model => {
  const file = path.join(modelsDir, model);
  if (!fs.existsSync(file)) return;
  
  let content = fs.readFileSync(file, 'utf8');

  // Skip if already has storeId
  if (content.includes('storeId:')) return;

  // Add to Interface
  content = content.replace(
    /(export interface I\w+ extends Document \{)/,
    "$1\n  storeId?: mongoose.Types.ObjectId;"
  );

  // Add to Schema
  content = content.replace(
    /(const \w+Schema: Schema = new Schema\(\s*\{)/,
    "$1\n    storeId: { type: Schema.Types.ObjectId, ref: 'Store' },"
  );

  fs.writeFileSync(file, content, 'utf8');
  console.log('Updated ' + model);
});

// Update User separately (storeIds array)
const userFile = path.join(modelsDir, 'User.ts');
if (fs.existsSync(userFile)) {
  let content = fs.readFileSync(userFile, 'utf8');
  if (!content.includes('storeIds:')) {
    content = content.replace(
      /(export interface IUser extends Document \{)/,
      "$1\n  storeIds?: mongoose.Types.ObjectId[];"
    );
    content = content.replace(
      /(const UserSchema = new Schema\(\s*\{)/,
      "$1\n    storeIds: [{ type: Schema.Types.ObjectId, ref: 'Store' }],"
    );
    fs.writeFileSync(userFile, content, 'utf8');
    console.log('Updated User.ts');
  }
}
