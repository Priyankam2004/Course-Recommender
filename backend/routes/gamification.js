const express = require('express');
const User = require('../models/User');
const Interaction = require('../models/Interaction');
const auth = require('../middleware/auth');
const router = express.Router();

// Get gamification stats
router.get('/stats', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.userId);
    const totalInteractions = await Interaction.countDocuments({ userId: req.user.userId });
    const completedCount = user.completedResources?.length || 0;

    res.json({
      xp: user.xp,
      level: user.level,
      streak: user.streak,
      badges: user.badges,
      totalInteractions,
      completedResources: completedCount,
      learningHours: user.learningHours,
      nextLevelXp: (user.level) * 100,
      xpProgress: (user.xp % 100) / 100,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Check and award badges
router.post('/check-badges', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.userId);
    const newBadges = [];
    const existingIds = user.badges.map(b => b.id);

    const badgeDefinitions = [
      { id: 'first_resource', name: 'First Steps', icon: '🎯', condition: () => user.completedResources?.length >= 1 },
      { id: 'five_resources', name: 'Knowledge Seeker', icon: '📚', condition: () => user.completedResources?.length >= 5 },
      { id: 'streak_3', name: 'On Fire', icon: '🔥', condition: () => user.streak >= 3 },
      { id: 'streak_7', name: 'Unstoppable', icon: '⚡', condition: () => user.streak >= 7 },
      { id: 'level_5', name: 'Rising Star', icon: '⭐', condition: () => user.level >= 5 },
      { id: 'level_10', name: 'Expert Learner', icon: '🏆', condition: () => user.level >= 10 },
      { id: 'xp_500', name: 'XP Hunter', icon: '💎', condition: () => user.xp >= 500 },
      { id: 'saver', name: 'Resource Collector', icon: '📌', condition: () => user.savedResources?.length >= 10 },
    ];

    for (const badge of badgeDefinitions) {
      if (!existingIds.includes(badge.id) && badge.condition()) {
        const newBadge = { id: badge.id, name: badge.name, icon: badge.icon, earnedAt: new Date() };
        user.badges.push(newBadge);
        newBadges.push(newBadge);
      }
    }

    if (newBadges.length > 0) await user.save();
    res.json({ newBadges, allBadges: user.badges });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
