import mongoose, { Schema, Document } from 'mongoose';

export interface IPurchaseReturn extends Document {
    purchase: mongoose.Types.ObjectId;
    supplier: mongoose.Types.ObjectId;
    product: mongoose.Types.ObjectId;
    returnQty: number;
    costPrice: number;
    refundAmount: number;
    reason: 'Defective' | 'Wrong Item' | 'Overstock' | 'Supplier Error' | 'Other';
    notes?: string;
    returnDate: Date;
    status: 'Pending' | 'Approved' | 'Rejected';
    createdBy?: mongoose.Types.ObjectId;
}

const PurchaseReturnSchema: Schema = new Schema({
    purchase: { type: Schema.Types.ObjectId, ref: 'Purchase', required: true },
    supplier: { type: Schema.Types.ObjectId, ref: 'Supplier', required: true },
    product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    returnQty: { type: Number, required: true, min: 1 },
    costPrice: { type: Number, required: true },
    refundAmount: { type: Number, required: true },
    reason: { type: String, enum: ['Defective', 'Wrong Item', 'Overstock', 'Supplier Error', 'Other'], required: true },
    notes: { type: String },
    returnDate: { type: Date, default: Date.now },
    status: { type: String, enum: ['Pending', 'Approved', 'Rejected'], default: 'Pending' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });

export default mongoose.model<IPurchaseReturn>('PurchaseReturn', PurchaseReturnSchema);
