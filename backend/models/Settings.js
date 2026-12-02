const mongoose = require('mongoose');

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

const settingsSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'main', unique: true },
    cafeteriaName: { type: String, default: 'Sukkur IBA University Cafeteria', trim: true, maxlength: 100 },
    ordersEnabled: { type: Boolean, default: true },
    asapEnabled: { type: Boolean, default: true },
    operatingHours: {
      open: { type: String, default: '08:00', match: HHMM },
      close: { type: String, default: '16:00', match: HHMM },
      days: { type: [Number], default: [1, 2, 3, 4, 5, 6] }, // 0 = Sunday
    },
    slotIntervalMinutes: { type: Number, default: 15, min: 5, max: 120 },
    maxOrdersPerSlot: { type: Number, default: 10, min: 1, max: 200 },
    minLeadTimeMinutes: { type: Number, default: 15, min: 0, max: 240 },
  },
  { timestamps: true }
);

// Returns the single settings document, creating it with defaults on first use.
settingsSchema.statics.getSettings = function () {
  return this.findOneAndUpdate({ key: 'main' }, { $setOnInsert: { key: 'main' } }, { upsert: true, new: true, setDefaultsOnInsert: true });
};

module.exports = mongoose.model('Settings', settingsSchema);
