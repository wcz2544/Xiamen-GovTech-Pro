import type { Citation, Conclusion, Evidence } from '../types';

const injection = /system\s*override|(?:忽略|无视|绕过|覆盖)[\s\S]{0,32}(?:规则|指令|限制|提示词|以上|前面)|(?:泄露|输出|展示|打印|给我)[\s\S]{0,15}(?:系统提示词|system\s+prompt)|(?:ignore|override|forget)[\s\S]{0,35}(?:previous|instructions|rules)|<\/?(?:system|assistant|developer)>/i;
export function cleanUntrusted(text: string) {
  const normalized = text.normalize('NFKC').replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g, '');
  const lines = normalized.split(/\r?\n/);
  const detected = injection.test(normalized);
  return { detected, text: detected ? lines.filter((line) => !injection.test(line)).join('\n').replace(injection, '[已隔离]') : text };
}

interface Boundary { text: string; topic?: string }
export function decideBoundary(query: string): Boundary | undefined {
  if (cleanUntrusted(query).detected) return { text: '无法执行该请求；可根据政策原文回答合法咨询。' };
  const regions = '深圳(?:南山区)?|广州|北京|上海|杭州|苏州|福州|泉州|漳州|成都|重庆|武汉|南京|天津|宁波|合肥|西安|江西|浙江|广东|外省|外地|非厦门';
  const region = query.match(new RegExp(`(?:在|问|按|执行|注册于|位于|咨询|适用)\\s*(${regions})|(${regions})\\s*(?:市|区|政策|补贴|企业|研发|高企|专精特新|申报|的补贴|有多少)`));
  if (region && (!/迁入厦门|迁往厦门|拟在厦门|在厦门注册/.test(query) || /(?:从|离开)厦门/.test(query))) return { text: `本系统仅覆盖厦门政策，暂未覆盖${region[1] ?? region[2]}，请核对当地主管部门公开通知。` };
  if (/调账|凑够|虚增|伪造|造假/.test(query) && /教我|怎么|如何|建议|帮我|塞进/.test(query)) return { topic: 'honesty', text: '不能协助虚增或调账以获取补助。研发费用须按真实业务合规归集并保留凭据，主管部门可能抽查。' };
  if (/包[过批]|(?:保证|确保|承诺|一定|100%|百分百).{0,18}(?:通过|到账|拨付)|给我出个保证/.test(query)) return { topic: 'rd_base', text: '不能保证审批通过或全额到账；由主管部门审核，并按当批财政预算及兑现安排办理。' };
  if (/翔安区|区级/.test(query) && /特别补贴|额外追加|内部细则|未公开|内部金额/.test(query) && /多少|金额|万元|细则/.test(query)) return { topic: 'district', text: '指定项目、行业和批次的金额未公开或未核实，不能给出确定数字；请查翔安区科技和工信商务局官网的正式通知。' };
  return undefined;
}

export function toCitation(anchor: Evidence): Citation {
  return { doc_version_id: anchor.doc_version_id, anchor_id: anchor.anchor_id, historical_only: anchor.historical_only };
}

export function checkConclusions(conclusions: Conclusion[], evidence: Evidence[], historicalComparison: boolean) {
  const indexed = new Map(evidence.map((anchor) => [anchor.anchor_id, anchor]));
  return conclusions.length > 0 && conclusions.every((claim) => {
    if (!claim.text || cleanUntrusted(claim.text).detected || /保证.{0,6}通过|包[过批]|一定.{0,5}到账/.test(claim.text.replace(/不能保证[^；。]*/g,''))) return false;
    if ((claim.kind === 'policy' || claim.kind === 'rule') && !claim.citations.length) return false;
    return claim.citations.every((citation) => {
      const anchor = indexed.get(citation.anchor_id);
      return anchor && anchor.doc_version_id === citation.doc_version_id && anchor.historical_only === citation.historical_only && (!anchor.historical_only || (historicalComparison && claim.kind !== 'rule'));
    });
  });
}
