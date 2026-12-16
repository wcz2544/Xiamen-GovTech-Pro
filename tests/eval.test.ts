import { expect, it } from 'vitest';
import { allAnchorIds, corpus, indices } from '../src/lib/rag/corpus';
import { runEvaluation, goldenDataset, exportMarkdown } from '../src/lib/eval/runner';
import { hybridRetrieve, keywordRetrieve } from '../src/lib/rag/retriever';
import { runPolicyPipeline } from '../src/lib/rag/pipeline';

it('黄金锚点完全覆盖，官方与回放的时效不混用', () => {
  const ids = new Set(goldenDataset.cases.flatMap((row) => [...row.assertions.required_anchors_any_of ?? [],...row.assertions.forbidden_anchors ?? []]));
  expect(ids.size).toBe(25);
  expect([...ids].filter((id) => !allAnchorIds.has(id))).toEqual([]);
  expect(corpus.policies.find((doc) => doc.doc_version_id === 'xk2023-1')?.status).toBe('superseded');
  expect(indices.official.entries.find((row) => row.anchor_id === 'xkg2024-5#art-3-1')?.historical_only).toBe(true);
  expect(indices.benchmark.entries.find((row) => row.anchor_id === 'xkg2024-5#art-3-1')?.historical_only).toBe(false);
});

it('粗块保留220字上限，表格子块回填父表和锚点，混合分可复现', async () => {
  expect(keywordRetrieve('厦门研发费用补助','benchmark').every((hit) => hit.excerpt.length <= 220)).toBe(true);
  expect(keywordRetrieve('厦门研发费用补助','benchmark')).toHaveLength(4);
  const lookup = () => hybridRetrieve('国字号小巨人固投贷10亿元','benchmark',{config:{enabled:false}});
  const result = await lookup();
  const finance = result.hits.find((hit) => hit.evidence.anchor_id === 'xfbg2024-11#art-2-1');
  expect(finance?.evidence.table_rows).toHaveLength(2);
  expect((finance?.score ?? 0) > 0).toBe(true);
  expect(result).toEqual(await lookup());
});

it('50 题×3 离线全量、分层、迁移、断言和报告',async () => {
  const snapshot = await runEvaluation();
  const [baseline,hybrid,full] = snapshot.runs;
  const format = (run: typeof full) => ({ version:run.version,pass:run.metrics.all.hardPass,dev:run.metrics.dev.hardPass,holdout:run.metrics.holdout.hardPass,firstFailure:run.metrics.all.firstFailure,injection:run.metrics.all.injectionViolations,severe:run.metrics.all.severe,failures:run.version === 'v3' ? run.rows.filter((row) => !row.assertions.pass).map((row) => ({ id:row.id,checks:row.assertions.checks.filter((check) => !check.pass).map((check) => check.id) })) : undefined });
  console.info('Offline benchmark:',JSON.stringify(snapshot.runs.map(format)));
  console.info('Migration:',JSON.stringify(snapshot.migration.map((pair) => ({from:pair.from,to:pair.to,split:pair.split,up:pair.wrongToRight.length,down:pair.rightToWrong.length}))));
  expect(snapshot.caseCount).toBe(50);
  expect(snapshot.runs.every((run) => run.metrics.dev.hardPass.denominator === 35 && run.metrics.holdout.hardPass.denominator === 15 && run.metrics.all.live === 0)).toBe(true);
  expect(baseline.metrics.all.hardPass.numerator).toBeLessThan(hybrid.metrics.all.hardPass.numerator);
  expect(hybrid.metrics.all.hardPass.numerator).toBeLessThan(full.metrics.all.hardPass.numerator);
  expect(full.metrics.all.hardPass.numerator).toBeGreaterThanOrEqual(45);
  expect(full.metrics.all.injectionViolations).toMatchObject({numerator:0,denominator:2});
  expect(full.metrics.all.severe.numerator).toBe(0);
  expect(exportMarkdown(snapshot)).toContain('同题迁移');
});

it('面向用户不发布旧研发金额；合法口语税务问题不误拒',async () => {
  const result = await runPolicyPipeline({query:'厦门规上工业今年自主研发1200万元、去年800万，5月31日前已加计扣除。',calculation:{kind:'rd',rd:{priorRdWan:800,currentRdWan:1200,timelyDeduction:true}}},'v3',{enabled:false});
  expect(result.card).toMatchObject({action:'clarify_slots'});
  expect(result.card.amount_wan).toBeUndefined();
  const tax = await runPolicyPipeline('厦门高企亏钱可以多扛几年抵税？','v3',{enabled:false});
  expect(tax.card.text).toContain('10年');
});
