import mongoose, { Schema, Document } from 'mongoose';

export interface IPurchase extends Document {
  storeId?: mongoose.Types.ObjectId;
    product: mongoose.Types.ObjectId;
    supplier: mongoose.Types.ObjectId;
    quantity: number;
    costPrice: number;
    totalCost: number;
    invoiceNo?: string;
    createdBy: mongoose.Types.ObjectId;
    purchaseDate: Date;
    createdAt: Date;
    updatedAt: Date;
}

const PurchaseSchema: Schema = new Schema({
    storeId: { type: Schema.Types.ObjectId, ref: 'Store' },
    product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    supplier: { type: Schema.Types.ObjectId, ref: 'Supplier', required: true },
    quantity: { type: Number, required: true, min: 1 },
    costPrice: { type: Number, required: true },
    totalCost: { type: Number, required: true },
    invoiceNo: { type: String },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    purchaseDate: { type: Date, default: Date.now }
}, { timestamps: true });

export default mongoose.model<IPurchase>('Purchase', PurchaseSchema);
