/**
 * Seeds SAMPLE data: default cafeteria settings, categories and demo food items.
 * Sample items/prices are placeholders only - NOT the real Sukkur IBA cafeteria menu.
 * Staff replace them from the dashboard. Users and orders are never touched.
 *
 *   npm run seed            add missing categories/foods (safe to re-run)
 *   npm run seed -- --reset remove previously seeded SAMPLE foods first, then re-add
 */
const mongoose = require('mongoose');
const env = require('../config/env');
const Category = require('../models/Category');
const FoodItem = require('../models/FoodItem');
const Settings = require('../models/Settings');

const categories = [
  { name: 'Breakfast', description: 'Morning favourites', sortOrder: 1 },
  { name: 'Fast Food', description: 'Burgers, rolls and more', sortOrder: 2 },
  { name: 'Lunch', description: 'Hearty meals', sortOrder: 3 },
  { name: 'Snacks', description: 'Quick bites between classes', sortOrder: 4 },
  { name: 'Drinks', description: 'Hot and cold beverages', sortOrder: 5 },
  { name: 'Other', description: 'Everything else', sortOrder: 6 },
];

// price = sample PKR placeholder
const foods = [
  ['Breakfast', 'Paratha with Omelette', 'Fresh paratha served with a masala omelette.', 250, 12, true],
  ['Breakfast', 'Halwa Puri', 'Classic puri with halwa and chana.', 300, 10, false],
  ['Fast Food', 'Zinger Burger', 'Crispy chicken fillet with lettuce and sauce.', 450, 12, true],
  ['Fast Food', 'Chicken Shawarma', 'Grilled chicken wrap with garlic sauce.', 280, 8, true],
  ['Fast Food', 'French Fries', 'Crispy salted fries.', 180, 8, false],
  ['Lunch', 'Chicken Biryani', 'Aromatic rice with spiced chicken.', 350, 10, true],
  ['Lunch', 'Chicken Karahi with Roti', 'Karahi served with two rotis.', 500, 18, false],
  ['Snacks', 'Samosa (2 pcs)', 'Crispy vegetable samosas.', 80, 5, false],
  ['Snacks', 'Chicken Roll Paratha', 'Chicken tikka rolled in paratha.', 220, 10, false],
  ['Drinks', 'Mint Margarita', 'Cooling mint and lemon drink.', 150, 5, true],
  ['Drinks', 'Doodh Patti Chai', 'Hot milk tea.', 80, 5, false],
  ['Drinks', 'Cold Drink (345 ml)', 'Chilled soft drink.', 90, 2, false],
];

(async () => {
  try {
    await mongoose.connect(env.mongoUri);
    await Settings.getSettings();

    if (process.argv.includes('--reset')) {
      const r = await FoodItem.deleteMany({ isSample: true });
      console.log(`Removed ${r.deletedCount} previously seeded sample food items.`);
    }

    const catIds = {};
    for (const c of categories) {
      const doc = await Category.findOneAndUpdate({ name: c.name }, { $setOnInsert: c }, { upsert: true, new: true });
      catIds[c.name] = doc._id;
    }

    let added = 0;
    for (const [cat, name, description, price, prepTimeMinutes, isFeatured] of foods) {
      const exists = await FoodItem.exists({ name, category: catIds[cat] });
      if (exists) continue;
      await FoodItem.create({ name, description, price, prepTimeMinutes, isFeatured, category: catIds[cat], isSample: true });
      added += 1;
    }
    console.log(`Seed complete: ${categories.length} categories ensured, ${added} sample food items added.`);
    console.log('Reminder: sample prices are placeholders. Replace them with the real cafeteria menu.');
  } catch (err) {
    console.error('Seed failed:', err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
})();
