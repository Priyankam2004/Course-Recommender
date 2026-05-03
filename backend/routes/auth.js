const express = require('express');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const router = express.Router();

// Register
router.post('/register', async (req, res) => {
  try {
    const { name, email, password, interests } = req.body;
    const existing = await User.findOne({ email });
    if (existing) return res.status(400).json({ error: 'Email already registered' });

    const user = new User({ name, email, password, interests: interests || [] });
    await user.save();

    const token = jwt.sign(
      { userId: user._id, email: user.email },
      process.env.JWT_SECRET || 'recmind_jwt_secret',
      { expiresIn: '7d' }
    );

    res.status(201).json({
      token,
      user: {
        id: user._id, name: user.name, email: user.email,
        interests: user.interests, xp: user.xp, level: user.level,
        streak: user.streak, badges: user.badges, avatar: user.avatar,
        skills: user.skills, learningHours: user.learningHours,
        savedResources: user.savedResources,
        likedResources: user.likedResources,
        completedResources: user.completedResources,
      }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email })
      .populate('savedResources')
      .populate('likedResources')
      .populate('completedResources');
    if (!user) return res.status(400).json({ error: 'Invalid credentials' });

    const isMatch = await user.comparePassword(password);
    if (!isMatch) return res.status(400).json({ error: 'Invalid credentials' });

    // Update streak
    const now = new Date();
    const lastActive = new Date(user.lastActive);
    const diffDays = Math.floor((now - lastActive) / (1000 * 60 * 60 * 24));
    if (diffDays === 1) {
      user.streak += 1;
    } else if (diffDays > 1) {
      user.streak = 1;
    }
    user.lastActive = now;
    await user.save();

    const token = jwt.sign(
      { userId: user._id, email: user.email },
      process.env.JWT_SECRET || 'recmind_jwt_secret',
      { expiresIn: '7d' }
    );

    res.json({
      token,
      user: {
        id: user._id, name: user.name, email: user.email,
        interests: user.interests, xp: user.xp, level: user.level,
        streak: user.streak, badges: user.badges, avatar: user.avatar,
        skills: user.skills, learningHours: user.learningHours,
        savedResources: user.savedResources,
        likedResources: user.likedResources,
        completedResources: user.completedResources,
      }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get current user
router.get('/me', require('../middleware/auth'), async (req, res) => {
  try {
    const user = await User.findById(req.user.userId)
      .populate('savedResources')
      .populate('likedResources');
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json({
      id: user._id, name: user.name, email: user.email,
      interests: user.interests, xp: user.xp, level: user.level,
      streak: user.streak, badges: user.badges, avatar: user.avatar,
      skills: user.skills, learningHours: user.learningHours,
      savedResources: user.savedResources,
      likedResources: user.likedResources,
      completedResources: user.completedResources,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
