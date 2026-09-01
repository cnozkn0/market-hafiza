import 'dotenv/config';

function intEnv(name: string, fallback: number): number {
  const raw = Number(process.env[name] ?? fallback);
  if (!Number.isFinite(raw) || raw <= 0) return fallback;
  return Math.round(raw);
}

export type VisionProviderName = 'openai' | 'mock';

function readProvider(): VisionProviderName {
  const raw = (process.env.VISION_PROVIDER ?? 'mock').trim().toLowerCase();
  return raw === 'openai' ? 'openai' : 'mock';
}

export const serverConfig = {
  port: intEnv('PORT', 8787),
  /** Public bind — 0.0.0.0 so physical devices on LAN can reach the server. */
  host: process.env.HOST?.trim() || '0.0.0.0',
  visionProvider: readProvider(),
  openaiApiKey: process.env.OPENAI_API_KEY?.trim() || '',
  openaiModel: process.env.OPENAI_VISION_MODEL?.trim() || 'gpt-4o-mini',
  /** Max upload size (bytes). Default 8 MiB. */
  maxImageBytes: intEnv('MAX_IMAGE_BYTES', 8 * 1024 * 1024),
  /** Upstream AI call timeout. */
  visionTimeoutMs: intEnv('VISION_TIMEOUT_MS', 40000),
  /** Simple per-IP rate limit window. */
  rateLimitWindowMs: intEnv('RATE_LIMIT_WINDOW_MS', 60_000),
  rateLimitMax: intEnv('RATE_LIMIT_MAX', 20),
} as const;

export const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);
