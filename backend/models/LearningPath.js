const mongoose = require('mongoose');

const learningPathSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  title: { type: String, required: true },
  duration: { type: String, default: '' },
  topic: { type: String, required: true },
  currentLevel: { type: String, default: 'beginner' },
  goals: { type: String, default: '' },
  weeks: [{
    week: { type: Number, required: true },
    focus: { type: String, default: '' },
    concepts: [String],
    tasks: [{
      text: { type: String, required: true },
      done: { type: Boolean, default: false },
    }],
    project: { type: String, default: '' },
    projectDone: { type: Boolean, default: false },
    resources: [{
      type: { type: String, enum: ['youtube', 'github', 'article'], default: 'article' },
      query: { type: String, default: '' },
    }],
  }],
}, { timestamps: true });

module.exports = mongoose.model('LearningPath', learningPathSchema);
