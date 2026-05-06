import mongoose from 'mongoose';
import User from './models/User';

export const connectDB = async () => {
    try {
        const conn = await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/inventory-mgmt');
        console.log(`MongoDB Connected: ${conn.connection.host}`);
        await User.updateMany({ tokenVersion: { $exists: false } }, { $set: { tokenVersion: 0 } });
    } catch (error) {
        console.error('Error connecting to MongoDB:', error);
        process.exit(1);
    }
};
