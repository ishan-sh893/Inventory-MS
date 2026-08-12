import mongoose, { Schema, Document } from 'mongoose';

export interface IInventoryBalance extends Document {
  storeId?: mongoose.Types.ObjectId;
  product: mongoose.Types.ObjectId;
  warehouse: mongoose.Types.ObjectId;
  quantity: number;
  updatedAt: Date;
}

const InventoryBalanceSchema = new Schema(
  {
    product: { type: Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    warehouse: { type: Schema.Types.ObjectId, ref: 'Warehouse', required: true, index: true },
    quantity: { type: Number, required: true, min: 0, default: 0 },
  },
  { timestamps: true },
);

InventoryBalanceSchema.index({ product: 1, warehouse: 1 }, { unique: true });

export default mongoose.model<IInventoryBalance>('InventoryBalance', InventoryBalanceSchema);
