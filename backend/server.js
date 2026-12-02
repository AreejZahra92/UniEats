require('dns').setServers(['8.8.8.8', '1.1.1.1']);
const env = require('./config/env');
const connectDB = require('./config/db');
const app = require('./app');
const Settings = require('./models/Settings');

(async () => {
  try {
    await connectDB();
    await Settings.getSettings(); // make sure default cafeteria settings exist
    app.listen(env.port, () => console.log(`UniEats API running on port ${env.port} (${env.nodeEnv})`));
  } catch (err) {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  }
})();

process.on('unhandledRejection', (err) => {
  console.error('Unhandled rejection:', err);
});
