import mongoose, { Document, Schema } from 'mongoose';

export interface IStoreTransfer extends Document {
  fromStoreId: mongoose.Types.ObjectId;
  toStoreId: mongoose.Types.ObjectId;
  productId: mongoose.Types.ObjectId;
  quantity: number;
  status: 'pending' | 'completed' | 'cancelled';
  transferredBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const StoreTransferSchema: Schema = new Schema(
  {
    fromStoreId: { type: Schema.Types.ObjectId, ref: 'Store', required: true },
    toStoreId: { type: Schema.Types.ObjectId, ref: 'Store', required: true },
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    quantity: { type: Number, required: true, min: 1 },
    status: {
      type: String,
      enum: ['pending', 'completed', 'cancelled'],
      default: 'completed',
    },
    transferredBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

export default mongoose.model<IStoreTransfer>('StoreTransfer', StoreTransferSchema);
