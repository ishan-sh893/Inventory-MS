import mongoose, { Schema, Document } from 'mongoose';

export interface ISupplier extends Document {
  storeId?: mongoose.Types.ObjectId;
    name: string;
    contactPerson?: string;
    contactInfo?: string;
    email?: string;
    phone?: string;
    address?: string;
    country?: string;
    createdBy: mongoose.Types.ObjectId;
    createdAt: Date;
    updatedAt: Date;
}

const SupplierSchema: Schema = new Schema({
    storeId: { type: Schema.Types.ObjectId, ref: 'Store' },
    name: { type: String, required: true },
    contactPerson: { type: String },
    contactInfo: { type: String },
    email: { type: String },
    phone: { type: String },
    address: { type: String },
    country: { type: String },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });

export default mongoose.model<ISupplier>('Supplier', SupplierSchema);
