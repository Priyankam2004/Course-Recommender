const express = require('express');
const Resource = require('../models/Resource');
const auth = require('../middleware/auth');
const axios = require('axios');
const router = express.Router();

const RECOMMENDER_URL = process.env.RECOMMENDER_URL || 'http://localhost:8000';

// Get all resources (paginated)
router.get('/', async (req, res) => {
  try {
    const { page = 1, limit = 20, topic, source, difficulty, search } = req.query;
    const filter = {};
    if (topic) filter.topic = topic;
    if (source) filter.source = source;
    if (difficulty) filter.difficulty = difficulty;
    if (search) filter.$or = [
      { title: { $regex: search, $options: 'i' } },
      { description: { $regex: search, $options: 'i' } },
      { tags: { $regex: search, $options: 'i' } },
    ];

    const resources = await Resource.find(filter)
      .sort({ popularity: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit));

    const total = await Resource.countDocuments(filter);
    res.json({ resources, total, page: parseInt(page), pages: Math.ceil(total / limit) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get trending resources
router.get('/trending', async (req, res) => {
  try {
    const resources = await Resource.find()
      .sort({ views: -1, likes: -1, popularity: -1 })
      .limit(12);
    res.json(resources);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get topics list
router.get('/topics', async (req, res) => {
  try {
    const topics = await Resource.distinct('topic');
    const topicCounts = await Promise.all(
      topics.map(async (t) => ({
        name: t,
        count: await Resource.countDocuments({ topic: t })
      }))
    );
    res.json(topicCounts);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get recommendations (proxy to recommender service)
// Upserts results into MongoDB so they have valid ObjectIds for like/save
router.get('/recommendations', auth, async (req, res) => {
  try {
    const { query, topic, limit = 10 } = req.query;
    const response = await axios.get(`${RECOMMENDER_URL}/recommend`, {
      params: { query, topic, user_id: req.user.userId, limit }
    });

    // Upsert each recommended resource into MongoDB by URL
    // so the frontend gets valid MongoDB _id values for interactions
    const resources = response.data.resources || [];
    const mongoResources = [];
    for (const r of resources) {
      if (!r.url) {
        mongoResources.push(r);
        continue;
      }
      try {
        let existing = await Resource.findOne({ url: r.url });
        if (!existing) {
          existing = new Resource({
            title: r.title || 'Untitled',
            description: r.description || '',
            url: r.url,
            source: r.source || 'github',
            topic: r.topic || 'general',
            tags: r.tags || [],
            difficulty: r.difficulty || 'beginner',
            popularity: r.popularity || 0,
            qualityScore: r.qualityScore || 0.5,
            author: r.author || '',
            duration: r.duration || '',
            stars: r.stars || 0,
            thumbnail: r.thumbnail || '',
          });
          await existing.save();
        }
        // Merge: keep scoring metadata from recommender, use MongoDB _id
        mongoResources.push({
          ...existing.toObject(),
          semantic_score: r.semantic_score,
          cf_score: r.cf_score,
          final_score: r.final_score,
          scoring_tier: r.scoring_tier,
        });
      } catch (upsertErr) {
        // If upsert fails for one item, still include it with original data
        mongoResources.push(r);
      }
    }

    res.json({ resources: mongoResources, query, source: response.data.source || 'hybrid' });
  } catch (err) {
    // Fallback to simple search
    const filter = {};
    if (req.query.topic) filter.topic = req.query.topic;
    if (req.query.query) filter.$or = [
      { title: { $regex: req.query.query, $options: 'i' } },
      { description: { $regex: req.query.query, $options: 'i' } },
    ];
    const resources = await Resource.find(filter).sort({ popularity: -1 }).limit(10);
    res.json({ resources, source: 'fallback' });
  }
});

// Get single resource
router.get('/:id', async (req, res) => {
  try {
    const resource = await Resource.findById(req.params.id);
    if (!resource) return res.status(404).json({ error: 'Resource not found' });
    res.json(resource);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
