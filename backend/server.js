require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

const authRoutes = require('./routes/auth');
const resourceRoutes = require('./routes/resources');
const interactionRoutes = require('./routes/interactions');
const llmRoutes = require('./routes/llm');
const gamificationRoutes = require('./routes/gamification');
const userRoutes = require('./routes/users');
const exploreRoutes = require('./routes/explore');

const app = express();

app.use(cors());
app.use(express.json());

// MongoDB connection
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/recmind';
mongoose.connect(MONGO_URI)
  .then(() => console.log('✅ MongoDB connected'))
  .catch(err => console.error('❌ MongoDB connection error:', err));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/resources', resourceRoutes);
app.use('/api/interactions', interactionRoutes);
app.use('/api/llm', llmRoutes);
app.use('/api/gamification', gamificationRoutes);
app.use('/api/users', userRoutes);
app.use('/api/explore', exploreRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'recmind-backend' });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 RecMind Backend running on port ${PORT}`);
});
