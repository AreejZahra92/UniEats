const mongoose = require('mongoose');

const foodItemSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Food name is required.'], trim: true, minlength: 2, maxlength: 80 },
    description: { type: String, trim: true, maxlength: 500, default: '' },
    price: { type: Number, required: [true, 'Price is required.'], min: [0, 'Price cannot be negative.'], max: 100000 },
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: [true, 'Category is required.'], index: true },
    imageUrl: { type: String, trim: true, default: '' },
    imagePublicId: { type: String, trim: true, default: '' }, // Cloudinary ID, used to delete/replace the file
    isAvailable: { type: Boolean, default: true },
    prepTimeMinutes: { type: Number, min: 1, max: 120, default: 10 },
    isFeatured: { type: Boolean, default: false },
    isSample: { type: Boolean, default: false }, // true for seeded demo items
  },
  { timestamps: true }
);

foodItemSchema.index({ category: 1, isAvailable: 1 });
foodItemSchema.index({ name: 'text', description: 'text' });

module.exports = mongoose.model('FoodItem', foodItemSchema);
