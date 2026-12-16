import cors from 'cors';
import express from 'express';
import { config } from './config/env.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { localOnly } from './middleware/localOnly.js';
import mailRoutes from './routes/mailRoutes.js';
import watchRoutes from './routes/watchRoutes.js';

export function createApp() {
  const app = express();

  app.use(localOnly);
  app.use(cors({ origin: config.clientOrigin }));
  app.use(express.json({ limit: '200kb' }));

  app.use('/api/mails', mailRoutes);
  app.use('/api/watches', watchRoutes);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
