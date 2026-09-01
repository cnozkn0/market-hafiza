import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';

import { serverConfig } from './config.js';
import { logSafe, sendError } from './errors.js';
import {
  handleMulterError,
  parseReceiptHandler,
  parseReceiptUpload,
} from './routes/parseReceipt.js';

const app = express();

app.disable('x-powered-by');
app.use(cors({ origin: true }));
app.use(express.json({ limit: '32kb' }));

app.get('/health', (_req, res) => {
  res.json({
    ok: true,
    provider: serverConfig.visionProvider,
  });
});

const parseLimiter = rateLimit({
  windowMs: serverConfig.rateLimitWindowMs,
  max: serverConfig.rateLimitMax,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    sendError(res, 'rate_limited');
  },
});

app.post(
  '/v1/parse-receipt',
  parseLimiter,
  (req, res, next) => {
    parseReceiptUpload(req, res, (err) => {
      handleMulterError(err, req, res, next);
    });
  },
  (req, res) => {
    void parseReceiptHandler(req, res);
  },
);

app.use((_req, res) => {
  res.status(404).json({ error: 'not_found', message: 'Not found.' });
});

app.use(
  (
    _err: unknown,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) => {
    sendError(res, 'server_error');
  },
);

app.listen(serverConfig.port, serverConfig.host, () => {
  logSafe('listening', {
    host: serverConfig.host,
    port: serverConfig.port,
    provider: serverConfig.visionProvider,
    maxImageBytes: serverConfig.maxImageBytes,
  });
});
