const express = require('express');
const User = require('../models/User');
const Interaction = require('../models/Interaction');
const auth = require('../middleware/auth');
const router = express.Router();

// Update user profile
router.put('/profile', auth, async (req, res) => {
  try {
    const { name, interests, skills, avatar } = req.body;
    const update = {};
    if (name) update.name = name;
    if (interests) update.interests = interests;
    if (skills) update.skills = skills;
    if (avatar) update.avatar = avatar;

    const user = await User.findByIdAndUpdate(req.user.userId, update, { new: true });
    res.json(user);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get user analytics
router.get('/analytics', auth, async (req, res) => {
  try {
    const userId = req.user.userId;

    // Topics explored
    const interactions = await Interaction.find({ userId }).populate('resourceId');
    const topicMap = {};
    interactions.forEach(i => {
      if (i.resourceId?.topic) {
        topicMap[i.resourceId.topic] = (topicMap[i.resourceId.topic] || 0) + 1;
      }
    });
    const topicsExplored = Object.entries(topicMap).map(([name, count]) => ({ name, count }));

    // Daily activity (last 7 days)
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const recentInteractions = await Interaction.find({
      userId,
      createdAt: { $gte: sevenDaysAgo }
    });

    const dailyActivity = {};
    for (let i = 6; i >= 0; i--) {
      const date = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
      const key = date.toISOString().split('T')[0];
      dailyActivity[key] = 0;
    }
    recentInteractions.forEach(i => {
      const key = i.createdAt.toISOString().split('T')[0];
      if (dailyActivity[key] !== undefined) dailyActivity[key]++;
    });

    const user = await User.findById(userId);

    res.json({
      topicsExplored,
      dailyActivity: Object.entries(dailyActivity).map(([date, count]) => ({ date, count })),
      totalInteractions: interactions.length,
      completedResources: user.completedResources?.length || 0,
      learningHours: user.learningHours,
      savedCount: user.savedResources?.length || 0,
      likedCount: user.likedResources?.length || 0,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
