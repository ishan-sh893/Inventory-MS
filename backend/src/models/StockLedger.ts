import mongoose, { Schema, Document } from 'mongoose';

export type StockLedgerSource =
  | 'order.reserve'
  | 'order.release'
  | 'order.delete_restore'
  | 'sale'
  | 'purchase'
  | 'adjustment'
  | 'adjustment.set'
  | 'sale_return.approve'
  | 'purchase_return.approve'
  | 'legacy.migration';

export interface IStockLedger extends Document {
  storeId?: mongoose.Types.ObjectId;
  product: mongoose.Types.ObjectId;
  warehouse: mongoose.Types.ObjectId;
  delta: number;
  quantityAfter: number;
  productTotalAfter: number;
  source: StockLedgerSource;
  sourceId?: mongoose.Types.ObjectId;
  actor?: mongoose.Types.ObjectId;
  meta?: Record<string, unknown>;
  createdAt: Date;
}

const StockLedgerSchema = new Schema(
  {
    product: { type: Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    warehouse: { type: Schema.Types.ObjectId, ref: 'Warehouse', required: true, index: true },
    delta: { type: Number, required: true },
    quantityAfter: { type: Number, required: true },
    productTotalAfter: { type: Number, required: true },
    source: { type: String, required: true, index: true },
    sourceId: { type: Schema.Types.ObjectId, index: true },
    actor: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    meta: { type: Schema.Types.Mixed },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

StockLedgerSchema.index({ createdAt: -1 });

export default mongoose.model<IStockLedger>('StockLedger', StockLedgerSchema);
