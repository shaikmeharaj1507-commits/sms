const dotenv = require('dotenv');
dotenv.config();

const mongoose = require('mongoose');
const dns = require('dns');
const Institution = require('../models/Institution');

try {
  dns.setServers(['8.8.8.8', '1.1.1.1']);
} catch (e) {}

const seedDatabase = async () => {
  try {
    const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/school_college_sms';
    await mongoose.connect(mongoUri, { dbName: 'school_college_sms' });
    console.log('[Seed] Connected to MongoDB Atlas...');

    // Ensure default Institution exists
    let institution = await Institution.findOne({ code: 'APEX-01' });
    if (!institution) {
      institution = await Institution.create({
        name: 'Apex International Academy',
        code: 'APEX-01',
        type: 'SCHOOL',
        email: 'info@apexacademy.edu',
        address: '42 Education Enclave, New Delhi',
      });
      console.log('[Seed] Created Institution: Apex International Academy');
    }

    console.log('[Seed] Database setup complete without any dummy records.');
    process.exit(0);
  } catch (err) {
    console.error('[Seed] Error:', err.message);
    process.exit(1);
  }
};

seedDatabase();
