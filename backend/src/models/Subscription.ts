import mongoose, { Document, Schema } from 'mongoose';

export interface ISubscription extends Document {
  user: mongoose.Types.ObjectId;
  plan: 'Free' | 'Pro' | 'Business';
  status: 'active' | 'expired';
  startDate: Date;
  endDate: Date;
  paymentMethod: string;
  transactionId?: string;
  amount: number;
}

const subscriptionSchema = new Schema<ISubscription>({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  plan: { type: String, enum: ['Free', 'Pro', 'Business'], default: 'Free' },
  status: { type: String, enum: ['active', 'expired'], default: 'active' },
  startDate: { type: Date, default: Date.now },
  endDate: { type: Date, default: Date.now },
  paymentMethod: { type: String, default: 'none' },
  transactionId: { type: String },
  amount: { type: Number, default: 0 }
}, {
  timestamps: true
});

export default mongoose.model<ISubscription>('Subscription', subscriptionSchema);
