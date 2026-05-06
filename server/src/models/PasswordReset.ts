import mongoose, { Schema, Document } from 'mongoose';

export interface IPasswordReset extends Document {
    email: string;
    code: string; // hashed verification code
    attempts: number;
    maxAttempts: number;
    createdAt: Date;
    expiresAt: Date;
}

const PasswordResetSchema: Schema = new Schema({
    email: { type: String, required: true, index: true },
    code: { type: String, required: true }, // hashed code
    attempts: { type: Number, default: 0 },
    maxAttempts: { type: Number, default: 5 },
    createdAt: { type: Date, default: Date.now, index: true },
    expiresAt: { type: Date, required: true }, // 10 minutes from now
});

// TTL index to automatically delete expired records after 30 minutes
PasswordResetSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.model<IPasswordReset>('PasswordReset', PasswordResetSchema);
