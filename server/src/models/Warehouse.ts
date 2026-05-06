import mongoose, { Schema, Document } from 'mongoose';

export interface IWarehouse extends Document {
  name: string;
  code: string;
  isDefault: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const WarehouseSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    isDefault: { type: Boolean, default: false, index: true },
  },
  { timestamps: true },
);

export default mongoose.model<IWarehouse>('Warehouse', WarehouseSchema);
