import { createApp } from './app.js';
import { connectDb } from './config/db.js';
import { config } from './config/env.js';
import { fillReceivedAt, repairDeadlines } from './services/receivedAt.js';

try {
  await connectDb(config.mongoUri);
  await fillReceivedAt();
  await repairDeadlines();
} catch (error) {
  console.error(`Could not connect to MongoDB. Is it running?\n${error.message}`);
  process.exit(1);
}

createApp().listen(config.port, config.host, (error) => {
  if (error) {
    console.error(`Could not start the server: ${error.message}`);
    process.exit(1);
  }
  console.log(`API listening on http://${config.host}:${config.port}`);
});
