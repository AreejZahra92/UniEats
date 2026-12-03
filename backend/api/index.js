const connectDB = require('../config/db');
const Settings = require('../models/Settings');
const app = require('../app');

let ready;

module.exports = async (req, res) => {
  try {
    if (!ready) ready = connectDB().then(() => Settings.getSettings());
    await ready;
  } catch (err) {
    ready = null;
    return res.status(500).json({ success: false, message: 'Database connection failed' });
  }
  return app(req, res);
};
