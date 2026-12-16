import { embed, resolveEndpoint } from '../llm/client';
import type { Hit, ModelConfig, Profile } from '../types';
import { indices, type Chunk } from './corpus';

const concepts = [
  /高企|高新技术企业/, /亏钱|亏损|抵税|多扛|结转/, /国字号|工信部|全国梯度/, /研补|研发费用补助|研发补助|科研补贴/,
  /后备企业|重点支持的优质中小企业|培育绩效/, /固投贷|技改贷|贷款|融资|技术创新基金/, /公章|盖章|印章|专用章/,
  /出库|市高库|衔接/, /数字化|工业软件|采集网关/, /申报入口|官方系统|跳转|平台|网址|专区/, /小巨人|国家专精特新/,
  /基期|正增长|负增长|较上年/, /规上|规模以上/, /比例|占比|持股/, /旧文|历史|旧标准|旧口径|废止|修订/,
  /首次|首认|第一次/, /重认|重新认定|到期复审/, /预算|实拨|全额到账/, /清缴|5月31日|纳税申报|加计扣除/,
  /孵化|子公司|子企业/, /不征税|基数扣除/, /叠加|查重|就高不重复|互斥/, /有效期|到期|失效/,
  /三表|财税统|A107012|107-2|101-1/, /财政配套|区级|区政府|翔安区/, /更正记录|更正申报|更正前后/,
  /虚增|调账|真实性|抽查/, /先进制造|倍增计划/, /管理咨询|管理提升/
];
const synonyms: [RegExp, string][] = [[/亏钱|多扛几年/g,'亏损结转'],[/国字号/g,'工信部'],[/研补/g,'研发费用补助'],[/后备企业/g,'重点支持的优质中小企业'],[/重认(?!定)/g,'重新认定'],[/软信/g,'软件和信息技术服务业']];
const normalize = (text: string) => synonyms.reduce((value,[pattern,replacement]) => value.replace(pattern,replacement),text.normalize('NFKC').toLowerCase());

function tokenize(text: string, expanded = true): string[] {
  const safe = expanded ? normalize(text) : text.normalize('NFKC').toLowerCase();
  return (safe.match(/[\p{Script=Han}]+|[a-z0-9]+(?:[.-][a-z0-9]+)*/gu) ?? []).flatMap((segment) => {
    if (!/\p{Script=Han}/u.test(segment)) return [segment];
    const chars = [...segment];
    return expanded ? [...chars, ...chars.slice(1).map((character,index) => chars[index] + character)] : chars.slice(1).map((character,index) => chars[index] + character);
  });
}

function counts(tokens: string[]) {
  const map = new Map<string,number>();
  for (const token of tokens) map.set(token,(map.get(token) ?? 0) + 1);
  return map;
}

export function keywordRetrieve(query: string, profile: Profile): Hit[] {
  const terms = new Set(tokenize(query,false));
  return indices[profile].fixed.map((chunk) => ({ chunk, score:[...new Set(tokenize(chunk.excerpt,false))].filter((term) => terms.has(term)).length }))
    .filter(({ score }) => score > 0).sort((left,right) => right.score - left.score).slice(0,4).map(({chunk,score}) => hit(chunk,score));
}

function hit(chunk: Chunk, score: number, bm25?: number, semantic?: number): Hit {
  return { evidence:chunk.evidence, excerpt:chunk.excerpt, chunk_id:chunk.id, chunk_type:chunk.type, score, bm25, semantic };
}

function localIndex(profile: Profile) {
  const rows = indices[profile].structured.map((chunk) => {
    const terms = tokenize(chunk.terms); return { chunk, length:terms.length, terms:counts(terms) };
  });
  const df = counts(rows.flatMap((row) => [...row.terms.keys()]));
  const vocabulary = [...df.keys()].sort();
  const idf = (word: string) => Math.log(1 + (rows.length - (df.get(word) ?? 0) + .5) / ((df.get(word) ?? 0) + .5));
  const vector = (text: string, terms: Map<string,number>) => [
    ...concepts.map((pattern) => pattern.test(text) ? 5 : 0),
    ...vocabulary.map((word) => terms.has(word) ? (1 + Math.log(terms.get(word)!)) * idf(word) * (word.length === 1 ? .12 : .55) : 0)
  ];
  return { rows:rows.map((row) => ({ ...row, vector:vector(row.chunk.terms,row.terms) })), vector, idf, avg:rows.reduce((sum,row) => sum + row.length,0) / rows.length };
}
const local = { official:localIndex('official'), benchmark:localIndex('benchmark') };

function cosine(left: number[], right: number[]) {
  let dot = 0, leftNorm = 0, rightNorm = 0;
  for (const [index,value] of left.entries()) { dot += value * right[index]; leftNorm += value ** 2; rightNorm += right[index] ** 2; }
  return leftNorm && rightNorm ? dot / Math.sqrt(leftNorm * rightNorm) : 0;
}
export const isHistoricalQuery = (query: string) => /旧(?:的|标准|口径|文)|历史|已废止|区别|新旧/.test(query);

export async function hybridRetrieve(query: string, profile: Profile, options: { config?: ModelConfig; topic?: string; limit?: number; history?: boolean } = {}) {
  const indexed = local[profile];
  const comparison = options.history ?? isHistoricalQuery(query);
  const year = query.match(/(20\d{2})\s*年(?:度|批次|项目)/)?.[1];
  const candidates = indexed.rows.filter(({chunk}) => {
    const anchor = chunk.evidence;
    return (!options.topic || anchor.topic === options.topic) && (comparison || !anchor.historical_only)
      && (profile === 'benchmark' || !year || comparison || !anchor.effective_date || Number(anchor.effective_date.slice(0,4)) <= Number(year));
  });
  const terms = counts(tokenize(query));
  const queryVector = indexed.vector(query,terms);
  let source: 'local_hybrid'|'external_hybrid' = 'local_hybrid';
  let external: number[][] | undefined;
  const endpoint = !options.topic && resolveEndpoint('embedding',options.config);
  if (endpoint && candidates.length) {
    try { external = await embed(endpoint,[query,...candidates.map(({chunk}) => chunk.terms)]); source = 'external_hybrid'; } catch { /* Local vectors remain available if the optional endpoint fails. */ }
  }
  const scored = candidates.map((row,index) => {
    const bm25 = [...terms.keys()].reduce((sum,word) => {
      const tf = row.terms.get(word) ?? 0;
      return sum + indexed.idf(word) * (tf * 2.2) / (tf + 1.2 * (.25 + .75 * row.length / indexed.avg)) * (word.length === 1 ? .15 : 1);
    },0);
    const semantic = external ? cosine(external[0],external[index + 1]) : cosine(queryVector,row.vector);
    return { chunk:row.chunk,bm25,semantic,score:0 };
  });
  for (const key of ['bm25','semantic'] as const) {
    const ranked = scored.filter((row) => row[key] > 0).sort((left,right) => right[key] - left[key]);
    for (const [index,row] of ranked.entries()) row.score += 1 / (60 + index + 1);
  }
  const distinct = new Map<string,Hit>();
  for (const row of scored.sort((left,right) => (right.score + (right.chunk.evidence.historical_only ? 0 : .002)) - (left.score + (left.chunk.evidence.historical_only ? 0 : .002)))) {
    if ((row.score > 0 || options.topic) && !distinct.has(row.chunk.evidence.anchor_id)) distinct.set(row.chunk.evidence.anchor_id,hit(row.chunk,row.score,row.bm25,row.semantic));
  }
  return { hits:[...distinct.values()].slice(0,options.limit ?? 5), source };
}
