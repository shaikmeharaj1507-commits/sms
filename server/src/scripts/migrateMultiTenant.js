const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config();

const connectDB = require('../config/db');
const { ensureMultiTenantBootstrap } = require('../utils/multiTenantBootstrap');

async function migrate() {
  await connectDB();
  if (mongoose.connection.readyState !== 1) {
    throw new Error('Could not connect to MongoDB. Ensure MONGO_URI / MONGODB_URI is reachable.');
  }

  console.log('[MigrateMultiTenant] Connected to MongoDB:', mongoose.connection.name);
  await ensureMultiTenantBootstrap();
  console.log('[MigrateMultiTenant] Multi-tenant migration & index sync completed cleanly.');
  await mongoose.disconnect();
}

migrate().catch(async (err) => {
  console.error('[MigrateMultiTenant] Failed:', err);
  try {
    await mongoose.disconnect();
  } catch {}
  process.exit(1);
});
