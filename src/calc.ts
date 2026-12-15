export interface SalaryInput {
  annualManwon: number;
  nonTaxableManwon: number;
  dependents: number;
}

export interface SalaryResult {
  grossMonthly: number;
  taxableMonthly: number;
  pension: number;
  health: number;
  longTermCare: number;
  employment: number;
  incomeTax: number;
  localTax: number;
  totalDeduction: number;
  netMonthly: number;
  effectiveRate: number;
}

const MAX_ANNUAL_MANWON = 100000; // 10억 원 상한 방어

function clampNumber(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.min(max, Math.max(min, v));
}

/**
 * 2026년 기준 월 예상 실수령액 순수 계산 함수
 * - 국민연금: 기준소득월액 상한(617만 원)·하한(39만 원) 반영, 4.5%
 * - 건강보험: 3.545%, 장기요양보험: 건강보험료의 12.95%
 * - 고용보험: 0.9%
 * - 근로소득세: 과세표준 구간별 근사 + 부양가족 인적공제(1인당 150만 원 연 환산) 반영
 */
export function calculateNetSalary(input: SalaryInput): SalaryResult {
  const annualManwon = clampNumber(input.annualManwon, 0, MAX_ANNUAL_MANWON);
  const nonTaxableManwon = clampNumber(input.nonTaxableManwon, 0, 100);
  const dependents = Math.round(clampNumber(input.dependents, 1, 10));

  const grossMonthly = Math.round((annualManwon * 10000) / 12);
  if (grossMonthly <= 0) {
    return {
      grossMonthly: 0,
      taxableMonthly: 0,
      pension: 0,
      health: 0,
      longTermCare: 0,
      employment: 0,
      incomeTax: 0,
      localTax: 0,
      totalDeduction: 0,
      netMonthly: 0,
      effectiveRate: 0,
    };
  }

  const nonTaxableMonthly = Math.min(grossMonthly, Math.round(nonTaxableManwon * 10000));
  const taxableMonthly = Math.max(0, grossMonthly - nonTaxableMonthly);

  const pensionBase = taxableMonthly > 0 ? Math.min(6170000, Math.max(390000, taxableMonthly)) : 0;
  const pension = Math.floor((pensionBase * 0.045) / 10) * 10;
  const health = Math.floor((taxableMonthly * 0.03545) / 10) * 10;
  const longTermCare = Math.floor((health * 0.1295) / 10) * 10;
  const employment = Math.floor((taxableMonthly * 0.009) / 10) * 10;

  // 연간 과세급여 기준 간이세액 근사
  const annualTaxable = taxableMonthly * 12;
  let earnedDeduction = 0;
  if (annualTaxable <= 5000000) {
    earnedDeduction = annualTaxable * 0.7;
  } else if (annualTaxable <= 15000000) {
    earnedDeduction = 3500000 + (annualTaxable - 5000000) * 0.4;
  } else if (annualTaxable <= 45000000) {
    earnedDeduction = 7500000 + (annualTaxable - 15000000) * 0.15;
  } else if (annualTaxable <= 100000000) {
    earnedDeduction = 12000000 + (annualTaxable - 45000000) * 0.05;
  } else {
    earnedDeduction = 14750000 + (annualTaxable - 100000000) * 0.02;
  }

  const personalDeduction = dependents * 1500000;
  const annualIns = (pension + health + longTermCare + employment) * 12;
  const taxBase = Math.max(0, annualTaxable - earnedDeduction - personalDeduction - annualIns - 1300000);

  let calcTax = 0;
  if (taxBase <= 14000000) {
    calcTax = taxBase * 0.06;
  } else if (taxBase <= 50000000) {
    calcTax = 840000 + (taxBase - 14000000) * 0.15;
  } else if (taxBase <= 88000000) {
    calcTax = 6240000 + (taxBase - 50000000) * 0.24;
  } else if (taxBase <= 150000000) {
    calcTax = 15360000 + (taxBase - 88000000) * 0.35;
  } else {
    calcTax = 37060000 + (taxBase - 150000000) * 0.38;
  }

  // 근로소득세액공제
  const taxCredit = calcTax <= 1300000
    ? calcTax * 0.55
    : 715000 + (calcTax - 1300000) * 0.3;
  const finalAnnualTax = Math.max(0, calcTax - Math.min(taxCredit, 740000));

  const incomeTax = Math.floor((finalAnnualTax / 12) / 10) * 10;
  const localTax = Math.floor((incomeTax * 0.1) / 10) * 10;

  const totalDeduction = pension + health + longTermCare + employment + incomeTax + localTax;
  const netMonthly = Math.max(0, grossMonthly - totalDeduction);
  const effectiveRate = grossMonthly > 0 ? Math.round((totalDeduction / grossMonthly) * 1000) / 10 : 0;

  return {
    grossMonthly,
    taxableMonthly,
    pension,
    health,
    longTermCare,
    employment,
    incomeTax,
    localTax,
    totalDeduction,
    netMonthly,
    effectiveRate,
  };
}
