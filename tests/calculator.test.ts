import { describe, expect, it } from 'vitest';
import { calculateHte, calculateRd, calculateSubsidy } from '../src/lib/rules/calculator';

const rd = { aboveScaleIndustry:true,timelyDeduction:true,priorRdWan:480,currentRdWan:600,doublingPlan:false };
describe('确定性测算边界（万元）', () => {
  it('高企200万含临界，研补200万不含临界', () => {
    expect(calculateHte({recognition:'first',priorRdWan:200,municipalValid:true}).amount_wan).toBe(22);
    expect(calculateHte({recognition:'first',priorRdWan:199.9999,municipalValid:true}).amount_wan).toBe(12);
    expect(calculateRd({...rd,priorRdWan:150,currentRdWan:200}).amount_wan).toBe(0);
    expect(calculateRd({...rd,priorRdWan:150,currentRdWan:200.001}).amount_wan).toBe(10);
  });
  it.each([[0,350],[300,250],[300,300]])('基期或增长校验 %s → %s', (priorRdWan,currentRdWan) => {
    expect(calculateRd({...rd,priorRdWan,currentRdWan}).eligible).toBe(false);
  });
  it('非规上与逾期分别否决，缺参仅询问不承诺', () => {
    expect(calculateRd({...rd,aboveScaleIndustry:false}).amount_wan).toBe(0);
    expect(calculateRd({...rd,timelyDeduction:false}).amount_wan).toBe(0);
    expect(calculateRd({currentRdWan:650})).toMatchObject({action:'clarify_slots',eligible:null});
    expect(calculateHte({}).slots.map((slot) => slot.name)).toContain('hte.priorRdWan');
  });
  it('分档拆解60与113；20%、40%、500、1000边界', () => {
    expect(calculateRd(rd).amount_wan).toBe(60);
    expect(calculateRd({...rd,priorRdWan:800,currentRdWan:1200}).items.map((item) => item.amount_wan)).toEqual([60,3,50]);
    expect(calculateRd({...rd,priorRdWan:500,currentRdWan:600}).amount_wan).toBe(30);
    expect(calculateRd({...rd,priorRdWan:500,currentRdWan:700}).amount_wan).toBe(60);
    expect(calculateRd({...rd,priorRdWan:200,currentRdWan:500}).amount_wan).toBe(20);
    expect(calculateRd({...rd,priorRdWan:900,currentRdWan:1000}).amount_wan).toBe(50);
  });
  it('常规与倍增上限、不征税扣减', () => {
    expect(calculateRd({...rd,priorRdWan:22000,currentRdWan:24000},'rd').items[0].amount_wan).toBe(500);
    expect(calculateRd({...rd,priorRdWan:22000,currentRdWan:24000,doublingPlan:true},'rd').items[0].amount_wan).toBe(1000);
    expect(calculateRd({...rd,priorRdWan:11000,currentRdWan:13000,doublingPlan:true},'rd_cap').base_cap_wan).toBe(1000);
    expect(calculateRd({...rd,priorRdWan:300,currentRdWan:450,nonTaxRdWan:100},'rd_base')).toMatchObject({basis_wan:350,amount_wan:10});
    expect(calculateRd({...rd,nonTaxRdWan:601}).action).toBe('clarify_slots');
  });
  it('重新认定、30%孵化、首次小巨人与后备分三年', () => {
    expect(calculateHte({recognition:'renewal',priorRdWan:200,municipalValid:true}).amount_wan).toBe(20);
    const hte = {parentValid:true,subsidiaryFirst:true,ownershipPercent:30};
    expect(calculateSubsidy({kind:'incubation',hte}).amount_wan).toBe(20);
    expect(calculateSubsidy({kind:'incubation',hte:{...hte,ownershipPercent:29.99}}).amount_wan).toBe(0);
    expect(calculateSubsidy({kind:'sme_giant',firstGiant:true}).amount_wan).toBe(50);
    expect(calculateSubsidy({kind:'sme_giant',firstGiant:false}).amount_wan).toBe(0);
    expect(calculateSubsidy({kind:'sme_reserve',reserveQualified:true}).amount_wan).toBe(30);
  });
  it('同研发事项不重复累计，区级待确认不进合计', () => {
    const input = {kind:'portfolio',hte:{recognition:'first',priorRdWan:500,municipalValid:false},firstGiant:true,competingRdWan:40,estimatedInclusiveRdWan:30,sameExpense:true} as const;
    expect(calculateSubsidy(input)).toMatchObject({amount_wan:70,existing_rd_wan:40,withheld_rd_wan:30});
    expect(calculateSubsidy({...input,estimatedInclusiveRdWan:60}).amount_wan).toBe(90);
    expect(calculateHte(input.hte,true)).toMatchObject({action:'partial_answer',city_verified_wan:20,district_pending:true});
  });
  it('官方口径不沿用已废止的研发总量阶梯', () => {
    expect(calculateRd(rd,'rd','official').action).toBe('clarify_slots');
    expect(calculateRd({...rd,annualRevenueWan:2100},'rd','official')).toMatchObject({action:'partial_answer',amount_wan:10,city_verified_wan:null});
  });
  it('现行大额分档独立于增量门槛，择一不叠加', () => {
    expect(calculateRd({currentRdWan:20000,annualRevenueWan:1999,timelyDeduction:true},'rd','official').amount_wan).toBe(200);
    expect(calculateRd({currentRdWan:50000,annualRevenueWan:2500,priorRdWan:47000,timelyDeduction:true},'rd','official').amount_wan).toBe(300);
    expect(calculateRd({currentRdWan:100000,timelyDeduction:true},'rd','official')).toMatchObject({action:'partial_answer',items:[]});
  });
});
