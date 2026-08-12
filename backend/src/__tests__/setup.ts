import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { clearDefaultWarehouseCache } from '../services/inventory.service';

let mongod: MongoMemoryServer;

// Ensure test env vars
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-key-32chars-minimum';
process.env.JWT_ACCESS_EXPIRES = process.env.JWT_ACCESS_EXPIRES || '15m';
process.env.JWT_REFRESH_EXPIRES = process.env.JWT_REFRESH_EXPIRES || '7d';

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
});

afterEach(async () => {
  // Clear module-level caches that can leak between tests
  try {
    clearDefaultWarehouseCache();
  } catch (err) {
    // ignore if not present
  }

  const collections = mongoose.connection.collections;
  for (const key in collections) {
    await collections[key].deleteMany({});
  }
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});
