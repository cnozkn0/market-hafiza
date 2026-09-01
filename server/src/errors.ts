import type { Response } from 'express';

export type PublicErrorCode =
  | 'invalid_image'
  | 'image_too_large'
  | 'parse_failed'
  | 'rate_limited'
  | 'server_error';

const STATUS: Record<PublicErrorCode, number> = {
  invalid_image: 400,
  image_too_large: 413,
  parse_failed: 422,
  rate_limited: 429,
  server_error: 500,
};

const SAFE_MESSAGE: Record<PublicErrorCode, string> = {
  invalid_image: 'Invalid or unsupported image.',
  image_too_large: 'Image too large.',
  parse_failed: 'Receipt could not be parsed.',
  rate_limited: 'Too many requests. Try again later.',
  server_error: 'Server error.',
};

export function sendError(res: Response, code: PublicErrorCode): void {
  res.status(STATUS[code]).json({
    error: code,
    message: SAFE_MESSAGE[code],
  });
}

/** Log operational detail without dumping image bytes or full receipt payloads. */
export function logSafe(event: string, detail?: Record<string, unknown>): void {
  if (process.env.NODE_ENV === 'production' && process.env.SERVER_DEBUG !== '1') {
    console.info(JSON.stringify({ event, ...sanitize(detail) }));
    return;
  }
  console.info(`[server] ${event}`, sanitize(detail) ?? '');
}

function sanitize(detail?: Record<string, unknown>): Record<string, unknown> | undefined {
  if (!detail) return undefined;
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(detail)) {
    if (/image|buffer|base64|receipt|items|body/i.test(key)) {
      out[key] = '[redacted]';
      continue;
    }
    if (typeof value === 'string' && value.length > 200) {
      out[key] = `${value.slice(0, 200)}…`;
      continue;
    }
    out[key] = value;
  }
  return out;
}
