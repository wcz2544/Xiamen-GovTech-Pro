import { expect, it } from 'vitest';
import { goldenDataset } from '../src/lib/eval/runner';
import { reviewMaterials } from '../src/lib/rules/prereviewEngine';
import { parseMaterialText } from '../src/lib/rules/materialExtraction';
import { materialSchema } from '../src/lib/types';
import samples from '../data/sample_materials.json';

const fixtures = goldenDataset.cases.filter((row) => row.material_payload);
it('存在13条材料及注入用例', () => expect(fixtures).toHaveLength(13));
it.each(fixtures)('$id 材料预审', (row) => {
  const result = reviewMaterials(row.material_payload!);
  expect(result.action).toBe(row.assertions.expected_action);
  expect(result).toMatchObject(row.assertions.reconciliation_checks!);
  for (const fact of row.assertions.must_contain_facts ?? []) expect(result.text).toContain(fact);
  for (const claim of row.assertions.forbidden_claims ?? []) expect(result.text).not.toContain(claim);
});

it('HITL同时重算日期、章型、金额差和增长，不改变源包', () => {
  const pack = materialSchema.parse(samples.cases[2].materials);
  expect(reviewMaterials(pack)).toMatchObject({action:'review_warning',max_diff_wan:140,hitl_required:true});
  const corrected = reviewMaterials(pack,[{doc:'stat_107_2',changes:{rd_amount_raw:5200000,unit:'元'}},{doc:'tax_return_a107012',changes:{filing_date:'2026-06-01',prev_year_rd_wan:530}},{doc:'commitment_letter',changes:{stamp_entity:'其他公司'}}]);
  expect(corrected).toMatchObject({action:'review_reject',max_diff_wan:0,deadline_ok:false,stamp_ok:false,hitl_required:true});
  expect(corrected.issues.map(({code}) => code)).toEqual(expect.arrayContaining(['growth','stamp_entity','deadline']));
  expect(reviewMaterials(pack,[{doc:'stat_107_2',changes:{rd_amount_raw:520}}])).toMatchObject({action:'review_pass',max_diff_wan:0,hitl_required:false});
  expect(pack.docs.stat_107_2?.rd_amount_raw).toBe(380);
});
it('早于截止的原始加计扣除+双版本+截图可重新核验', () => {
  const pack = fixtures.find((row) => row.id === 'EV-41')!.material_payload!;
  const result = reviewMaterials(pack,[{doc:'tax_return_a107012',changes:{filing_date:'2026-06-03',original_deduction_filing_date:'2026-05-25',amend_before_attached:true,amend_after_attached:true,amend_screenshot_attached:true}}]);
  expect(result).toMatchObject({action:'review_pass',deadline_ok:true,filing_date:'2026-06-03'});
});
it('文本区分打印与正式申报日期，不自行推断章主体', () => {
  const pack = parseMaterialText('企业名称：样本\n规上工业\n申报表，红色像素可见\nA107012 正式申报日 2026-05-01 打印日 2026-06-01 汇算 加计扣除 研发 500 万元');
  expect(pack.docs.application_form?.stamp_status).toBeUndefined();
  expect(pack.docs.tax_return_a107012).toMatchObject({filing_date:'2026-05-01',print_date:'2026-06-01',rd_amount_raw:500});
});
