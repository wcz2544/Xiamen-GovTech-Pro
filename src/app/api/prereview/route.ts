import { z } from 'zod';
import samples from '../../../../data/sample_materials.json';
import { decodeConfig,errorResponse,readBytes,readJson,requestDenied } from '../../../lib/http';
import { extractMaterials,readPdfText } from '../../../lib/rules/materialExtraction';
import { reviewMaterials } from '../../../lib/rules/prereviewEngine';
import { materialSchema,modelConfigSchema,overrideSchema } from '../../../lib/types';
import { runtimeExplanation } from '../../../lib/llm/client';
import { cleanUntrusted } from '../../../lib/guardrails/security';

export const runtime = 'nodejs';
const uploadLimit = 6 * 1024 * 1024;
const schema = z.object({ caseId:z.string().optional(),materials:materialSchema.optional(),text:z.string().max(40000).optional(),image:z.string().max(uploadLimit).optional(),stampObservation:z.string().max(4000).optional(),overrides:z.array(overrideSchema).max(30).default([]),modelConfig:modelConfigSchema.optional(),useLiveModel:z.boolean().default(false),extractionIncomplete:z.boolean().optional() }).strict();
const presets = samples.cases.map((entry) => ({...entry,materials:materialSchema.parse(entry.materials)}));

function imageType(bytes: Uint8Array) {
  const signature = Buffer.from(bytes.subarray(0,12));
  if (signature.subarray(0,8).toString('hex') === '89504e470d0a1a0a') return 'image/png';
  if (signature.subarray(0,3).toString('hex') === 'ffd8ff') return 'image/jpeg';
  if (signature.toString('ascii',0,4) === 'RIFF' && signature.toString('ascii',8,12) === 'WEBP') return 'image/webp';
  return null;
}
function validateImage(data: string) {
  const match = data.match(/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/]+={0,2})$/);
  return Boolean(match && imageType(Buffer.from(match[2],'base64')) === match[1]);
}
export function GET() { return Response.json({ cases:presets }); }

export async function POST(request: Request) {
  const denied = requestDenied(request);
  if (denied) return denied;
  try {
    const contentType = request.headers.get('content-type') ?? '';
    let payload: unknown;
    if (contentType.startsWith('multipart/form-data')) {
      const bytes = await readBytes(request,uploadLimit);
      const form = await new Response(Buffer.from(bytes),{headers:{'Content-Type':contentType}}).formData();
      const file = form.get('file');
      const fields = form.get('options');
      const options = typeof fields === 'string' ? schema.parse(JSON.parse(fields)) : schema.parse({});
      if (file instanceof File) {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const image = imageType(bytes);
        if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
          if (new TextDecoder().decode(bytes.subarray(0,5)) !== '%PDF-') return errorResponse('invalid_pdf');
          const text = await readPdfText(bytes).catch(() => null);
          if (text === null) return errorResponse('pdf_unreadable_or_over_limit',422);
          payload = { ...options,text };
        } else if (image) payload = { ...options,image:`data:${image};base64,${Buffer.from(bytes).toString('base64')}` };
        else if (/\.(?:txt|json)$/i.test(file.name)) payload = { ...options,text:new TextDecoder('utf-8',{fatal:true}).decode(bytes) };
        else return errorResponse('unsupported_material_file',415);
      } else payload = options;
    } else if (contentType.startsWith('text/plain')) {
      payload = {text:new TextDecoder('utf-8',{fatal:true}).decode(await readBytes(request,160000))};
    } else payload = await readJson(request,uploadLimit + 65536);
    const input = schema.parse(payload);
    if (input.image && !validateImage(input.image)) return errorResponse('invalid_image_data');
    if (input.caseId && (input.materials || input.image || input.text !== undefined)) return errorResponse('ambiguous_material_source');
    if (input.materials && (input.image || input.text !== undefined)) return errorResponse('ambiguous_material_source');
    const preset = presets.find((entry) => entry.id === input.caseId);
    if (input.caseId && !preset) return errorResponse('unknown_case',404);
    const config = decodeConfig(request,input.modelConfig);
    const structured = preset?.materials ?? input.materials;
    if (!structured && input.text === undefined && !input.image) return errorResponse('missing_materials');
    const extraction = structured ? { materials:structured,runtimeMode:'deterministic_demo' as const,runtimeExplanation:runtimeExplanation('deterministic_demo'),method:'structured_input',injectionDetected:false,incomplete:input.extractionIncomplete ?? false } : await extractMaterials({text:input.text,image:input.image,stampObservation:input.stampObservation,config,live:input.useLiveModel});
    const review = reviewMaterials(extraction.materials,input.overrides,extraction.incomplete || input.extractionIncomplete === true);
    if (extraction.injectionDetected) review.injection_detected = true;
    const { materials,...meta } = extraction;
    // 返回修正前的提取字段，覆写记录单列；不回传含注入内容的备注。
    const safeField = (field?: string) => field && cleanUntrusted(field).detected ? '[异常内容已隔离]' : field;
    const safeDocs = Object.fromEntries(Object.entries(materials.docs).map(([key,{raw_notes,...doc}]) => [key,{...doc,stamp_entity:safeField(doc.stamp_entity)}]));
    return Response.json({ ...meta,ruleScope:'historical_checklist_not_current_eligibility',caseId:preset?.id,materials:{...materials,entity_name:safeField(materials.entity_name),industry:safeField(materials.industry),docs:safeDocs},review },{headers:{'Cache-Control':'no-store'}});
  } catch (error) { return errorResponse('invalid_prereview_request',error instanceof Error && error.message === 'body_too_large' ? 413 : 400); }
}
