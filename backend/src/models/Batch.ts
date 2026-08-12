import mongoose, { Schema, Document } from 'mongoose';

export interface IBatch extends Document {
    product: mongoose.Types.ObjectId;
    quantity: number;
    remainingQuantity: number;
    purchasePrice: number;
    purchaseDate: Date;
    expiryDate?: Date;
    createdAt: Date;
    updatedAt: Date;
}

const BatchSchema: Schema = new Schema({
    product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    quantity: { type: Number, required: true, min: 0 },
    remainingQuantity: { type: Number, required: true, min: 0 },
    purchasePrice: { type: Number, required: true },
    purchaseDate: { type: Date, default: Date.now },
    expiryDate: { type: Date }
}, { timestamps: true });

// Index for FIFO sorting: oldest batches first for a given product
BatchSchema.index({ product: 1, purchaseDate: 1 });

export default mongoose.model<IBatch>('Batch', BatchSchema);
