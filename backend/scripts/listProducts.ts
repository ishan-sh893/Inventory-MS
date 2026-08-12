import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../.env') });
import Product from '../src/models/Product';

const listProducts = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI as string);
        const products = await Product.find({}, 'name').lean();
        console.log(products.map(p => p.name).join('\n'));
        process.exit(0);
    } catch (e) {
        console.error(e);
        process.exit(1);
    }
}
listProducts();
