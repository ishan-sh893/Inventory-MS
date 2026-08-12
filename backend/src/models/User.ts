import mongoose, { Schema, Document } from 'mongoose';

export interface IUser extends Document {
  storeIds?: mongoose.Types.ObjectId[];
    name: string;
    email: string;
    passwordHash: string;
    role: 'admin' | 'staff' | 'store';
    /** Increment on logout to invalidate outstanding refresh tokens */
    tokenVersion?: number;
    resetPasswordToken?: string;
    resetPasswordExpire?: Date;
    createdAt: Date;
    updatedAt: Date;
}

const UserSchema: Schema = new Schema({
  storeIds: [{ type: Schema.Types.ObjectId, ref: 'Store' }],
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['admin', 'staff', 'store'], default: 'staff' },
    tokenVersion: { type: Number, default: 0 },
    resetPasswordToken: String,
    resetPasswordExpire: Date,
}, { timestamps: true });

export default mongoose.model<IUser>('User', UserSchema);
