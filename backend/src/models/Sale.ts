import mongoose, { Schema, Document } from 'mongoose';

export interface ISale extends Document {
  storeId?: mongoose.Types.ObjectId;
    product: mongoose.Types.ObjectId;
    quantity: number;
    unitPrice: number;
    totalPrice: number;
    customer?: string;
    cogs?: number;
    batchesUsed?: {
        batchId: mongoose.Types.ObjectId;
        quantityTaken: number;
        purchasePrice: number;
    }[];
    createdBy: mongoose.Types.ObjectId;
    saleDate: Date;
    createdAt: Date;
    updatedAt: Date;
}

const SaleSchema: Schema = new Schema({
    storeId: { type: Schema.Types.ObjectId, ref: 'Store' },
    product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true },
    totalPrice: { type: Number, required: true },
    customer: { type: String },
    cogs: { type: Number },
    batchesUsed: [
        {
            batchId: { type: Schema.Types.ObjectId, ref: 'Batch' },
            quantityTaken: { type: Number },
            purchasePrice: { type: Number }
        }
    ],
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    saleDate: { type: Date, default: Date.now }
}, { timestamps: true });

export default mongoose.model<ISale>('Sale', SaleSchema);
