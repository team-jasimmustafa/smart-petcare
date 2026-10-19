const env = require('./src/config/env');
const app = require('./src/app');
const { connectDatabase } = require('./src/config/db');
const { ensureDefaultGuidance } = require('./src/services/seedGuidance');
const {
  startReminderDispatcher,
  stopReminderDispatcher,
} = require('./src/services/reminderDispatcher');

async function start() {
  await connectDatabase();
  await ensureDefaultGuidance();

  const server = app.listen(env.port, () => {
    console.log(`Server running on port ${env.port} (${env.nodeEnv})`);
    startReminderDispatcher();
  });

  const shutdown = (signal) => {
    console.log(`${signal} received, shutting down`);
    stopReminderDispatcher();
    server.close(() => process.exit(0));
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

start().catch((error) => {
  console.error('Failed to start server:', error.message);
  process.exit(1);
});
