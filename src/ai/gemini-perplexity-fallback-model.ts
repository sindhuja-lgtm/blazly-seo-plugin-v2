/**
 * Perplexity credentials must come only from environment variables (e.g. `.env`):
 * `PERPLEXITY_API_KEY`, optional `PERPLEXITY_MODEL`. Never hardcode API keys in source.
 */
import type { Genkit } from 'genkit';
import { GenkitError } from 'genkit';
import type { GenerateRequest, GenerateResponseData, Part } from '@genkit-ai/ai/model';
import { resolveModel } from '@genkit-ai/ai/model';

export const GEMINI_PERPLEXITY_FALLBACK_MODEL = 'blazly/gemini-perplexity-fallback';
/** Primary text model: https://ai.google.dev/gemini-api/docs/models/gemini-3.1-pro-preview */
const PRIMARY_GEMINI_MODEL = 'googleai/gemini-3.1-pro-preview';

function shouldUsePerplexityFallback(error: unknown): boolean {
  if (!process.env.PERPLEXITY_API_KEY?.trim()) return false;

  if (error instanceof GenkitError) {
    const s = error.status;
    return (
      s === 'RESOURCE_EXHAUSTED' ||
      s === 'UNAVAILABLE' ||
      s === 'INTERNAL' ||
      s === 'DEADLINE_EXCEEDED' ||
      s === 'ABORTED' ||
      s === 'UNKNOWN' ||
      s === 'FAILED_PRECONDITION' ||
      s === 'NOT_FOUND'
    );
  }

  const msg = String((error as Error)?.message ?? error);
  return /429|503|502|RESOURCE_EXHAUSTED|quota|exhausted|UNAVAILABLE|ECONNRESET|socket hang up|ETIMEDOUT|Too Many Requests|overloaded/i.test(
    msg,
  );
}

function partToPlainText(part: Part): string {
  const p = part as Record<string, unknown>;
  if (typeof p.text === 'string') return p.text;
  if (p.media && typeof p.media === 'object' && p.media !== null && 'url' in p.media) {
    return `[Media: ${String((p.media as { url: string }).url)}]`;
  }
  if (p.toolRequest && typeof p.toolRequest === 'object') {
    const tr = p.toolRequest as { name?: string; input?: unknown };
    return `[Tool request: ${tr.name ?? '?'} ${JSON.stringify(tr.input ?? {})}]`;
  }
  if (p.toolResponse && typeof p.toolResponse === 'object') {
    const tr = p.toolResponse as { name?: string; output?: unknown };
    const out =
      typeof tr.output === 'string' ? tr.output : JSON.stringify(tr.output ?? null);
    return `[Tool result: ${tr.name ?? '?'} ${out}]`;
  }
  return '';
}

function toOpenAIMessages(request: GenerateRequest): Array<{
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string;
}> {
  const out: Array<{ role: 'system' | 'user' | 'assistant' | 'tool'; content: string }> = [];
  for (const m of request.messages ?? []) {
    const content = (m.content ?? []).map((c) => partToPlainText(c as Part)).filter(Boolean).join('\n');

    if (m.role === 'model') {
      out.push({ role: 'assistant', content: content || ' ' });
    } else if (m.role === 'tool') {
      out.push({ role: 'user', content: `[tool]\n${content}` });
    } else {
      out.push({ role: m.role as 'system' | 'user', content: content || ' ' });
    }
  }

  if (request.output?.schema && request.output?.constrained) {
    const hint = `\n\nYou MUST respond with ONLY a single JSON object (no markdown code fences, no commentary) that conforms to this JSON Schema:\n${JSON.stringify(request.output.schema)}`;
    const last = out[out.length - 1];
    if (last) last.content += hint;
    else out.push({ role: 'user', content: hint.trim() });
  }

  return out;
}

function toOpenAITools(request: GenerateRequest) {
  if (!request.tools?.length) return undefined;
  return request.tools.map((t) => ({
    type: 'function' as const,
    function: {
      name: t.name,
      description: t.description,
      parameters: t.inputSchema ?? { type: 'object', properties: {} },
    },
  }));
}

async function perplexityGenerate(request: GenerateRequest, apiKey: string): Promise<GenerateResponseData> {
  const model = process.env.PERPLEXITY_MODEL?.trim() || 'sonar';
  const messages = toOpenAIMessages(request);
  const tools = toOpenAITools(request);

  const body: Record<string, unknown> = {
    model,
    temperature: request.config?.temperature ?? 0.7,
    max_tokens: request.config?.maxOutputTokens ?? 8192,
    messages,
  };

  if (tools?.length) {
    body.tools = tools;
    if (request.toolChoice === 'required') body.tool_choice = 'required';
    else if (request.toolChoice === 'none') body.tool_choice = 'none';
    else body.tool_choice = 'auto';
  }

  const res = await fetch('https://api.perplexity.ai/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Perplexity API error ${res.status}: ${errText.slice(0, 800)}`);
  }

  const data = (await res.json()) as {
    choices?: Array<{
      message?: {
        content?: string | null;
        tool_calls?: Array<{
          id: string;
          function: { name: string; arguments: string };
        }>;
      };
    }>;
    usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
  };

  const choice = data.choices?.[0]?.message;

  if (choice?.tool_calls?.length) {
    const parts: Part[] = choice.tool_calls.map((tc) => {
      let input: unknown = {};
      try {
        input = tc.function.arguments ? JSON.parse(tc.function.arguments) : {};
      } catch {
        input = { raw: tc.function.arguments };
      }
      return {
        toolRequest: {
          name: tc.function.name,
          ref: tc.id,
          input,
        },
      } as Part;
    });

    return {
      message: { role: 'model', content: parts },
      finishReason: 'stop',
      usage: {
        inputTokens: data.usage?.prompt_tokens,
        outputTokens: data.usage?.completion_tokens,
        totalTokens: data.usage?.total_tokens,
      },
    };
  }

  let text = typeof choice?.content === 'string' ? choice.content : '';
  text = text.trim();
  if (request.output?.schema && text.startsWith('```')) {
    text = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```\s*$/i, '');
  }

  return {
    message: {
      role: 'model',
      content: [{ text }],
    },
    finishReason: 'stop',
    usage: {
      inputTokens: data.usage?.prompt_tokens,
      outputTokens: data.usage?.completion_tokens,
      totalTokens: data.usage?.total_tokens,
    },
  };
}

/**
 * Registers a composite model used as Genkit default: try Gemini 3.1 Pro Preview, then Perplexity Sonar on failure.
 */
export function registerGeminiPerplexityFallbackModel(ai: Genkit): void {
  ai.defineModel(
    {
      name: GEMINI_PERPLEXITY_FALLBACK_MODEL,
      label: 'Gemini 3.1 Pro Preview (Perplexity Sonar fallback)',
      supports: {
        multiturn: true,
        media: true,
        tools: true,
        systemRole: true,
        constrained: 'all',
        toolChoice: true,
      },
    },
    async (request) => {
      try {
        const resolved = await resolveModel(ai.registry, PRIMARY_GEMINI_MODEL);
        return await resolved.modelAction(request);
      } catch (primaryError) {
        const key = process.env.PERPLEXITY_API_KEY?.trim();
        if (!key || !shouldUsePerplexityFallback(primaryError)) {
          throw primaryError;
        }
        console.warn(
          '[llm] Gemini request failed; using Perplexity Sonar fallback:',
          (primaryError as Error)?.message?.slice(0, 240),
        );
        return await perplexityGenerate(request, key);
      }
    },
  );
}
