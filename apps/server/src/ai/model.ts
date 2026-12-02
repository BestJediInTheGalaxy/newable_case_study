import { createOpenAICompatible } from '@ai-sdk/openai-compatible';
import { config } from '../config.js';

const nebius = createOpenAICompatible({
  name: 'nebius',
  baseURL: config.NEBIUS_BASE_URL,
  apiKey: config.NEBIUS_API_KEY,
});

export const chatModel = (modelId = config.NEBIUS_MODEL) => nebius(modelId);
