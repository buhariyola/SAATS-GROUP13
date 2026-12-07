import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import swaggerUi from 'swagger-ui-express';
import { authRouter } from './routes/auth';
import { academicRouter } from './routes/academic';
import { adminRouter } from './routes/admin';
import { extendedRouter } from './routes/extended';
import { swaggerSpec } from './swagger';
import { startReminders } from './jobs/reminders';

export const app = express();
// Render and Netlify forward requests through a proxy. Trust one hop so rate limits and audit IPs refer to the client.
app.set('trust proxy', 1);

app.disable('x-powered-by');
// CSP is disabled only so Swagger UI's inline scripts load. The API returns JSON, and the React app sets its own headers via nginx.
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({ origin: (process.env.CORS_ORIGIN ?? 'http://localhost:5173').split(','), credentials: false }));
app.use(express.json({ limit: '100kb' }));

app.use('/api/auth', rateLimit({ windowMs: 15 * 60 * 1000, limit: 300, standardHeaders: true, legacyHeaders: false, skip: () => process.env.NODE_ENV === 'test' }), authRouter);
app.use('/api', academicRouter);
app.use('/api', extendedRouter);
app.use('/api/admin', adminRouter);
app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
app.get('/api/health', (_req, res) => res.json({ ok: true, service: 'saats-api' }));

app.use((_req, res) => res.status(404).json({ error: 'Not found' }));

// Error handler: map database and parser errors to clean responses without leaking internals.
app.use((err: any, _req: any, res: any, _next: any) => {
  if (err.code === '23505') return res.status(409).json({ error: 'Record already exists' });
  if (err.code === '23503') return res.status(400).json({ error: 'Referenced record does not exist' });
  // Bad input that reached the database: invalid text for a type, numeric overflow, length, check and not-null violations.
  if (['22P02', '22003', '22001', '23514', '23502', 'P0001'].includes(err.code)) {
    return res.status(400).json({ error: 'The request contains a value that is not allowed' });
  }
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Malformed JSON' });
  if (err.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ error: 'File too large (max 10MB)' });
  console.error(err);
  res.status(err.status ?? 500).json({ error: 'Internal server error' });
});

// Only start the server and background jobs when run directly, not when imported by tests.
if (process.env.NODE_ENV !== 'test') {
  const port = Number(process.env.PORT ?? 4000);
  app.listen(port, () => console.log(`SAATS API listening on :${port}  (docs: /api/docs)`));
  startReminders();
}
