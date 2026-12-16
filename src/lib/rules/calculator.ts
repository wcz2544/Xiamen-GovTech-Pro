import type { Calculation, CalculationInput, HteInput, Profile, RdInput, Slot } from '../types';

export const ruleVersion = 'module-a-2026.12';
const hteBase = 'xk2025-2#art-1-1', hteRd = 'xk2025-2#art-1-2', hteExit = 'xk2025-2#art-1-3';
const incubate = 'xk2025-2#art-2-1', giant = 'xfbg2024-11#art-1-1', reserve = 'xfbg2024-11#art-1-2';
const rdEligibility = 'xkg2024-5#art-2-1', rdBase = 'xkg2024-5#art-3-1', rdGrowth = 'xkg2024-5#art-3-2';
const currentEligibility = 'xk2026-2#eligibility', currentBase = 'xk2026-1#rd-growth';
const district = 'xa-guide-2026#district-1', mutex = 'compliance-2026#mutex-1', nontax = 'compliance-2026#nontax-1';
const amount = (value: number) => Number(value.toFixed(6));
const numeric = (name: string, label: string): Slot => ({ name, label, type: 'number', unit: '万元' });
const flag = (name: string, label: string): Slot => ({ name, label, type: 'boolean' });
const result = (anchors: string[]): Calculation => ({ action: 'answer', eligible: null, items: [], slots: [], notes: [], anchors, city_verified_wan: null, district_pending: false });
const add = (value: Calculation, name: string, wan: number, anchor_id: string) => value.items.push({ name, amount_wan: wan, anchor_id });

function finish(value: Calculation, eligible: boolean, includeDistrict = false) {
  value.eligible = eligible;
  value.amount_wan = amount(value.items.reduce((sum, item) => sum + item.amount_wan, 0));
  value.city_verified_wan = value.amount_wan;
  if (includeDistrict) {
    value.action = 'partial_answer'; value.district_pending = true; value.anchors.push(district);
    value.notes.push('仅合计已知市级部分；翔安区级金额待确认，不计入合计，请向翔安区科技和工信商务局核实。');
  }
  return value;
}
function clarify(value: Calculation, slots: Slot[]) { value.action = 'clarify_slots'; value.slots = slots; return value; }

export function calculateHte(input: HteInput, includeDistrict = false, profile: Profile = 'benchmark'): Calculation {
  const value = result([hteBase, hteRd, hteExit]);
  if (input.recognition === 'none') { value.notes.push('尚未通过国家级高企认定，不符合认定奖励条件。'); return finish(value, false, includeDistrict); }
  if (!input.recognition || input.priorRdWan === undefined || (input.recognition === 'first' && input.municipalValid === undefined)) {
    value.notes.push('认定基础奖励10万元；补全认定类型、上年度研发是否达到200万元，以及首次认定前是否属于有效期内市级高新技术企业。');
    return clarify(value, [
      ...(!input.recognition ? [{ name: 'hte.recognition', label: '国家级认定类型', type: 'enum' as const, options: ['first','renewal','none'] }] : []),
      ...(input.priorRdWan === undefined ? [numeric('hte.priorRdWan','上年度研发费用')] : []),
      ...(input.recognition !== 'renewal' && input.municipalValid === undefined ? [flag('hte.municipalValid','有效期内市级高新技术企业')] : [])
    ]);
  }
  add(value, input.recognition === 'renewal' ? '重新认定基础奖励' : '首次认定基础奖励', 10, hteBase);
  if (input.priorRdWan >= 200) add(value, '上年度研发达标叠加', 10, hteRd);
  if (input.recognition === 'first' && input.municipalValid) add(value, '市高出库首次衔接', 2, hteExit);
  if (input.recognition === 'renewal') value.notes.push('重新认定不适用首次衔接奖励。');
  value.notes.push('市级认定奖励免申即享，实拨以主管部门审核和批次为准。');
  return finish(value, true, includeDistrict);
}

export function calculateRd(input: RdInput, kind: 'rd' | 'rd_base' | 'rd_cap' = 'rd', profile: Profile = 'benchmark'): Calculation {
  const current = profile === 'official';
  const eligibilityAnchor = current ? currentEligibility : rdEligibility;
  const baseAnchor = current ? currentBase : rdBase;
  const value = result(current ? [baseAnchor, eligibilityAnchor] : [rdBase, rdEligibility, rdGrowth]);
  value.base_cap_wan = current ? 500 : input.doublingPlan === undefined ? undefined : input.doublingPlan ? 1000 : 500;
  if (kind === 'rd_cap') {
    value.notes.push(current ? '现行增量补助最高500万元；不沿用历史倍增上限，具体以年度申报通知为准。' : '常规基础补助最高500万元，先进制造业倍增计划最高1000万元；不是承诺实拨。');
    return value;
  }
  const excluded = input.nonTaxRdWan ?? 0;
  if (excluded) value.anchors.push(nontax);
  if (input.currentRdWan !== undefined && excluded > input.currentRdWan) {
    value.notes.push('不征税收入形成的研发费用不得大于当年研发费用，请核对。');
    return clarify(value, [numeric('rd.nonTaxRdWan','不征税收入形成的研发费用')]);
  }
  const basis = input.currentRdWan === undefined ? undefined : amount(input.currentRdWan - excluded);
  value.basis_wan = basis;
  if (excluded && basis !== undefined) value.notes.push(`扣除不征税收入形成的${excluded}万元研发费用，测算基数为${basis}万元。`);
  if (!current && input.aboveScaleIndustry === false) {
    value.notes.push('不是规上工业或规上软件和信息技术服务业企业，不符合该批次对象。');
    return finish(value, false);
  }
  if (input.timelyDeduction === false) { value.notes.push('未在5月31日年度汇算清缴截止前申报享受研发费用加计扣除，不符合。'); return finish(value, false); }
  if (!current && input.priorRdWan === 0) { value.notes.push('上年和当年均需有自主研发费用，即上一年均须有自主研发费用；零基期不符合。'); return finish(value, false); }
  if (basis !== undefined && basis <= 200) { value.notes.push(`自主研发费用${basis}万元，条件要求高于200万元，不符合。`); return finish(value, false); }
  if (!current && input.priorRdWan !== undefined && basis !== undefined && basis <= input.priorRdWan) { value.notes.push('当年自主研发费用未实现正增长，不符合。'); return finish(value, false); }
  const tier = current && basis !== undefined ? basis >= 100000 ? null : basis >= 50000 ? 300 : basis >= 20000 ? 200 : 0 : 0;
  const revenueQualified = input.annualRevenueWan === undefined ? undefined : input.annualRevenueWan >= 2000;
  if (current && tier === 0 && basis !== undefined && revenueQualified === false) { value.notes.push('年营业收入未达2000万元，且自主研发未达到大额分档条件。'); return finish(value, false); }

  const slots: Slot[] = [];
  if (!current && input.aboveScaleIndustry === undefined) slots.push(flag('rd.aboveScaleIndustry','是否为规上工业或规上软信企业'));
  if (current && tier === 0 && revenueQualified === undefined) slots.push(numeric('rd.annualRevenueWan','年度营业收入'));
  if ((kind !== 'rd_base' || current) && input.timelyDeduction === undefined) slots.push(flag('rd.timelyDeduction','是否在5月31日汇算清缴结束前完成加计扣除'));
  if (input.priorRdWan === undefined && (!current || (tier === 0 && revenueQualified !== false))) slots.push(numeric('rd.priorRdWan','上年度研发费用'));
  if (basis === undefined) slots.push(numeric('rd.currentRdWan','当年自主研发费用'));
  if (!current && kind === 'rd' && basis !== undefined && basis >= 10000 && input.doublingPlan === undefined) slots.push(flag('rd.doublingPlan','是否为先进制造业倍增计划企业'));
  if (slots.length || basis === undefined) {
    value.notes.push(current ? '请补充营业收入、上年度研发、当年度研发及汇算加计扣除时点。' : '请补全规上企业类型、上年度研发费用及5月31日汇算加计扣除状态。');
    return clarify(value, slots);
  }
  const previous = input.priorRdWan ?? 0;
  if (previous > 0) value.growth_percent = amount((basis - previous) / previous * 100);
  if (current) {
    if (tier === null) { value.action = 'partial_answer'; value.notes.push('研发达到10亿元，须另核各区或火炬管委会龙头企业专项规则与年度通知。'); return value; }
    const growthKnown = revenueQualified === true && input.priorRdWan !== undefined;
    const growthSubsidy = growthKnown ? Math.min(500, Math.max(0, Math.floor(amount(basis - previous) / 100) * 10)) : 0;
    if (tier === 0 && growthSubsidy === 0) { value.notes.push('研发增量未形成满100万元的补助阶梯。'); return finish(value, false); }
    add(value, growthSubsidy >= tier ? '增量补助上限估算' : '大额研发分档上限估算', Math.max(growthSubsidy, tier), baseAnchor);
    if (tier && !growthKnown && revenueQualified !== false) value.notes.push('仅列已知的大额研发分档。补充营业收入和上年度研发数据后，才能比较增量口径，两项不得叠加。');
    value.notes.push('金额为公开措施口径下的上限估算，实际资格、流程与实拨以年度申报通知和主管部门审核为准。');
    value.action = 'partial_answer'; value.amount_wan = Math.max(growthSubsidy, tier);
    return value;
  }
  // 阶梯按万元归一化；增长门槛用交叉乘积比较，避免20%/40%的浮点边界误判。
  const base = Math.min(input.doublingPlan ? 1000 : 500, Math.floor(basis / 200) * 10);
  add(value, '基础补助', base, rdBase);
  if (kind === 'rd') {
    if (basis > 1000) add(value, '超千万元研发追加', amount(base * 0.05), rdBase);
    const growth = amount((basis - previous) * 100);
    if (basis > 500 && growth > amount(previous * 20)) add(value, '高增长奖励', growth > amount(previous * 40) ? 50 : 30, rdGrowth);
    value.notes.push(`自主研发增速${value.growth_percent}%；实拨以主管部门审核及财政预算为准。`);
  } else if (input.timelyDeduction === undefined) value.notes.push('仅测算基础补助，不代表具备资格；仍须核实5月31日汇算加计扣除。');
  return finish(value, kind === 'rd' || input.timelyDeduction === true);
}

export function calculateSubsidy(input: CalculationInput, profile: Profile = 'benchmark'): Calculation {
  if (input.kind === 'rd' || input.kind === 'rd_base' || input.kind === 'rd_cap') return calculateRd(input.rd ?? {}, input.kind, profile);
  if (input.kind === 'hte') return calculateHte(input.hte ?? {}, input.includeDistrict, profile);
  if (input.kind === 'incubation') {
    const value = result([incubate]);
    const { parentValid, subsidiaryFirst, ownershipPercent } = input.hte ?? {};
    if (parentValid === false || subsidiaryFirst === false || (ownershipPercent !== undefined && ownershipPercent < 30)) { value.notes.push('有效母企业、子企业首次国家级认定及持股不低于30%须同时满足。'); return finish(value, false); }
    const slots = [ ...(parentValid === undefined ? [flag('hte.parentValid','母企业国家高企资格有效')] : []), ...(subsidiaryFirst === undefined ? [flag('hte.subsidiaryFirst','子企业首次认定')] : []), ...(ownershipPercent === undefined ? [{ name:'hte.ownershipPercent',label:'持股比例（%）',type:'number' as const }] : []) ];
    if (slots.length) return clarify(value, slots);
    add(value, '孵化奖励', 20, incubate); return finish(value, true, input.includeDistrict);
  }
  if (input.kind === 'sme_giant' || input.kind === 'sme_reserve') {
    const isGiant = input.kind === 'sme_giant';
    const anchor = isGiant ? giant : reserve;
    const qualified = isGiant ? input.firstGiant : input.reserveQualified;
    const value = result([anchor]);
    if (qualified === undefined) return clarify(value, [flag(isGiant ? 'firstGiant' : 'reserveQualified',isGiant ? '是否首次认定小巨人' : '是否纳入重点支持名单')]);
    if (qualified) add(value, isGiant ? '首次认定市级一次性奖励' : '按培育绩效分三年最高奖补', isGiant ? 50 : 30, anchor);
    if (!isGiant) value.notes.push('培育奖补依绩效评定，不是无条件一次发放。');
    if (profile === 'official' && isGiant && qualified) value.notes.push('文件另列区级一次性50万元标准，实际属地兑现须查批次，不计入市级测算。');
    return finish(value, qualified, input.includeDistrict);
  }

  const value = calculateHte(input.hte ?? {}, false, profile);
  value.anchors.push(giant, mutex);
  if (value.action === 'clarify_slots') return value;
  if (input.firstGiant === undefined) return clarify({ ...value, amount_wan: undefined, city_verified_wan: null }, [flag('firstGiant','是否首次认定小巨人')]);
  if (value.amount_wan !== undefined) value.notes.push(`国家级高企认定奖励小计${value.amount_wan}万元。`);
  if (input.firstGiant) add(value, '首次小巨人市级认定奖励', 50, giant);
  if (profile === 'official') {
    value.anchors = value.anchors.filter((id) => id !== mutex);
    value.anchors.push('xk2026-2#duplicate-funding');
    value.notes.push('市级研补与市级同类研发补助按申报年度查重，就高不重复；市级科技计划及产学研项目资金按规定从基数扣除。不将待确认的专项金额并入合计。');
    const known = finish(value, true, input.includeDistrict);
    known.action = 'partial_answer'; return known;
  }
  const rd = input.estimatedInclusiveRdWan, other = input.competingRdWan;
  const missing = [ ...(rd === undefined ? [numeric('estimatedInclusiveRdWan','普惠研发补助测算额')] : []), ...(other === undefined ? [numeric('competingRdWan','专项研发补助额')] : []), ...(input.sameExpense === undefined ? [flag('sameExpense','两项是否资助同一研发事项')] : []) ];
  if (missing.length || rd === undefined || other === undefined) return clarify({ ...value, amount_wan: undefined, city_verified_wan: null }, missing);
  value.existing_rd_wan = other;
  const additional = input.sameExpense ? Math.max(0, rd - other) : rd;
  value.withheld_rd_wan = rd - additional;
  value.notes.push(input.sameExpense ? `同一研发事项就高不重复；专项已获${other}万元，普惠测算${rd}万元，本次新增至多${additional}万元，实际是否补差以项目通知为准。两项不重复享受。` : '独立研发事项仍须核对项目查重条件。');
  if (additional) add(value, '普惠研发预计新增', additional, mutex);
  return finish(value, value.items.length > 0, input.includeDistrict);
}
