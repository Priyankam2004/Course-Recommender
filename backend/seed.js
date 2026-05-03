/**
 * Seed script to populate MongoDB with initial resources.
 * Run: node seed.js
 */
require('dotenv').config();
const mongoose = require('mongoose');
const Resource = require('./models/Resource');
const fs = require('fs');
const path = require('path');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/recmind';

async function seed() {
  await mongoose.connect(MONGO_URI);
  console.log('Connected to MongoDB');

  const seedPath = path.join(__dirname, '..', 'recommender', 'data', 'seed_resources.json');
  const resources = JSON.parse(fs.readFileSync(seedPath, 'utf-8'));

  await Resource.deleteMany({});
  await Resource.insertMany(resources);
  console.log(`✅ Seeded ${resources.length} resources`);

  await mongoose.disconnect();
}

seed().catch(err => {
  console.error(err);
  process.exit(1);
});
