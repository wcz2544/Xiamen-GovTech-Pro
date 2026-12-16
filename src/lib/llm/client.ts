import { z } from 'zod';
import type { ModelConfig, RuntimeMode } from '../types';

const defaultBase = 'https://api.deepseek.com/v1';
type Role = 'chat' | 'judge' | 'vision' | 'embedding';
type Message = { role: 'system' | 'user'; content: string | ({ type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } })[] };
export interface Endpoint { baseUrl: string; apiKey: string; model: string; timeoutMs: number }

const readEnv = (key: string): string | undefined =>
  typeof process !== 'undefined' && process.env ? process.env[key] : undefined;

export function resolveEndpoint(role: Role, config?: ModelConfig): Endpoint | null {
  if (config?.enabled === false) return null;
  const chatBase = config?.baseUrl || readEnv('LLM_BASE_URL') || defaultBase;
  const chatKey = config?.apiKey ?? (config?.baseUrl ? '' : readEnv('LLM_API_KEY')) ?? '';
  const chatModel = config?.chatModel || config?.model || readEnv('LLM_CHAT_MODEL') || 'deepseek-chat';
  if (role === 'chat') return chatKey ? { baseUrl: chatBase, apiKey: chatKey, model: chatModel, timeoutMs: config?.timeoutMs ?? 5000 } : null;
  const settings = config?.[role];
  const prefix = `LLM_${role.toUpperCase()}`;
  const envBase = readEnv(`${prefix}_BASE_URL`);
  const baseUrl = settings?.baseUrl || envBase || chatBase;
  const apiKey = settings?.apiKey ?? (settings?.baseUrl ? '' : readEnv(`${prefix}_API_KEY`) || (!envBase || envBase === chatBase ? chatKey : ''));
  const model = settings?.model || (role === 'judge' ? config?.judgeModel : undefined) || readEnv(`${prefix}_MODEL`) || (role === 'judge' ? chatModel : '');
  return apiKey && model ? { baseUrl, apiKey, model, timeoutMs: config?.timeoutMs ?? 5000 } : null;
}

function target(baseUrl: string, path: string) {
  const url = new URL(baseUrl);
  const defaults = ['api.deepseek.com', 'api.openai.com', 'api.siliconflow.cn', 'dashscope.aliyuncs.com', 'openrouter.ai'];
  const trusted = ['LLM_BASE_URL', 'LLM_JUDGE_BASE_URL', 'LLM_VISION_BASE_URL', 'LLM_EMBEDDING_BASE_URL'].map((key) => {
    try { return new URL(readEnv(key) || '').origin; } catch { return ''; }
  });
  if (!['http:','https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash || !((url.protocol === 'https:' && !url.port && defaults.includes(url.hostname)) || trusted.includes(url.origin))) throw new Error('gateway_origin_not_allowed');
  return `${url.href.replace(/\/+$/, '')}/${path}`;
}

async function request(endpoint: Endpoint, path: string, body: object, timeoutMs = endpoint.timeoutMs): Promise<unknown> {
  const endpointUrl = target(endpoint.baseUrl, path);
  const retries = [600, 1600];
  for (let attempt = 0; attempt <= retries.length; attempt++) {
    try {
      const response = await fetch(endpointUrl, {
        method: 'POST', redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(Math.max(1, Math.floor(timeoutMs))),
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${endpoint.apiKey}` },
        body: JSON.stringify({ model: endpoint.model, ...body })
      });
      if ((response.status === 429 || response.status >= 500) && attempt < retries.length) {
        await new Promise((r) => setTimeout(r, retries[attempt]));
        continue;
      }
      if (!response.ok) throw new Error('gateway_error');
      return await response.json();
    } catch {
      if (attempt === retries.length) throw new Error('model_gateway_unavailable');
      throw new Error('model_gateway_unavailable');
    }
  }
  throw new Error('model_gateway_unavailable');
}

const completion = z.object({ choices: z.array(z.object({ message: z.object({ content: z.string() }) })).min(1) });
export async function complete(endpoint: Endpoint, messages: Message[], timeoutMs?: number) {
  return completion.parse(await request(endpoint, 'chat/completions', { messages, temperature: 0, max_tokens: 1800 }, timeoutMs)).choices[0].message.content;
}
export function parseModelJson(text: string): unknown {
  return JSON.parse(text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')) as unknown;
}

export async function embed(endpoint: Endpoint, inputs: string[]): Promise<number[][]> {
  const output = z.object({ data: z.array(z.object({ index: z.number().int(), embedding: z.array(z.number().finite()).min(1).max(8192) })) }).parse(await request(endpoint, 'embeddings', { input: inputs }, Math.min(endpoint.timeoutMs, 1500)));
  const ordered = output.data.sort((left, right) => left.index - right.index);
  if (ordered.length !== inputs.length || ordered.some((row, index) => row.index !== index || row.embedding.length !== ordered[0].embedding.length)) throw new Error('invalid_embedding');
  return ordered.map((row) => row.embedding);
}

export function runtimeExplanation(mode: RuntimeMode, failed = false) {
  return mode === 'live_llm' ? '已调用配置的真实模型；金额、资格和引用仍由本地证据或规则约束。' : failed ? '模型不可用或输出未获采用，已回退到本地证据与确定性规则。' : '未启用可用的模型凭据，使用本地检索和确定性规则，不调用模型。';
}
