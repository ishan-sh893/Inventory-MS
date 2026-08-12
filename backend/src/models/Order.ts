import mongoose, { Schema, Document } from 'mongoose';

export interface IOrderItem {
    product: mongoose.Types.ObjectId;
    quantity: number;
    price: number; // Price at the time of order
    cogs?: number; // Cost of Goods Sold for this line
    batchesUsed?: {
        batchId: mongoose.Types.ObjectId;
        quantityTaken: number;
        purchasePrice: number;
    }[];
    warehouse?: mongoose.Types.ObjectId;
}

export interface IOrder extends Document {
    orderNumber?: string;
    orderDate: Date;
    status: 'pending' | 'processing' | 'shipped' | 'delivered' | 'cancelled';
    totalAmount: number;
    user: mongoose.Types.ObjectId;
    supplier?: mongoose.Types.ObjectId;
    createdBy: mongoose.Types.ObjectId;
    items: IOrderItem[];
    notes?: string;
    createdAt: Date;
    updatedAt: Date;
}

const OrderItemSchema = new Schema({
    product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    quantity: { type: Number, required: true, min: 1 },
    price: { type: Number, required: true },
    cogs: { type: Number },
    batchesUsed: [
        {
            batchId: { type: Schema.Types.ObjectId, ref: 'Batch' },
            quantityTaken: { type: Number },
            purchasePrice: { type: Number }
        }
    ],
    warehouse: { type: Schema.Types.ObjectId, ref: 'Warehouse' },
});

const OrderSchema: Schema = new Schema({
    orderNumber: { type: String, unique: true, sparse: true, index: true },
    orderDate: { type: Date, default: Date.now },
    status: {
        type: String,
        enum: ['pending', 'processing', 'shipped', 'delivered', 'cancelled'],
        default: 'pending'
    },
    totalAmount: { type: Number, required: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    supplier: { type: Schema.Types.ObjectId, ref: 'Supplier' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    notes: { type: String },
    items: [OrderItemSchema],
}, { timestamps: true });

OrderSchema.pre('save', function () {
  if (!this.get('orderNumber')) {
    this.set(
      'orderNumber',
      `ORD-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
    );
  }
});

export default mongoose.model<IOrder>('Order', OrderSchema);
