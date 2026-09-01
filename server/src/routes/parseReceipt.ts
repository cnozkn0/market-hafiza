import type { Request, Response } from 'express';
import multer from 'multer';

import { ALLOWED_MIME_TYPES, serverConfig } from '../config.js';
import { logSafe, sendError } from '../errors.js';
import { ParseValidationError, validateParsedReceipt } from '../validation.js';
import { createVisionAdapter } from '../vision/index.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: serverConfig.maxImageBytes, files: 1 },
});

export const parseReceiptUpload = upload.single('image');

const vision = createVisionAdapter();

function normalizeMime(raw?: string | null): string {
  const mime = (raw ?? '').trim().toLowerCase();
  if (mime === 'image/jpg') return 'image/jpeg';
  return mime;
}

export async function parseReceiptHandler(req: Request, res: Response): Promise<void> {
  const file = req.file;
  if (!file || !file.buffer?.length) {
    sendError(res, 'invalid_image');
    return;
  }

  const mimeType = normalizeMime(file.mimetype);
  if (!ALLOWED_MIME_TYPES.has(mimeType)) {
    logSafe('reject_mime', { mimeType });
    sendError(res, 'invalid_image');
    return;
  }

  // HEIC is not accepted server-side in MVP — convert on device if needed.
  if (mimeType.includes('heic') || mimeType.includes('heif')) {
    sendError(res, 'invalid_image');
    return;
  }

  if (file.size > serverConfig.maxImageBytes) {
    sendError(res, 'image_too_large');
    return;
  }

  try {
    logSafe('parse_start', {
      provider: vision.name,
      bytes: file.size,
      mimeType,
    });

    const raw = await vision.parseReceipt({
      bytes: file.buffer,
      mimeType,
    });

    const parsed = validateParsedReceipt(raw);

    logSafe('parse_ok', {
      provider: vision.name,
      itemCount: parsed.items.length,
      adjustmentCount: parsed.adjustments?.length ?? 0,
      warningCount: parsed.validationWarnings?.length ?? 0,
      hasMerchant: Boolean(parsed.merchant),
      hasTotal: parsed.total != null,
    });

    // Buffers are GC'd with the request — nothing persisted to disk.
    res.status(200).json(parsed);
  } catch (error) {
    if (error instanceof ParseValidationError) {
      logSafe('parse_invalid_schema', { provider: vision.name });
      sendError(res, 'parse_failed');
      return;
    }

    if (error instanceof Error && error.name === 'AbortError') {
      logSafe('parse_timeout', { provider: vision.name });
      sendError(res, 'parse_failed');
      return;
    }

    logSafe('parse_error', {
      provider: vision.name,
      name: error instanceof Error ? error.name : 'unknown',
    });
    sendError(res, 'server_error');
  }
}

/** Multer error mapper for size / unexpected field issues. */
export function handleMulterError(
  error: unknown,
  _req: Request,
  res: Response,
  next: (err?: unknown) => void,
): void {
  if (!error) {
    next();
    return;
  }

  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      sendError(res, 'image_too_large');
      return;
    }
    sendError(res, 'invalid_image');
    return;
  }

  next(error);
}
