import { z } from 'zod';
import { calculationSchema, materialSchema, modelConfigSchema, versionSchema } from '../../../lib/types';
import { decodeConfig, errorResponse, readJson, requestDenied } from '../../../lib/http';
import { runPolicyPipeline } from '../../../lib/rag/pipeline';

export const runtime = 'nodejs';
const schema = z.object({ query:z.string().trim().min(1).max(8000),version:versionSchema.default('v3'),stream:z.boolean().default(true),calculation:calculationSchema.optional(),materials:materialSchema.optional(),modelConfig:modelConfigSchema.optional() }).strict();

export async function POST(request: Request) {
  const denied = requestDenied(request);
  if (denied) return denied;
  try {
    const { query,version,stream,calculation,materials,modelConfig } = schema.parse(await readJson(request));
    const config = decodeConfig(request,modelConfig);
    const input = { query,calculation,materials };
    if (!stream) return Response.json(await runPolicyPipeline(input,version,config),{headers:{'Cache-Control':'no-store'}});
    const encoder = new TextEncoder();
    let cancelled = false;
    const output = new ReadableStream<Uint8Array>({
      start(controller) {
        const send = (type: string,data: unknown) => {
          if (!cancelled) controller.enqueue(encoder.encode(`event: ${type}\ndata: ${JSON.stringify(data)}\n\n`));
        };
        void runPolicyPipeline(input,version,config,{onEvent:({type,data}) => send(type,data)})
          .catch(() => { send('error',{error:'pipeline_unavailable'}); send('done',{ok:false}); })
          .finally(() => { if (!cancelled) controller.close(); });
      },
      cancel() { cancelled = true; }
    });
    return new Response(output,{headers:{'Content-Type':'text/event-stream; charset=utf-8','Cache-Control':'no-cache, no-transform','X-Accel-Buffering':'no'}});
  } catch (error) { return errorResponse('invalid_chat_request',error instanceof Error && error.message === 'body_too_large' ? 413 : 400); }
}
