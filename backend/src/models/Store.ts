import mongoose, { Document, Schema } from 'mongoose';

export interface IStore extends Document {
  name: string;
  address?: string;
  city?: string;
  country?: string;
  phone?: string;
  email?: string;
  currency: string;
  timezone?: string;
  managerId?: mongoose.Types.ObjectId;
  status: 'active' | 'inactive' | 'closed';
  logo?: string;
  createdAt: Date;
  updatedAt: Date;
}

const StoreSchema: Schema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    address: { type: String, trim: true },
    city: { type: String, trim: true },
    country: { type: String, trim: true },
    phone: { type: String, trim: true },
    email: { type: String, trim: true, lowercase: true },
    currency: { type: String, default: 'USD' },
    timezone: { type: String },
    managerId: { type: Schema.Types.ObjectId, ref: 'User' },
    status: {
      type: String,
      enum: ['active', 'inactive', 'closed'],
      default: 'active',
    },
    logo: { type: String },
  },
  { timestamps: true }
);

export default mongoose.model<IStore>('Store', StoreSchema);
