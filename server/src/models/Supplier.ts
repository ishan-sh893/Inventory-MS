import mongoose, { Schema, Document } from 'mongoose';

export interface ISupplier extends Document {
    name: string;
    contactInfo?: string;
    email?: string;
    createdBy: mongoose.Types.ObjectId;
    createdAt: Date;
    updatedAt: Date;
}

const SupplierSchema: Schema = new Schema({
    name: { type: String, required: true },
    contactInfo: { type: String },
    email: { type: String },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });

export default mongoose.model<ISupplier>('Supplier', SupplierSchema);
