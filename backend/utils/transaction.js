const mongoose = require('mongoose');
const env = require('../config/env');

// Runs fn(session) inside a MongoDB transaction (auto-retrying transient errors).
// With USE_TRANSACTIONS=false (local standalone mongod) it runs fn(null) without one.
async function runInTransaction(fn) {
  if (!env.useTransactions) return fn(null);
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await fn(session);
    });
    return result;
  } finally {
    session.endSession();
  }
}

module.exports = runInTransaction;
