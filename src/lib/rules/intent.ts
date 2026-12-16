import type { CalculationInput, HteInput, RdInput } from '../types';

const cash = '(\\d+(?:\\.\\d+)?)\\s*(亿元?|万元?|元)';
const toWan = (value: string, unit: string) => Number((Number(value) * (unit.startsWith('亿') ? 10000 : unit.startsWith('万') ? 1 : 0.0001)).toFixed(6));
function moneyAfter(query: string, start: string): number | undefined {
  const hit = query.match(new RegExp(`(?:${start})[^，。；、\\d]{0,28}${cash}`));
  return hit ? toWan(hit[1], hit[2]) : undefined;
}

export function inferCalculation(query: string): CalculationInput | undefined {
  const district = /翔安区级|区级.{0,14}合计|市级和翔安/.test(query);
  const first = /首次|第一次/.test(query);
  const renewal = /重[新复]认定|重认|到期.{0,8}认定/.test(query);
  const municipalValid = /非市高出库|不在市高|不是市高/.test(query) ? false : /市级高企有效期|市级高新技术企业有效|仍在市高库/.test(query) ? true : undefined;
  const prior = moneyAfter(query, '上年度|上一年度|去年|上年');
  const hte: HteInput = { recognition: renewal ? 'renewal' : first ? 'first' : undefined, municipalValid, priorRdWan: prior };
  if (/就高不重复|哪些能叠加/.test(query) && /高企/.test(query) && /小巨人/.test(query)) {
    return { kind: 'portfolio', hte, firstGiant: /首次.{0,18}小巨人/.test(query), competingRdWan: moneyAfter(query, '产业专项研发补助|专项研发补助'), estimatedInclusiveRdWan: moneyAfter(query, '普惠测算额|普惠研发补助'), sameExpense: /另一项.{0,16}研发补助/.test(query) ? true : undefined, includeDistrict: district };
  }
  if (/孵化|小巨人|税率|结转|亏钱|占比|有效期内吗|市高库里/.test(query)) return undefined;
  if (/高企|高新技术企业/.test(query) && (district || /准备.{0,8}评|合计|总共|叠加.{0,8}10万/.test(query))) return { kind: 'hte', hte, includeDistrict: district };
  if (!/研发|研补/.test(query) || /更正申报|旧标准|旧的|申报通知|报表|哪个官方|线上.{0,5}提交|3月份/.test(query)) return undefined;
  const current = moneyAfter(query, '今年|当年|本年|账面自主研发总额');
  if (current === undefined && !/帮我算|基础补助上限/.test(query)) return undefined;
  const negative = /不是规上|非规上|未达规上|未在.{0,10}加计扣除/.test(query);
  const scale = /规上.{0,4}(?:工业|软件|软信|制造)/.test(query);
  const date = query.match(/(\d{1,2})月(\d{1,2})日(?!前)/);
  const hasDeduction = /加计扣除/.test(query);
  const timing = /未.{0,8}(?:按时|完成).{0,12}加计扣除|逾期/.test(query) ? false : hasDeduction && /按时|5月31日前|5·31前/.test(query) ? true : hasDeduction && date ? (+date[1] < 5 || (+date[1] === 5 && +date[2] <= 31)) : undefined;
  const rd: RdInput = {
    aboveScaleIndustry: negative ? false : scale ? true : undefined, timelyDeduction: timing, priorRdWan: prior, currentRdWan: current,
    nonTaxRdWan: /不征税收入/.test(query) ? moneyAfter(query, '其中有|其中') : undefined,
    doublingPlan: /非倍增|未入选倍增/.test(query) ? false : /倍增计划.{0,4}入选|入选.{0,12}倍增计划/.test(query) ? true : undefined,
    annualRevenueWan: moneyAfter(query, '年度营业收入|年营收|营业收入')
  };
  return { kind: /基础补助上限/.test(query) ? 'rd_cap' : /不征税收入.*基数|基数.*基础补助/.test(query) ? 'rd_base' : 'rd', rd, includeDistrict: district };
}
