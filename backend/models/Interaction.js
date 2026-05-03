const mongoose = require('mongoose');

const interactionSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  resourceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Resource', required: true },
  type: {
    type: String,
    enum: ['view', 'click', 'like', 'save', 'rating', 'dwell_time', 'complete'],
    required: true
  },
  value: { type: Number, default: 1 }, // rating value, dwell_time seconds, etc
  weight: { type: Number, default: 1 }, // interaction weight for CF model
}, { timestamps: true });

interactionSchema.index({ userId: 1, resourceId: 1, type: 1 });

// Weight mapping for implicit feedback
interactionSchema.statics.INTERACTION_WEIGHTS = {
  view: 1,
  click: 2,
  like: 3,
  save: 4,
  rating: 5,
  dwell_time: 1, // multiplied by normalized duration
  complete: 5,
};

module.exports = mongoose.model('Interaction', interactionSchema);
