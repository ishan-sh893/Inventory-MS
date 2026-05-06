/**
 * One-off migration: create default warehouse (if missing) and InventoryBalance rows from Product.stockQuantity.
 * Run: npm run backfill:inventory (from server directory, with MONGO_URI in .env)
 */
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Product from '../src/models/Product';
import { clearDefaultWarehouseCache, ensureBalanceRowFromLegacy, getDefaultWarehouseId } from '../src/services/inventory.service';

dotenv.config();

async function main() {
  const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/inventory-mgmt';
  await mongoose.connect(uri);
  clearDefaultWarehouseCache();
  await getDefaultWarehouseId(null);

  const products = await Product.find().select('_id').lean();
  for (const p of products) {
    await ensureBalanceRowFromLegacy(p._id as mongoose.Types.ObjectId, null);
  }

  console.log(`Backfilled inventory balances for ${products.length} products.`);
  await mongoose.disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
