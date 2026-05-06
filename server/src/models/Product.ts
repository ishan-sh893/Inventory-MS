import mongoose, { Schema, Document } from 'mongoose';

export interface IVariantOptionGroup {
    name: string;
    values: string[];
}

export interface IProduct extends Document {
    name: string;
    description?: string;
    image?: string;
    barcode?: string;
    price: number;
    costPrice: number;
    lowStockThreshold: number;
    stockQuantity: number;
    sku: string;
    category: mongoose.Types.ObjectId;
    supplier: mongoose.Types.ObjectId;
    createdBy: mongoose.Types.ObjectId;
    /** e.g. Size: [S,M,L] — catalog/display; stock remains at product level unless you model SKU rows separately */
    variantOptions?: IVariantOptionGroup[];
    createdAt: Date;
    updatedAt: Date;
}

const ProductSchema: Schema = new Schema({
    name: { type: String, required: true },
    description: { type: String },
    image: { type: String },
    barcode: { type: String, trim: true, sparse: true, unique: true },
    price: { type: Number, required: true },
    costPrice: { type: Number, required: true, default: 0 },
    lowStockThreshold: { type: Number, required: true, default: 10 },
    stockQuantity: { type: Number, required: true, default: 0 },
    sku: { type: String, required: true, unique: true },
    category: { type: Schema.Types.ObjectId, ref: 'Category', required: true },
    supplier: { type: Schema.Types.ObjectId, ref: 'Supplier', required: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    variantOptions: [
        {
            name: { type: String, required: true, trim: true },
            values: [{ type: String, required: true, trim: true }],
        },
    ],
}, { timestamps: true });

ProductSchema.index({ createdAt: -1 });
ProductSchema.index({ category: 1, createdAt: -1 });
ProductSchema.index({ name: 'text', sku: 'text' });

export default mongoose.model<IProduct>('Product', ProductSchema);
