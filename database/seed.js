// Convenience entry point: `node database/seed.js` runs the backend seed script.
// Run `npm install` inside /backend first and make sure backend/.env exists.
process.chdir(require('path').join(__dirname, '..', 'backend'));
require('../backend/scripts/seed.js');
