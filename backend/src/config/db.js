const mongoose = require('mongoose');
const env = require('./env');

let connected = false;

async function connectDatabase() {
  mongoose.connection.on('connected', () => {
    connected = true;
    console.log('MongoDB connected');
  });

  mongoose.connection.on('disconnected', () => {
    connected = false;
    console.warn('MongoDB disconnected');
  });

  mongoose.connection.on('error', (err) => {
    console.error('MongoDB error:', err.message);
  });

  await mongoose.connect(env.mongoUri, { serverSelectionTimeoutMS: 10000 });
}

function isDatabaseConnected() {
  return connected && mongoose.connection.readyState === 1;
}

module.exports = { connectDatabase, isDatabaseConnected };
