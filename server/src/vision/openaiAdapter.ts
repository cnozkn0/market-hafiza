import { RECEIPT_JSON_SCHEMA, RECEIPT_SYSTEM_PROMPT } from '../parsing/index.js';
import { serverConfig } from '../config.js';
import type { VisionAdapter, VisionInput } from './types.js';

/**
 * OpenAI Chat Completions vision adapter.
 * API key stays on the server only. Schema/prompt are shared across providers.
 */
export class OpenAIVisionAdapter implements VisionAdapter {
  readonly name = 'openai';

  constructor(
    private readonly apiKey: string,
    private readonly model: string = serverConfig.openaiModel,
    private readonly timeoutMs: number = serverConfig.visionTimeoutMs,
  ) {}

  async parseReceipt(input: VisionInput): Promise<unknown> {
    if (!this.apiKey) {
      throw new Error('OPENAI_API_KEY is not configured');
    }

    const dataUrl = `data:${input.mimeType};base64,${input.bytes.toString('base64')}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        signal: controller.signal,
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: this.model,
          temperature: 0,
          response_format: {
            type: 'json_schema',
            json_schema: {
              name: 'parsed_receipt',
              strict: true,
              schema: RECEIPT_JSON_SCHEMA,
            },
          },
          messages: [
            { role: 'system', content: RECEIPT_SYSTEM_PROMPT },
            {
              role: 'user',
              content: [
                {
                  type: 'text',
                  text: 'Extract the receipt fields into the JSON schema. Numbers must be JSON numbers (Turkish comma decimals already converted).',
                },
                {
                  type: 'image_url',
                  image_url: { url: dataUrl, detail: 'high' },
                },
              ],
            },
          ],
        }),
      });

      const text = await response.text();
      if (!response.ok) {
        throw new Error(`OpenAI HTTP ${response.status}`);
      }

      let payload: {
        choices?: Array<{ message?: { content?: string | null } }>;
      };
      try {
        payload = JSON.parse(text) as typeof payload;
      } catch {
        throw new Error('OpenAI returned non-JSON envelope');
      }

      const content = payload.choices?.[0]?.message?.content;
      if (!content || typeof content !== 'string') {
        throw new Error('OpenAI returned empty content');
      }

      try {
        return JSON.parse(content) as unknown;
      } catch {
        throw new Error('OpenAI content was not valid JSON');
      }
    } finally {
      clearTimeout(timer);
    }
  }
}
