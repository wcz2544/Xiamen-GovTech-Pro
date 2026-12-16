import { timingSafeEqual } from 'node:crypto';
import { modelConfigSchema, type ModelConfig } from './types';

export const errorResponse = (error: string,status = 400) => Response.json({error},{status,headers:{'Cache-Control':'no-store'}});
export function requestDenied(request: Request) {
  const token = process.env.LLM_SERVER_ACCESS_TOKEN;
  if (token) {
    const supplied = Buffer.from(request.headers.get('authorization') ?? '');
    const expected = Buffer.from(`Bearer ${token}`);
    if (supplied.length !== expected.length || !timingSafeEqual(supplied,expected)) return errorResponse('unauthorized',401);
  }
  if (request.headers.get('sec-fetch-site') === 'cross-site') return errorResponse('cross_site_request',403);
  return null;
}

export async function readBytes(request: Request,max: number): Promise<Uint8Array> {
  if (Number(request.headers.get('content-length') ?? '0') > max) throw new Error('body_too_large');
  const reader = request.body?.getReader();
  if (!reader) return new Uint8Array();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const next = await reader.read();
      if (next.done) break;
      size += next.value.length;
      if (size > max) { await reader.cancel(); throw new Error('body_too_large'); }
      chunks.push(next.value);
    }
  } finally { reader.releaseLock(); }
  const buffer = new Uint8Array(size);
  let start = 0;
  for (const chunk of chunks) { buffer.set(chunk,start); start += chunk.length; }
  return buffer;
}

export async function readJson(request: Request,max = 512 * 1024): Promise<unknown> {
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await readBytes(request,max))) as unknown;
}

export function decodeConfig(request: Request, body?: ModelConfig) {
  const header = request.headers.get('x-model-config');
  if (!header) return body;
  if (header.length > 8192) throw new Error('invalid_model_config');
  const override = modelConfigSchema.parse(JSON.parse(header));
  return { ...body,...override };
}
