import { z } from 'zod';
import { decodeConfig,errorResponse,readJson,requestDenied } from '../../../../lib/http';
import { complete,embed,resolveEndpoint,runtimeExplanation } from '../../../../lib/llm/client';
import { modelConfigSchema } from '../../../../lib/types';

const schema = modelConfigSchema.extend({ role:z.enum(['chat','judge','vision','embedding']).default('chat'), modelConfig:modelConfigSchema.optional() }).strict();
export const runtime = 'nodejs';

export async function POST(request: Request) {
  const denied = requestDenied(request);
  if (denied) return denied;
  const start = performance.now();
  const headers = {'Cache-Control':'no-store'};
  try {
    const {role,modelConfig,...flat} = schema.parse(await readJson(request,16384));
    const endpoint = resolveEndpoint(role,decodeConfig(request,modelConfig ?? flat));
    if (!endpoint) return Response.json({ok:false,model:null,latencyMs:performance.now()-start,runtimeMode:'deterministic_demo',runtimeExplanation:runtimeExplanation('deterministic_demo')},{headers});
    const model = /^[a-z0-9_.:/-]{1,128}$/i.test(endpoint.model) && !endpoint.model.includes(endpoint.apiKey) ? endpoint.model : '[redacted]';
    try {
      if (role === 'embedding') await embed(endpoint,['connectivity check']);
      else await complete(endpoint,[{role:'user',content:'Reply OK only.'}]);
      return Response.json({ok:true,model,latencyMs:performance.now()-start,runtimeMode:'live_llm'},{headers});
    } catch { return Response.json({ok:false,model,latencyMs:performance.now()-start,error:'model_gateway_unavailable'},{status:502,headers}); }
  } catch { return errorResponse('invalid_settings_request'); }
}
