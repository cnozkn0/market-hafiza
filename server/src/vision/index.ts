import { serverConfig } from '../config.js';
import { MockVisionAdapter } from './mockAdapter.js';
import { OpenAIVisionAdapter } from './openaiAdapter.js';
import type { VisionAdapter } from './types.js';

export function createVisionAdapter(): VisionAdapter {
  if (serverConfig.visionProvider === 'openai') {
    return new OpenAIVisionAdapter(serverConfig.openaiApiKey);
  }
  return new MockVisionAdapter();
}

export type { VisionAdapter };
