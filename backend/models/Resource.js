const mongoose = require('mongoose');

const resourceSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: { type: String, default: '' },
  url: { type: String, required: true },
  source: { type: String, enum: ['github', 'youtube'], required: true },
  topic: { type: String, required: true },
  tags: [String],
  difficulty: { type: String, enum: ['beginner', 'intermediate', 'advanced'], default: 'beginner' },
  popularity: { type: Number, default: 0 },
  qualityScore: { type: Number, default: 0.5, min: 0, max: 1 },
  likes: { type: Number, default: 0 },
  saves: { type: Number, default: 0 },
  views: { type: Number, default: 0 },
  thumbnail: { type: String, default: '' },
  author: { type: String, default: '' },
  duration: { type: String, default: '' },
  stars: { type: Number, default: 0 },
  language: { type: String, default: '' },
  embedding: [Number],
}, { timestamps: true });

resourceSchema.index({ topic: 1 });
resourceSchema.index({ tags: 1 });
resourceSchema.index({ source: 1 });

module.exports = mongoose.model('Resource', resourceSchema);
