const express = require('express');
const axios = require('axios');
const Interaction = require('../models/Interaction');
const Resource = require('../models/Resource');
const User = require('../models/User');
const auth = require('../middleware/auth');
const router = express.Router();

const RECOMMENDER_URL = process.env.RECOMMENDER_URL || 'http://localhost:8000';

// Ensure resource exists in DB (upsert by URL for live-fetched resources)
router.post('/ensure-resource', auth, async (req, res) => {
  try {
    const { resource } = req.body;
    if (!resource || !resource.url) {
      return res.status(400).json({ error: 'resource with url is required' });
    }

    // Upsert: find by URL, create if not exists
    let existing = await Resource.findOne({ url: resource.url });
    if (!existing) {
      existing = new Resource({
        title: resource.title || 'Untitled',
        description: resource.description || '',
        url: resource.url,
        source: resource.source || 'github',
        topic: resource.topic || 'general',
        tags: resource.tags || [],
        difficulty: resource.difficulty || 'beginner',
        popularity: resource.popularity || 0,
        qualityScore: resource.qualityScore || 0.5,
        author: resource.author || '',
        duration: resource.duration || '',
        stars: resource.stars || 0,
        thumbnail: resource.thumbnail || '',
      });
      await existing.save();
    }

    res.json({ resourceId: existing._id, resource: existing });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Track interaction
router.post('/', auth, async (req, res) => {
  try {
    const { resourceId, type, value } = req.body;
    const userId = req.user.userId;
    const weights = Interaction.INTERACTION_WEIGHTS;
    let weight = weights[type] || 1;

    if (type === 'dwell_time' && value) {
      weight = Math.min(value / 60, 5); // normalize seconds to max 5
    }

    const interaction = new Interaction({ userId, resourceId, type, value: value || 1, weight });
    await interaction.save();

    // Update resource counters
    const updateField = {};
    if (type === 'view') updateField.views = 1;
    if (type === 'like') updateField.likes = 1;
    if (type === 'save') updateField.saves = 1;
    if (Object.keys(updateField).length > 0) {
      await Resource.findByIdAndUpdate(resourceId, { $inc: updateField });
    }

    // Update user lists
    if (type === 'like') {
      await User.findByIdAndUpdate(userId, { $addToSet: { likedResources: resourceId } });
    }
    if (type === 'save') {
      await User.findByIdAndUpdate(userId, { $addToSet: { savedResources: resourceId } });
    }
    if (type === 'complete') {
      await User.findByIdAndUpdate(userId, {
        $addToSet: { completedResources: resourceId },
        $inc: { xp: 50, learningHours: 2 }
      });
    }
    if (type === 'click') {
      await User.findByIdAndUpdate(userId, {
        $inc: { learningHours: 0.5 }
      });
    }

    // Award XP for interactions
    const xpMap = { view: 1, click: 2, like: 5, save: 5, rating: 10, complete: 50 };
    const xpGain = xpMap[type] || 0;
    if (xpGain > 0) {
      const user = await User.findByIdAndUpdate(userId, { $inc: { xp: xpGain } }, { new: true });
      // Level up check (100 XP per level)
      const newLevel = Math.floor(user.xp / 100) + 1;
      if (newLevel > user.level) {
        user.level = newLevel;
        await user.save();
      }
    }

    // Forward interaction to recommender service for CF model training
    try {
      await axios.post(`${RECOMMENDER_URL}/interaction`, {
        user_id: userId.toString(),
        resource_id: resourceId.toString(),
        type,
        weight,
        value: value || 1,
      });
    } catch (fwdErr) {
      console.warn('Failed to forward interaction to recommender:', fwdErr.message);
    }

    res.json({ success: true, interaction });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Unlike resource
router.post('/unlike', auth, async (req, res) => {
  try {
    const { resourceId } = req.body;
    const userId = req.user.userId;
    await Interaction.deleteOne({ userId, resourceId, type: 'like' });
    await Resource.findByIdAndUpdate(resourceId, { $inc: { likes: -1 } });
    await User.findByIdAndUpdate(userId, { $pull: { likedResources: resourceId } });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Unsave resource
router.post('/unsave', auth, async (req, res) => {
  try {
    const { resourceId } = req.body;
    const userId = req.user.userId;
    await Interaction.deleteOne({ userId, resourceId, type: 'save' });
    await Resource.findByIdAndUpdate(resourceId, { $inc: { saves: -1 } });
    await User.findByIdAndUpdate(userId, { $pull: { savedResources: resourceId } });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get user interaction history
router.get('/history', auth, async (req, res) => {
  try {
    const interactions = await Interaction.find({ userId: req.user.userId })
      .populate('resourceId')
      .sort({ createdAt: -1 })
      .limit(50);
    res.json(interactions);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
