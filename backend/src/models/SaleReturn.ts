import mongoose, { Schema, Document } from 'mongoose';

export interface ISaleReturn extends Document {
    sale: mongoose.Types.ObjectId;
    product: mongoose.Types.ObjectId;
    returnQty: number;
    unitPrice: number;
    refundAmount: number;
    reason: 'Defective' | 'Wrong Item' | 'Customer Request' | 'Other';
    notes?: string;
    returnDate: Date;
    status: 'Pending' | 'Approved' | 'Rejected';
    createdBy?: mongoose.Types.ObjectId;
}

const SaleReturnSchema: Schema = new Schema({
    sale: { type: Schema.Types.ObjectId, ref: 'Sale', required: true },
    product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    returnQty: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true },
    refundAmount: { type: Number, required: true },
    reason: { type: String, enum: ['Defective', 'Wrong Item', 'Customer Request', 'Other'], required: true },
    notes: { type: String },
    returnDate: { type: Date, default: Date.now },
    status: { type: String, enum: ['Pending', 'Approved', 'Rejected'], default: 'Pending' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });

export default mongoose.model<ISaleReturn>('SaleReturn', SaleReturnSchema);
