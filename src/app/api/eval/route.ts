import { z } from 'zod';
import { decodeConfig,errorResponse,readJson,requestDenied } from '../../../lib/http';
import { modelConfigSchema,versionSchema } from '../../../lib/types';
import { exportMarkdown,goldenDataset,runEvaluation,type EvalSnapshot } from '../../../lib/eval/runner';

export const runtime = 'nodejs';
export const maxDuration = 300;
const schema = z.object({ version:versionSchema.optional(),versions:z.array(versionSchema).min(1).max(3).optional(),id:z.string().optional(),ids:z.array(z.string()).min(1).max(50).optional(),split:z.enum(['dev','holdout']).optional(),useLiveModel:z.boolean().default(false),useJudge:z.boolean().default(false),modelConfig:modelConfigSchema.optional(),format:z.enum(['json','markdown']).default('json') }).strict();
let latest: EvalSnapshot | null = null;
let running = false;
const headers = {'Cache-Control':'no-store'};
const markdown = (snapshot: EvalSnapshot) => new Response(exportMarkdown(snapshot),{headers:{...headers,'Content-Type':'text/markdown; charset=utf-8','Content-Disposition':'attachment; filename="policy-eval.md"'}});

export function GET(request: Request) {
  const denied = requestDenied(request);
  if (denied) return denied;
  if (new URL(request.url).searchParams.get('format') === 'markdown') return latest ? markdown(latest) : errorResponse('snapshot_not_found',404);
  return Response.json({dataset:goldenDataset,latest,snapshotScope:'current_server_process',running},{headers});
}
export async function POST(request: Request) {
  const denied = requestDenied(request);
  if (denied) return denied;
  let input: z.infer<typeof schema>;
  try { input = schema.parse(await readJson(request)); input.modelConfig = decodeConfig(request,input.modelConfig); }
  catch { return errorResponse('invalid_eval_request'); }
  if ((input.version && input.versions) || (input.id && input.ids)) return errorResponse('ambiguous_eval_selection');
  if (running) return errorResponse('evaluation_in_progress',409);
  running = true;
  try {
    latest = await runEvaluation({...input,versions:input.versions ?? (input.version ? [input.version] : undefined),ids:input.ids ?? (input.id ? [input.id] : undefined)});
    return input.format === 'markdown' ? markdown(latest) : Response.json(latest,{headers});
  } catch (error) { return errorResponse(error instanceof Error && error.message === 'invalid_case_selection' ? 'invalid_case_selection' : 'evaluation_unavailable'); }
  finally { running = false; }
}
