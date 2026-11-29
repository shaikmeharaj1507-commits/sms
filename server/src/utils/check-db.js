const mongoose = require('mongoose');
const dns = require('dns');
require('dotenv').config();

try {
  dns.setServers(['8.8.8.8', '1.1.1.1']);
} catch (e) {}

const checkDatabase = async () => {
  console.log('==============================================');
  console.log('     MongoDB Atlas Connection & Data Check    ');
  console.log('==============================================');

  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error('[ERROR] MONGODB_URI is not set in server/.env');
    process.exit(1);
  }

  const maskedUri = uri.replace(/:([^:@]+)@/, ':****@');
  console.log(`[Target URI]: ${maskedUri}`);

  try {
    const conn = await mongoose.connect(uri, {
      dbName: 'school_college_sms',
      serverSelectionTimeoutMS: 10000,
    });

    console.log(`[STATUS]: Successfully Connected to MongoDB Atlas!`);
    console.log(`[Host]:   ${conn.connection.host}`);
    console.log(`[DB Name]: ${conn.connection.db.databaseName}`);
    console.log(`[State]:  Connected (readyState: ${mongoose.connection.readyState})`);
    console.log('----------------------------------------------');

    const collections = await conn.connection.db.listCollections().toArray();
    console.log(`Found ${collections.length} collection(s) in Atlas:`);

    for (const col of collections) {
      const count = await conn.connection.db.collection(col.name).countDocuments();
      console.log(` - ${col.name.padEnd(16)} : ${count} document(s)`);
    }

    console.log('----------------------------------------------');
    console.log('[OK] MongoDB Atlas is fully connected and active.');
    await mongoose.disconnect();
    process.exit(0);
  } catch (err) {
    console.error(`[ERROR] Connection failed: ${err.message}`);
    process.exit(1);
  }
};

checkDatabase();

