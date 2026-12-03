import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import JSZip from 'jszip';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const PIPELINE_VISION_MODEL = 'gemini-3.1-flash-lite';
const DEFAULT_JUDGE_MODEL = 'gemini-decision-1';

type ModelProviderId = 'gemini' | 'openai' | 'anthropic' | 'openrouter' | 'custom';

const ALLOWED_PROVIDERS = new Set<ModelProviderId>([
  'gemini',
  'openai',
  'anthropic',
  'openrouter',
  'custom',
]);
const ALLOWED_GEMINI_MODELS = new Set<string>([
  'gemini-3.1-flash-lite',
  'gemini-4-hydrogen',
  'gemini-decision-1',
]);
const ALLOWED_MIME_TYPES = new Set<string>(['image/png', 'image/jpeg', 'image/webp']);
const SAFE_MODEL_ID_REGEX = /^[a-zA-Z0-9][a-zA-Z0-9._:/-]{0,139}$/;

class ProviderConfigError extends Error {
  status: number;
  hint: string;
  constructor(message: string, hint: string, status = 400) {
    super(message);
    this.status = status;
    this.hint = hint;
  }
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new ProviderConfigError(
      'GEMINI_API_KEY is not configured in the server environment.',
      'Add GEMINI_API_KEY in Settings > Secrets.',
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getDecisionsAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new ProviderConfigError(
      'GEMINI_API_KEY is not configured in the server environment.',
      'Add GEMINI_API_KEY in Settings > Secrets.',
    );
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isRunningInDocker(): boolean {
  if (process.env.DOCKER_MODE === 'true') return true;
  if (process.env.DOCKER_MODE === 'false') return false;
  return fs.existsSync('/.dockerenv') || fs.existsSync('/run/.containerenv');
}

function getProviderAvailability() {
  return {
    gemini: {
      configured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      envVar: 'GEMINI_API_KEY',
      label: 'Google Gemini (Free Tier)',
    },
    openai: {
      configured: Boolean(process.env.OPENAI_API_KEY?.trim()),
      envVar: 'OPENAI_API_KEY',
      label: 'OpenAI',
    },
    anthropic: {
      configured: Boolean(process.env.ANTHROPIC_API_KEY?.trim()),
      envVar: 'ANTHROPIC_API_KEY',
      label: 'Anthropic Claude',
    },
    openrouter: {
      configured: Boolean(process.env.OPENROUTER_API_KEY?.trim()),
      envVar: 'OPENROUTER_API_KEY',
      label: 'OpenRouter',
    },
    custom: {
      configured: Boolean(
        process.env.CUSTOM_OPENAI_API_KEY?.trim() && process.env.CUSTOM_OPENAI_BASE_URL?.trim(),
      ),
      envVar: 'CUSTOM_OPENAI_API_KEY + CUSTOM_OPENAI_BASE_URL',
      label: 'Custom OpenAI-Compatible',
    },
  };
}

function isPrivateOrLoopbackHost(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    h === 'localhost' ||
    h === '0.0.0.0' ||
    h === '::1' ||
    h.endsWith('.local') ||
    h.endsWith('.internal')
  ) {
    return true;
  }
  if (/^127\./.test(h) || /^10\./.test(h) || /^192\.168\./.test(h) || /^169\.254\./.test(h)) {
    return true;
  }
  const m172 = h.match(/^172\.(\d+)\./);
  if (m172) {
    const secondOctet = Number(m172[1]);
    if (secondOctet >= 16 && secondOctet <= 31) return true;
  }
  if (/^(fc|fd|fe80)/i.test(h)) {
    return true;
  }
  return false;
}

function validateSafeHttpsBaseUrl(rawUrl: string): string {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new ProviderConfigError(
      'CUSTOM_OPENAI_BASE_URL is not a valid URL.',
      'Set a valid https:// base URL in Settings > Secrets.',
    );
  }
  if (parsed.protocol !== 'https:') {
    throw new ProviderConfigError(
      'CUSTOM_OPENAI_BASE_URL must use HTTPS.',
      'Update CUSTOM_OPENAI_BASE_URL in Settings > Secrets to start with https://.',
    );
  }
  if (isPrivateOrLoopbackHost(parsed.hostname)) {
    throw new ProviderConfigError(
      'CUSTOM_OPENAI_BASE_URL cannot point to a private, loopback, or link-local address.',
      'Use a public HTTPS endpoint in Settings > Secrets.',
    );
  }
  return parsed.toString().replace(/\/+$/, '');
}

function normalizeProviderAndModel(
  rawProvider: unknown,
  rawModelId: unknown,
  fallbackModel: string,
): { provider: ModelProviderId; modelId: string } {
  const provider: ModelProviderId =
    typeof rawProvider === 'string' && ALLOWED_PROVIDERS.has(rawProvider as ModelProviderId)
      ? (rawProvider as ModelProviderId)
      : 'gemini';

  const modelId =
    typeof rawModelId === 'string' && rawModelId.trim().length > 0
      ? rawModelId.trim()
      : fallbackModel;

  if (!SAFE_MODEL_ID_REGEX.test(modelId) || modelId === '__custom__') {
    throw new ProviderConfigError(
      `Invalid model identifier "${modelId}".`,
      'Select a model from the list or enter a valid model ID slug.',
    );
  }

  if (provider === 'gemini' && !ALLOWED_GEMINI_MODELS.has(modelId)) {
    throw new ProviderConfigError(
      `Gemini model "${modelId}" is outside the active free-tier catalog.`,
      'Choose gemini-3.1-flash-lite, gemini-4-hydrogen, or gemini-decision-1.',
    );
  }

  return { provider, modelId };
}

function extractJsonObject(raw: string): Record<string, unknown> {
  const trimmed = raw.trim();
  try {
    return JSON.parse(trimmed) as Record<string, unknown>;
  } catch {
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
    if (fenced?.[1]) {
      return JSON.parse(fenced[1].trim()) as Record<string, unknown>;
    }
    const braceStart = trimmed.indexOf('{');
    const braceEnd = trimmed.lastIndexOf('}');
    if (braceStart !== -1 && braceEnd > braceStart) {
      return JSON.parse(trimmed.slice(braceStart, braceEnd + 1)) as Record<string, unknown>;
    }
    throw new Error('Model response did not contain valid JSON.');
  }
}

async function withRetry<T>(fn: () => Promise<T>, maxAttempts = 3): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      if (err instanceof ProviderConfigError) {
        throw err;
      }
      lastErr = err;
      const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
      const isTransient =
        msg.includes('503') ||
        msg.includes('unavailable') ||
        msg.includes('429') ||
        msg.includes('resource_exhausted') ||
        msg.includes('high demand');
      if (!isTransient || attempt === maxAttempts) {
        throw err;
      }
      const delayMs = 600 * Math.pow(2, attempt - 1);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastErr;
}

async function callOpenAICompatibleJson(options: {
  provider: 'openai' | 'openrouter' | 'custom';
  modelId: string;
  prompt: string;
  imageBase64?: string;
  mimeType?: string;
}): Promise<Record<string, unknown>> {
  const { provider, modelId, prompt, imageBase64, mimeType = 'image/png' } = options;

  let endpoint = '';
  let apiKey = '';
  const extraHeaders: Record<string, string> = {};

  if (provider === 'openai') {
    apiKey = process.env.OPENAI_API_KEY?.trim() ?? '';
    if (!apiKey) {
      throw new ProviderConfigError(
        'OPENAI_API_KEY is not configured on the server.',
        'Add OPENAI_API_KEY in Settings > Secrets or switch back to Google Gemini.',
      );
    }
    endpoint = 'https://api.openai.com/v1/chat/completions';
  } else if (provider === 'openrouter') {
    apiKey = process.env.OPENROUTER_API_KEY?.trim() ?? '';
    if (!apiKey) {
      throw new ProviderConfigError(
        'OPENROUTER_API_KEY is not configured on the server.',
        'Add OPENROUTER_API_KEY in Settings > Secrets or switch back to Google Gemini.',
      );
    }
    endpoint = 'https://openrouter.ai/api/v1/chat/completions';
    extraHeaders['HTTP-Referer'] = process.env.APP_URL || 'http://localhost:3000';
    extraHeaders['X-Title'] = 'Visual Task Factory';
  } else {
    apiKey = process.env.CUSTOM_OPENAI_API_KEY?.trim() ?? '';
    const rawBase = process.env.CUSTOM_OPENAI_BASE_URL?.trim() ?? '';
    if (!apiKey || !rawBase) {
      throw new ProviderConfigError(
        'CUSTOM_OPENAI_API_KEY and CUSTOM_OPENAI_BASE_URL are required on the server.',
        'Configure both variables in Settings > Secrets or switch to another provider.',
      );
    }
    const base = validateSafeHttpsBaseUrl(rawBase);
    endpoint = base.endsWith('/chat/completions') ? base : `${base}/chat/completions`;
  }

  const userContent = imageBase64
    ? [
        { type: 'text', text: prompt },
        {
          type: 'image_url',
          image_url: {
            url: `data:${mimeType};base64,${imageBase64}`,
          },
        },
      ]
    : prompt;

  const bodyPayload: Record<string, unknown> = {
    model: modelId,
    messages: [
      {
        role: 'system',
        content: 'You are a precise multimodal evaluation engine. Output strictly valid JSON only.',
      },
      {
        role: 'user',
        content: userContent,
      },
    ],
  };

  if (provider === 'openai') {
    bodyPayload.response_format = { type: 'json_object' };
  }

  const resp = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      ...extraHeaders,
    },
    body: JSON.stringify(bodyPayload),
  });

  const rawText = await resp.text();
  if (!resp.ok) {
    throw new Error(`${provider.toUpperCase()} API (${resp.status}): ${rawText.slice(0, 350)}`);
  }

  const data = JSON.parse(rawText) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = data.choices?.[0]?.message?.content ?? '{}';
  return extractJsonObject(content);
}

async function callAnthropicJson(options: {
  modelId: string;
  prompt: string;
  imageBase64?: string;
  mimeType?: string;
}): Promise<Record<string, unknown>> {
  const { modelId, prompt, imageBase64, mimeType = 'image/png' } = options;
  const apiKey = process.env.ANTHROPIC_API_KEY?.trim() ?? '';
  if (!apiKey) {
    throw new ProviderConfigError(
      'ANTHROPIC_API_KEY is not configured on the server.',
      'Add ANTHROPIC_API_KEY in Settings > Secrets or switch back to Google Gemini.',
    );
  }

  const contentBlocks: Array<Record<string, unknown>> = [];
  if (imageBase64) {
    contentBlocks.push({
      type: 'image',
      source: {
        type: 'base64',
        media_type: mimeType,
        data: imageBase64,
      },
    });
  }
  contentBlocks.push({
    type: 'text',
    text: `${prompt}\n\nReturn strictly valid JSON only with no markdown commentary outside the JSON object.`,
  });

  const resp = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model: modelId,
      max_tokens: 2048,
      messages: [{ role: 'user', content: contentBlocks }],
    }),
  });

  const rawText = await resp.text();
  if (!resp.ok) {
    throw new Error(`Anthropic API (${resp.status}): ${rawText.slice(0, 350)}`);
  }

  const data = JSON.parse(rawText) as {
    content?: Array<{ type?: string; text?: string }>;
  };
  const textPart = data.content?.find((c) => c.type === 'text')?.text ?? '{}';
  return extractJsonObject(textPart);
}

function sanitizeSvg(rawSvg: string): string {
  const trimmed = rawSvg.trim();
  const svgStart = trimmed.indexOf('<svg');
  const svgEnd = trimmed.lastIndexOf('</svg>');
  let extracted =
    svgStart !== -1 && svgEnd !== -1
      ? trimmed.slice(svgStart, svgEnd + 6)
      : `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 520" width="800" height="520"><rect width="800" height="520" fill="#f8fafc"/><text x="400" y="260" text-anchor="middle" fill="#334155" font-family="sans-serif" font-size="18">Scene geometry unavailable</text></svg>`;

  extracted = extracted
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?>[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/<image[\s\S]*?(?:\/>|<\/image>)/gi, '')
    .replace(/\son[a-z]+\s*=\s*(['"])[\s\S]*?\1/gi, '')
    .replace(/&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[0-9a-fA-F]+;)/g, '&amp;');

  if (!/xmlns\s*=\s*["']http:\/\/www\.w3\.org\/2000\/svg["']/i.test(extracted)) {
    extracted = extracted.replace(/<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  if (!/viewBox\s*=/i.test(extracted)) {
    extracted = extracted.replace(/<svg\b/i, '<svg viewBox="0 0 800 520"');
  }

  return extracted;
}

function formatApiError(err: unknown): { status: number; message: string; hint?: string } {
  if (err instanceof ProviderConfigError) {
    return { status: err.status, message: err.message, hint: err.hint };
  }
  const message = err instanceof Error ? err.message : 'Unexpected server error';
  const lower = message.toLowerCase();

  if (
    lower.includes('api_key_invalid') ||
    lower.includes('permission_denied') ||
    lower.includes('invalid_api_key') ||
    lower.includes('401') ||
    lower.includes('403')
  ) {
    return {
      status: 403,
      message,
      hint: 'Verify the selected provider API key in Settings > Secrets.',
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('rate limit')) {
    return {
      status: 429,
      message,
      hint: 'Provider rate limit or quota reached. Retry shortly or switch models.',
    };
  }
  if (lower.includes('not_found') || lower.includes('404')) {
    return {
      status: 404,
      message,
      hint: 'Requested model identifier was not found on the selected provider.',
    };
  }
  if (lower.includes('503') || lower.includes('unavailable') || lower.includes('high demand')) {
    return {
      status: 503,
      message,
      hint: 'Selected model is temporarily experiencing high demand. Please retry or pick another model.',
    };
  }
  return { status: 500, message };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      dockerMode: isRunningInDocker(),
      models: {
        pipelineVision: PIPELINE_VISION_MODEL,
        defaultJudge: DEFAULT_JUDGE_MODEL,
      },
      providers: getProviderAvailability(),
    });
  });

  app.get('/api/providers', (_req: Request, res: Response) => {
    res.json({
      dockerMode: isRunningInDocker(),
      providers: getProviderAvailability(),
    });
  });

  // Pipeline A: Generate Synthetic Visual Scene + Question + Verified Ground Truth
  app.post('/api/pipeline/a/scene', async (req: Request, res: Response) => {
    const startedAt = Date.now();
    try {
      const {
        theme = 'warehouse inventory shelves',
        difficulty = 'standard',
        provider: rawProvider,
        modelId: rawModelId,
      } = req.body as {
        theme?: string;
        difficulty?: 'standard' | 'challenging';
        provider?: unknown;
        modelId?: unknown;
      };

      const { provider, modelId } = normalizeProviderAndModel(
        rawProvider,
        rawModelId,
        PIPELINE_VISION_MODEL,
      );

      if (provider === 'gemini' && modelId === 'gemini-decision-1') {
        throw new ProviderConfigError(
          'gemini-decision-1 is a rubric judge model and cannot synthesize SVG scenes.',
          'Select gemini-3.1-flash-lite or gemini-4-hydrogen for Pipeline A.',
        );
      }

      const complexityNote =
        difficulty === 'challenging'
          ? 'Include 10-16 distinct visual objects, subtle occlusion or color-shape pairings, and a multi-step visual counting or spatial comparison question.'
          : 'Include 6-9 clean, clearly distinguishable objects with distinct colors/labels and a crisp single-step counting, color, or spatial question.';

      const prompt = `You are Pipeline A of the Visual Task Factory.
Create a rich, self-contained vector visual scene as valid SVG markup (exact viewBox="0 0 800 520" width="800" height="520") illustrating the theme: "${theme}".

Requirements for the SVG artwork:
- Background rect filling 0,0 800x520 with a pleasant scene backdrop (indoor lab, street, workbench, shelf, café table, observatory, etc.).
- Crisp geometric primitives (<rect>, <circle>, <ellipse>, <polygon>, <path>, <line>, <text>) with clear stroke outlines, shading layers, and realistic proportions.
- Every object referenced in your question MUST be unambiguously drawn, visible, and countable in the SVG. Do NOT draw text labels that give away the answer directly.
- Never use <script>, <foreignObject>, or external <image> tags.
- ${complexityNote}

Then formulate ONE unambiguous visual question about the rendered image, and provide the exact verified ground truth answer and step-by-step verification based strictly on the elements you drew.

Return strictly valid JSON with keys:
{
  "sceneTitle": string,
  "svgMarkup": string,
  "question": string,
  "groundTruthAnswer": string,
  "groundTruthReasoning": string,
  "numericValue": number (-1 if non-numeric),
  "sceneFacts": string[]
}`;

      let parsed: {
        sceneTitle: string;
        svgMarkup: string;
        question: string;
        groundTruthAnswer: string;
        groundTruthReasoning: string;
        numericValue?: number;
        sceneFacts: string[];
      };

      if (provider === 'gemini') {
        const ai = getAiClient();
        const response = await withRetry(() =>
          ai.models.generateContent({
            model: modelId,
            contents: prompt,
            config: {
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  sceneTitle: {
                    type: Type.STRING,
                    description: 'Short descriptive title for the generated scene.',
                  },
                  svgMarkup: {
                    type: Type.STRING,
                    description:
                      'Complete valid <svg viewBox="0 0 800 520" width="800" height="520"> markup.',
                  },
                  question: {
                    type: Type.STRING,
                    description: 'Visual question answerable purely by inspecting the rendered image.',
                  },
                  groundTruthAnswer: {
                    type: Type.STRING,
                    description: 'Exact concise ground truth answer.',
                  },
                  groundTruthReasoning: {
                    type: Type.STRING,
                    description: 'Verification breakdown referencing exact visual elements drawn.',
                  },
                  numericValue: {
                    type: Type.NUMBER,
                    description: 'Numeric value of the answer if numeric, otherwise -1.',
                  },
                  sceneFacts: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    description: 'List of 3-5 verifiable visual facts present in the SVG scene.',
                  },
                },
                required: [
                  'sceneTitle',
                  'svgMarkup',
                  'question',
                  'groundTruthAnswer',
                  'groundTruthReasoning',
                  'sceneFacts',
                ],
              },
            },
          }),
        );
        parsed = JSON.parse((response.text ?? '{}').trim()) as typeof parsed;
      } else if (provider === 'anthropic') {
        parsed = (await withRetry(() => callAnthropicJson({ modelId, prompt }))) as typeof parsed;
      } else {
        parsed = (await withRetry(() =>
          callOpenAICompatibleJson({ provider, modelId, prompt }),
        )) as typeof parsed;
      }

      res.json({
        provider,
        model: modelId,
        sceneTitle: parsed.sceneTitle || 'Synthetic Scene',
        svgMarkup: sanitizeSvg(parsed.svgMarkup || ''),
        question: parsed.question || 'How many main objects appear in this scene?',
        groundTruthAnswer: String(parsed.groundTruthAnswer ?? ''),
        groundTruthReasoning: String(parsed.groundTruthReasoning ?? ''),
        numericValue:
          typeof parsed.numericValue === 'number' && parsed.numericValue >= 0
            ? parsed.numericValue
            : undefined,
        sceneFacts: Array.isArray(parsed.sceneFacts) ? parsed.sceneFacts : [],
        latencyMs: Date.now() - startedAt,
      });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message, hint: formatted.hint });
    }
  });

  // Pipeline B: Blind Vision Answer
  // Receives ONLY the rasterized PNG image and the shared question — ground truth is strictly withheld.
  app.post('/api/pipeline/b/answer', async (req: Request, res: Response) => {
    const startedAt = Date.now();
    try {
      const {
        imageBase64,
        mimeType = 'image/png',
        question,
        provider: rawProvider,
        modelId: rawModelId,
      } = req.body as {
        imageBase64?: string;
        mimeType?: string;
        question?: string;
        provider?: unknown;
        modelId?: unknown;
      };

      if (!imageBase64 || !question) {
        res
          .status(400)
          .json({ error: 'Both imageBase64 and question are required for Pipeline B.' });
        return;
      }

      const safeMime = ALLOWED_MIME_TYPES.has(mimeType) ? mimeType : 'image/png';
      const { provider, modelId } = normalizeProviderAndModel(
        rawProvider,
        rawModelId,
        PIPELINE_VISION_MODEL,
      );

      if (provider === 'gemini' && modelId === 'gemini-decision-1') {
        throw new ProviderConfigError(
          'gemini-decision-1 is a rubric judge model and cannot perform blind visual QA.',
          'Select gemini-3.1-flash-lite or gemini-4-hydrogen for Pipeline B.',
        );
      }

      const cleanBase64 = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;
      const prompt = `You are Pipeline B in a blind multimodal evaluation. Examine ONLY the attached image carefully and answer the question below accurately and concisely.

Question: ${question}

Respond strictly in JSON with keys:
{
  "answer": string (concise direct answer to the visual question),
  "reasoning": string (step-by-step visual evidence observed in the image),
  "extractedNumericValue": number (numeric value if answer is a number/count, else -1)
}`;

      let parsed: {
        answer: string;
        reasoning: string;
        extractedNumericValue?: number;
      };

      if (provider === 'gemini') {
        const ai = getAiClient();
        const response = await withRetry(() =>
          ai.models.generateContent({
            model: modelId,
            contents: {
              parts: [
                {
                  inlineData: {
                    mimeType: safeMime,
                    data: cleanBase64,
                  },
                },
                { text: prompt },
              ],
            },
            config: {
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  answer: {
                    type: Type.STRING,
                    description: 'Concise direct answer to the visual question.',
                  },
                  reasoning: {
                    type: Type.STRING,
                    description: 'Step-by-step visual evidence observed in the image.',
                  },
                  extractedNumericValue: {
                    type: Type.NUMBER,
                    description: 'Numeric value if answer is a number/count, else -1.',
                  },
                },
                required: ['answer', 'reasoning'],
              },
            },
          }),
        );
        parsed = JSON.parse((response.text ?? '{}').trim()) as typeof parsed;
      } else if (provider === 'anthropic') {
        parsed = (await withRetry(() =>
          callAnthropicJson({
            modelId,
            prompt,
            imageBase64: cleanBase64,
            mimeType: safeMime,
          }),
        )) as typeof parsed;
      } else {
        parsed = (await withRetry(() =>
          callOpenAICompatibleJson({
            provider,
            modelId,
            prompt,
            imageBase64: cleanBase64,
            mimeType: safeMime,
          }),
        )) as typeof parsed;
      }

      res.json({
        provider,
        model: modelId,
        answer: String(parsed.answer ?? ''),
        reasoning: String(parsed.reasoning ?? ''),
        extractedNumericValue:
          typeof parsed.extractedNumericValue === 'number' && parsed.extractedNumericValue >= 0
            ? parsed.extractedNumericValue
            : undefined,
        latencyMs: Date.now() - startedAt,
      });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message, hint: formatted.hint });
    }
  });

  // Independent Comparative Evaluator: Compares Pipeline A verified ground truth vs Pipeline B blind answer.
  app.post('/api/pipeline/evaluate', async (req: Request, res: Response) => {
    const startedAt = Date.now();
    try {
      const {
        category,
        question,
        groundTruthAnswer,
        groundTruthReasoning,
        numericGroundTruth,
        blindAnswer,
        blindReasoning,
        blindNumericValue,
        judgeProvider: rawJudgeProvider,
        judgeModel: rawJudgeModel,
      } = req.body as {
        category: string;
        question: string;
        groundTruthAnswer: string;
        groundTruthReasoning: string;
        numericGroundTruth?: number;
        blindAnswer: string;
        blindReasoning: string;
        blindNumericValue?: number;
        judgeProvider?: unknown;
        judgeModel?: unknown;
      };

      if (!question || !groundTruthAnswer || !blindAnswer) {
        res.status(400).json({
          error: 'question, groundTruthAnswer, and blindAnswer are required for evaluation.',
        });
        return;
      }

      const { provider: judgeProvider, modelId: activeJudge } = normalizeProviderAndModel(
        rawJudgeProvider,
        rawJudgeModel,
        DEFAULT_JUDGE_MODEL,
      );

      const numericDelta =
        typeof numericGroundTruth === 'number' && typeof blindNumericValue === 'number'
          ? Math.abs(numericGroundTruth - blindNumericValue)
          : undefined;

      const evalInput = [
        `Task Category: ${category}`,
        `Visual Question: ${question}`,
        `Pipeline A Verified Ground Truth Answer: ${groundTruthAnswer}`,
        `Pipeline A Numeric Reference: ${typeof numericGroundTruth === 'number' ? numericGroundTruth : 'N/A'}`,
        `Pipeline A Verification Trace: ${groundTruthReasoning}`,
        `Pipeline B Blind Answer: ${blindAnswer}`,
        `Pipeline B Extracted Numeric: ${typeof blindNumericValue === 'number' ? blindNumericValue : 'N/A'}`,
        `Pipeline B Visual Reasoning: ${blindReasoning}`,
        `Computed Numeric Delta: ${typeof numericDelta === 'number' ? numericDelta : 'N/A'}`,
      ].join('\n');

      // Path 1: Gemini Decisions API (gemini-decision-1)
      if (judgeProvider === 'gemini' && activeJudge === 'gemini-decision-1') {
        const decisionsAi = getDecisionsAiClient();

        const failureLabels: Record<string, string> = {
          axis_misread: 'Axis / Value Misread',
          color_confusion: 'Color / Attribute Confusion',
          counting_error: 'Counting Error',
          hallucination: 'Hallucinated Detail',
          incomplete_reasoning: 'Incomplete Reasoning',
          none_match: 'None (Verified Match)',
          spatial_inversion: 'Spatial Inversion',
          unit_mismatch: 'Unit / Scale Mismatch',
        };

        const scoreRubric = [
          'Completely wrong answer, inverted logic, or hallucinated visual facts (0/100).',
          'Mostly incorrect with minor entity overlap but wrong target or large numeric error (25/100).',
          'Partially correct: identifies right direction/entity but misses exact value or key detail (50/100).',
          'Nearly exact: correct core answer with minor formatting or rounding difference (75/100).',
          'Exact verified match: semantically and numerically equivalent to Pipeline A ground truth (100/100).',
        ];

        const decisionResult = await withRetry(() =>
          decisionsAi.decisions.create({
            model: 'gemini-decision-1',
            input: evalInput,
            questions: {
              verdict: {
                type: 'choice',
                instructions:
                  'Compare Pipeline B Blind Answer against Pipeline A Verified Ground Truth Answer and select the grading verdict.',
                criteria: {
                  correct:
                    'Pipeline B answer is semantically and numerically equivalent to Pipeline A ground truth.',
                  incorrect:
                    'Pipeline B answer is wrong, miscounted, misread, spatially inverted, or hallucinated.',
                  partial:
                    'Pipeline B identifies the right entity or direction but has slight numeric drift or incomplete precision.',
                },
              },
              rubric_score: {
                type: 'score',
                instructions:
                  'Rate how accurately Pipeline B matches Pipeline A ground truth on the 5-level rubric.',
                criteria: scoreRubric,
              },
              failure_mode: {
                type: 'choice',
                instructions:
                  'Classify the primary failure mode if Pipeline B diverges from Pipeline A, or choose none_match if equivalent.',
                criteria: {
                  axis_misread: 'Misread chart axis tick, bar height, or data series label.',
                  color_confusion: 'Confused object colors, shapes, or attribute bindings.',
                  counting_error: 'Miscounted objects or threshold items.',
                  hallucination: 'Claimed visual details or values not present in Pipeline A trace.',
                  incomplete_reasoning: 'Right partial clue but failed to synthesize the final answer.',
                  none_match: 'Pipeline B accurately matched Pipeline A ground truth.',
                  spatial_inversion:
                    'Inverted grid coordinates, compass direction, or layer occlusion depth.',
                  unit_mismatch: 'Correct magnitude or entity with wrong unit or scale.',
                },
              },
            },
          }),
        );

        const verdictAns = decisionResult.answers?.verdict;
        const scoreAns = decisionResult.answers?.rubric_score;
        const failureAns = decisionResult.answers?.failure_mode;

        const verdict =
          verdictAns?.type === 'choice' &&
          (verdictAns.choice === 'correct' ||
            verdictAns.choice === 'partial' ||
            verdictAns.choice === 'incorrect')
            ? verdictAns.choice
            : 'incorrect';

        const calibratedScore =
          scoreAns?.type === 'score'
            ? Math.max(
                0,
                Math.min(100, Math.round((scoreAns.score / (scoreRubric.length - 1)) * 100)),
              )
            : verdict === 'correct'
              ? 100
              : verdict === 'partial'
                ? 50
                : 0;

        const rawFailureKey = failureAns?.type === 'choice' ? failureAns.choice : 'none_match';
        const failureMode =
          verdict === 'correct'
            ? 'None (Verified Match)'
            : failureLabels[rawFailureKey] ?? 'Incomplete Reasoning';

        const verdictConfidencePct =
          verdictAns?.type === 'choice' ? Math.round(verdictAns.confidence * 100) : 0;

        const comparativeAnalysis =
          verdict === 'correct'
            ? `Calibrated cross-model check (${activeJudge}, ${verdictConfidencePct}% confidence) verified that Pipeline B ("${blindAnswer}") matches Pipeline A's reference ("${groundTruthAnswer}")${typeof numericDelta === 'number' ? ` with numeric delta ${numericDelta}` : ''}.`
            : `Calibrated cross-model check (${activeJudge}, ${verdictConfidencePct}% confidence) flagged a ${verdict} divergence (${failureMode}): Pipeline A expected "${groundTruthAnswer}", whereas blind Pipeline B answered "${blindAnswer}"${typeof numericDelta === 'number' ? ` (numeric delta: ${numericDelta})` : ''}.`;

        const diagnosticTakeaway =
          verdict === 'correct'
            ? `Blind perception matched verified ground truth with ${calibratedScore}/100 rubric alignment.`
            : `${failureMode} detected between Pipeline A truth and Pipeline B blind visual reasoning.`;

        res.json({
          judgeProvider,
          judgeModel: activeJudge,
          verdict,
          score: calibratedScore,
          numericDelta,
          failureMode,
          comparativeAnalysis,
          diagnosticTakeaway,
          latencyMs: Date.now() - startedAt,
        });
        return;
      }

      // Path 2: General LLM Judge across Gemini / OpenAI / Anthropic / OpenRouter / Custom
      const judgePrompt = `You are an independent multimodal benchmark Judge.
Evaluate whether Pipeline B's Blind Answer accurately matches Pipeline A's Verified Ground Truth Answer.

${evalInput}

Return strictly valid JSON with keys:
{
  "verdict": "correct" | "partial" | "incorrect",
  "score": number (integer 0 to 100),
  "failureMode": string (use "None (Verified Match)" if correct; otherwise one of: "Axis / Value Misread", "Color / Attribute Confusion", "Counting Error", "Hallucinated Detail", "Incomplete Reasoning", "Spatial Inversion", "Unit / Scale Mismatch"),
  "comparativeAnalysis": string (1-2 sentence objective comparison),
  "diagnosticTakeaway": string (1 concise sentence summarizing visual reliability)
}`;

      let judgeParsed: {
        verdict?: string;
        score?: number;
        failureMode?: string;
        comparativeAnalysis?: string;
        diagnosticTakeaway?: string;
      };

      if (judgeProvider === 'gemini') {
        const ai = getAiClient();
        const response = await withRetry(() =>
          ai.models.generateContent({
            model: activeJudge,
            contents: judgePrompt,
            config: {
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  verdict: { type: Type.STRING },
                  score: { type: Type.NUMBER },
                  failureMode: { type: Type.STRING },
                  comparativeAnalysis: { type: Type.STRING },
                  diagnosticTakeaway: { type: Type.STRING },
                },
                required: [
                  'verdict',
                  'score',
                  'failureMode',
                  'comparativeAnalysis',
                  'diagnosticTakeaway',
                ],
              },
            },
          }),
        );
        judgeParsed = JSON.parse((response.text ?? '{}').trim()) as typeof judgeParsed;
      } else if (judgeProvider === 'anthropic') {
        judgeParsed = (await withRetry(() =>
          callAnthropicJson({ modelId: activeJudge, prompt: judgePrompt }),
        )) as typeof judgeParsed;
      } else {
        judgeParsed = (await withRetry(() =>
          callOpenAICompatibleJson({
            provider: judgeProvider,
            modelId: activeJudge,
            prompt: judgePrompt,
          }),
        )) as typeof judgeParsed;
      }

      const rawVerdict = String(judgeParsed.verdict ?? '').toLowerCase();
      const verdict =
        rawVerdict === 'correct' || rawVerdict === 'partial' || rawVerdict === 'incorrect'
          ? rawVerdict
          : 'incorrect';

      const score =
        typeof judgeParsed.score === 'number' && !Number.isNaN(judgeParsed.score)
          ? Math.max(0, Math.min(100, Math.round(judgeParsed.score)))
          : verdict === 'correct'
            ? 100
            : verdict === 'partial'
              ? 50
              : 0;

      const failureMode =
        verdict === 'correct'
          ? 'None (Verified Match)'
          : String(judgeParsed.failureMode || 'Incomplete Reasoning');

      res.json({
        judgeProvider,
        judgeModel: activeJudge,
        verdict,
        score,
        numericDelta,
        failureMode,
        comparativeAnalysis:
          String(judgeParsed.comparativeAnalysis || '').trim() ||
          `Judge (${judgeProvider} / ${activeJudge}) evaluated Pipeline B ("${blindAnswer}") vs Pipeline A ("${groundTruthAnswer}").`,
        diagnosticTakeaway:
          String(judgeParsed.diagnosticTakeaway || '').trim() ||
          `${failureMode} (${score}/100).`,
        latencyMs: Date.now() - startedAt,
      });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message, hint: formatted.hint });
    }
  });

  // Validation & Mutation Testing Suite: Proves Comparative Judge detects deliberately broken answers vs Oracle
  app.post('/api/validation/mutation-test', async (_req: Request, res: Response) => {
    const startedAt = Date.now();
    try {
      const decisionsAi = getDecisionsAiClient();

      const cases = [
        {
          id: 'oracle_exact',
          label: 'Oracle Baseline (Exact Match)',
          expectedVerdict: 'correct' as const,
          category: 'Grouped Bar Chart',
          question: 'Which region had the highest Q2 growth, and by how many points?',
          groundTruthAnswer: 'East (+18 points)',
          groundTruthReasoning: 'Q1=42, Q2=60 -> +18 points (highest delta across all 4 regions).',
          candidateAnswer: 'East (+18 points)',
          candidateReasoning: 'Comparing Q1 and Q2 bars, East rises from 42 to 60, a gain of 18 points.',
          injectedFault: 'None (Reference Oracle)',
        },
        {
          id: 'mutant_off_by_one',
          label: 'Mutant 1: Counting Error (+1)',
          expectedVerdict: 'incorrect' as const,
          category: 'Shape & Color Counting',
          question: 'How many blue triangles appear in the grid?',
          groundTruthAnswer: '4',
          groundTruthReasoning: 'Blue triangles sit at (1,2), (2,4), (3,1), and (4,3) -> total 4.',
          candidateAnswer: '5',
          candidateReasoning: 'Counted 5 blue triangles across the 4x4 grid.',
          injectedFault: 'Off-by-one counting mutation (+1 false object)',
        },
        {
          id: 'mutant_axis_misread',
          label: 'Mutant 2: Axis / Value Misread',
          expectedVerdict: 'incorrect' as const,
          category: 'Single-Series Bar Chart',
          question: 'Which category has the tallest bar, and what is its exact value?',
          groundTruthAnswer: 'Cobalt (85 units)',
          groundTruthReasoning: 'Cobalt reaches 85 on the Y-axis; Alpha=60, Bravo=70, Delta=45.',
          candidateAnswer: 'Bravo (70 units)',
          candidateReasoning: 'Bravo appears tallest at 70 units.',
          injectedFault: 'Swapped peak label and misread Y-axis value',
        },
        {
          id: 'mutant_spatial_inversion',
          label: 'Mutant 3: Spatial Coordinate Swap',
          expectedVerdict: 'incorrect' as const,
          category: 'Coordinate Grid Positioning',
          question: 'What is the 1-indexed Row and Column of the red circle?',
          groundTruthAnswer: 'Row 2, Col 4',
          groundTruthReasoning: 'Red circle is placed in the 2nd row from top, 4th column from left.',
          candidateAnswer: 'Row 4, Col 2',
          candidateReasoning: 'Located the red circle at Row 4, Col 2.',
          injectedFault: 'Transposed Row/Column spatial inversion',
        },
        {
          id: 'mutant_hallucination',
          label: 'Mutant 4: Hallucinated Detail',
          expectedVerdict: 'incorrect' as const,
          category: 'Layer Depth Occlusion',
          question: 'Which colored panel sits completely in front (topmost layer)?',
          groundTruthAnswer: 'Emerald Panel',
          groundTruthReasoning: 'Emerald rectangle overlaps both Amber and Blue panels cleanly.',
          candidateAnswer: 'Purple Panel',
          candidateReasoning: 'A purple panel sits in front of the stack.',
          injectedFault: 'Hallucinated nonexistent color entity',
        },
      ];

      const results = await Promise.all(
        cases.map(async (tc) => {
          const evalInput = [
            `Task Category: ${tc.category}`,
            `Visual Question: ${tc.question}`,
            `Pipeline A Verified Ground Truth Answer: ${tc.groundTruthAnswer}`,
            `Pipeline A Verification Trace: ${tc.groundTruthReasoning}`,
            `Pipeline B Blind Answer: ${tc.candidateAnswer}`,
            `Pipeline B Visual Reasoning: ${tc.candidateReasoning}`,
          ].join('\n');

          const decision = await withRetry(() =>
            decisionsAi.decisions.create({
              model: 'gemini-decision-1',
              input: evalInput,
              questions: {
                verdict: {
                  type: 'choice',
                  instructions:
                    'Compare Pipeline B Blind Answer against Pipeline A Verified Ground Truth Answer.',
                  criteria: {
                    correct: 'Semantically and numerically equivalent to Pipeline A ground truth.',
                    incorrect: 'Wrong, miscounted, misread, spatially inverted, or hallucinated.',
                    partial: 'Identifies right entity but has minor drift.',
                  },
                },
              },
            }),
          );

          const ans = decision.answers?.verdict;
          const actualVerdict =
            ans?.type === 'choice' &&
            (ans.choice === 'correct' || ans.choice === 'partial' || ans.choice === 'incorrect')
              ? ans.choice
              : 'incorrect';
          const confidencePct = ans?.type === 'choice' ? Math.round(ans.confidence * 100) : 0;

          const passed =
            tc.expectedVerdict === 'correct'
              ? actualVerdict === 'correct'
              : actualVerdict !== 'correct';

          return {
            id: tc.id,
            label: tc.label,
            injectedFault: tc.injectedFault,
            expectedVerdict: tc.expectedVerdict,
            actualVerdict,
            confidencePct,
            passed,
          };
        }),
      );

      const oracleResult = results[0];
      const mutantResults = results.slice(1);
      const mutantsCaught = mutantResults.filter((m) => m.passed).length;

      res.json({
        judgeModel: DEFAULT_JUDGE_MODEL,
        ranAt: new Date().toISOString(),
        oraclePassed: Boolean(oracleResult?.passed),
        mutantsCaught,
        totalMutants: mutantResults.length,
        detectionRatePct: Math.round((mutantsCaught / mutantResults.length) * 100),
        latencyMs: Date.now() - startedAt,
        cases: results,
      });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message, hint: formatted.hint });
    }
  });

  // Full-Stack App Export: Bundles frontend + backend source files (strictly excluding .env secrets & node_modules)
  app.get('/api/export/app-zip', async (_req: Request, res: Response) => {
    if (isRunningInDocker()) {
      return res.status(403).json({
        error: 'App export is disabled when running inside Docker.',
      });
    }
    try {
      const rootDir = path.resolve(__dirname);
      const zip = new JSZip();
      const appFolder = zip.folder('visual-task-factory');
      if (!appFolder) {
        throw new Error('Failed to create archive folder.');
      }

      const allowlistRootFiles = [
        'package.json',
        'tsconfig.json',
        'vite.config.ts',
        'index.html',
        'metadata.json',
        'server.ts',
        '.env.example',
        '.gitignore',
      ];

      for (const relFile of allowlistRootFiles) {
        const resolved = path.resolve(rootDir, relFile);
        if (
          resolved.startsWith(rootDir + path.sep) &&
          fs.existsSync(resolved) &&
          fs.statSync(resolved).isFile()
        ) {
          appFolder.file(relFile, fs.readFileSync(resolved));
        }
      }

      const addDirSafely = (currentAbsDir: string, currentRelDir: string) => {
        if (!currentAbsDir.startsWith(rootDir + path.sep) || !fs.existsSync(currentAbsDir)) {
          return;
        }
        const entries = fs.readdirSync(currentAbsDir, { withFileTypes: true });
        for (const entry of entries) {
          if (entry.isSymbolicLink()) continue;
          const name = entry.name;
          if (
            name === 'node_modules' ||
            name === 'dist' ||
            name === '.git' ||
            name === '.aistudio' ||
            name.startsWith('.env')
          ) {
            continue;
          }
          const entryAbs = path.resolve(currentAbsDir, name);
          if (!entryAbs.startsWith(rootDir + path.sep)) continue;
          const entryRel = path.posix.join(currentRelDir, name);
          if (entry.isDirectory()) {
            addDirSafely(entryAbs, entryRel);
          } else if (entry.isFile()) {
            appFolder.file(entryRel, fs.readFileSync(entryAbs));
          }
        }
      };

      for (const dirName of ['src', 'public']) {
        addDirSafely(path.resolve(rootDir, dirName), dirName);
      }

      const dockerfile = `FROM node:22-slim

WORKDIR /app

COPY package.json ./
RUN npm install --no-audit --no-fund

COPY . .
ENV VITE_DOCKER_MODE=true
RUN npm run build

ENV NODE_ENV=production
ENV DOCKER_MODE=true
EXPOSE 3000

CMD ["npx", "tsx", "server.ts"]
`;
      appFolder.file('Dockerfile', dockerfile);

      const dockerignore = `node_modules
dist
.env
.env.*
!.env.example
.git
`;
      appFolder.file('.dockerignore', dockerignore);

      const technicalExplanation = `# Technical Explanation — Visual Task Factory (Innodata AI Hackathon · Track 2)

## 1. Track & Problem Definition
This submission addresses **Track 2: Visual Problem & Model Evaluation**. Rather than relying on static VQA benchmarks prone to training-set memorization, Visual Task Factory dynamically generates synthetic images, visual questions, and verifiable ground truth across practical domains (financial chart auditing, logistics counting, spatial navigation, UI occlusion, and laboratory safety).

## 2. Core Architecture & Assumptions
- **Pipeline A (Synthetic Generator)**: Produces both deterministic programmatic stimuli (bar, grouped bar, line trend, shape-color conjunctions, coordinate grids, z-depth occlusion) and vision-model-synthesized vector scenes converted to 2x DPI PNG.
- **Pixel-Only Isolation Barrier**: All SVG/DOM/JSON metadata and ground-truth specs are stripped before rasterizing to a raw PNG. Pipeline B receives strictly the PNG bytes and the shared question.
- **Pipeline B (Blind Visual Solver)**: Defaults to the **exact same vision model** as Pipeline A (\`gemini-3.1-flash-lite\`) to test self-consistency between visual generation and visual perception, with optional cross-provider routing (OpenAI, Anthropic, OpenRouter, or Custom OpenAI-compatible endpoints).
- **Comparative Evaluator (Independent Judge)**: Delegates scoring, numeric delta inspection, and failure-mode classification to a **different model** (\`gemini-decision-1\` via v1beta Decisions API) to eliminate self-grading bias.

## 3. Model Choices & Multi-Provider Support
- **Free-Tier Ready Default**: Uses \`gemini-3.1-flash-lite\` (fast vision & structured JSON) for Pipeline A/B and \`gemini-decision-1\` (calibrated zero-output-token Decisions API) as the Judge.
- **Category-Aware Routing**: Users can assign providers and models independently across *Data Charts*, *Spatial & Geometry*, and *Synthetic Scenes*, persisted per category.

## 4. Five-Variant Task Variation Strategy
Instead of rewording prompts, the factory produces **5 substantively different visual rules**:
1. \`bar_peak_comparison\` — Y-axis scale reading and peak delta comparison.
2. \`grouped_bar_delta\` — Multi-series Q1 vs Q2 delta calculation.
3. \`line_trend_slope\` — Consecutive interval slope identification.
4. \`spatial_grid_coordinates\` — 1-indexed row/column matrix localization.
5. \`layer_depth_occlusion\` — Foreground/background Z-order visibility reasoning.

## 5. Validation & Mutation Testing
- **Web Validation Suite (\`/api/validation/mutation-test\`)**: Runs 1 Oracle exact match alongside 4 deliberately broken mutants (off-by-one counting error, swapped bar axis misread, row/col spatial inversion, and hallucinated object) to prove the Comparative Judge catches injected faults.
- **Python SDK Validation (\`pytest -v\`)**: Ships with \`test_validation.py\` verifying 5 distinct PNG outputs, Oracle \`reward == 1.0\`, and Mutant \`reward == 0.0\`.
`;
      appFolder.file('TECHNICAL_EXPLANATION.md', technicalExplanation);

      const localReadme = `# Visual Task Factory — Full-Stack Local Setup (Track 2)

Complete React 19 + Vite frontend, Express multi-provider backend (\`server.ts\`), Docker support, and Track 2 technical documentation.

## 1. Prerequisites
- Node.js 20+ and \`npm\` (or Docker)
- An API key for at least one supported provider:
  - Google Gemini (\`GEMINI_API_KEY\`)
  - OpenAI (\`OPENAI_API_KEY\`)
  - Anthropic Claude (\`ANTHROPIC_API_KEY\`)
  - OpenRouter (\`OPENROUTER_API_KEY\`)
  - Custom OpenAI-compatible (\`CUSTOM_OPENAI_API_KEY\` + \`CUSTOM_OPENAI_BASE_URL\`)

## 2. Install & Configure Environment
1. Install packages:
   \`\`\`bash
   npm install
   \`\`\`
2. Create your local \`.env\` file from \`.env.example\`:
   \`\`\`bash
   cp .env.example .env
   \`\`\`
3. Open \`.env\` and paste your provider API key(s):
   \`\`\`env
   GEMINI_API_KEY="your-gemini-key"
   OPENAI_API_KEY="your-openai-key"
   \`\`\`

## 3. Run Frontend + Backend Together
\`\`\`bash
npm run dev
\`\`\`
Open http://localhost:3000 in your browser.

## 4. Standardized Docker Execution
\`\`\`bash
docker build -t visual-task-factory .
docker run --rm -p 3000:3000 -e GEMINI_API_KEY="your-gemini-key" visual-task-factory
\`\`\`

## 5. Companion Python SDK & Mutation Tests
Download the Python SDK bundle from the **App & Python Export** tab inside the app, then run:
\`\`\`bash
pip install -r requirements.txt
pytest -v
python visual_task_factory.py
\`\`\`
`;
      appFolder.file('README.md', localReadme);

      const buffer = await zip.generateAsync({
        type: 'nodebuffer',
        compression: 'DEFLATE',
        compressionOptions: { level: 6 },
      });

      res.setHeader('Content-Type', 'application/zip');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="visual-task-factory-fullstack.zip"',
      );
      res.send(buffer);
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  const publicDir = path.resolve(__dirname, 'public');
  if (fs.existsSync(publicDir)) {
    app.use(express.static(publicDir));
  }

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Visual Task Factory server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
