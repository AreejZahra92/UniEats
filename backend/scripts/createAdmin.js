/**
 * Secure one-time admin bootstrap.
 *   - Reads ADMIN_NAME / ADMIN_EMAIL / ADMIN_PASSWORD from the environment, OR
 *   - prompts in the terminal (password input is hidden).
 * No password ever lives in source code. Run: npm run create-admin
 */
const readline = require('readline');
const mongoose = require('mongoose');
const env = require('../config/env');
const User = require('../models/User');

function ask(question, { hidden = false } = {}) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (hidden) {
      rl._writeToOutput = (str) => { if (str.includes(question)) process.stdout.write(str); };
    }
    rl.question(question, (answer) => {
      rl.close();
      if (hidden) process.stdout.write('\n');
      resolve(answer.trim());
    });
  });
}

(async () => {
  try {
    const fullName = process.env.ADMIN_NAME || (await ask('Admin full name: '));
    const email = (process.env.ADMIN_EMAIL || (await ask('Admin email: '))).toLowerCase();
    const password = process.env.ADMIN_PASSWORD || (await ask('Admin password (min 12 chars): ', { hidden: true }));

    if (!fullName || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw new Error('A name and a valid email are required.');
    if (password.length < 12 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      throw new Error('Admin password must be at least 12 characters and contain letters and numbers.');
    }

    await mongoose.connect(env.mongoUri);
    if (await User.exists({ email })) throw new Error(`A user with email ${email} already exists. Nothing was changed.`);

    await User.create({ fullName, email, role: 'admin', passwordHash: await User.hashPassword(password) });
    console.log(`\nAdmin account created for ${email}.`);
    console.log('Remove ADMIN_* variables from your environment now, and log in through the website.');
  } catch (err) {
    console.error(`\nFailed: ${err.message}`);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
})();
