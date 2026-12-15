import { describe, it, expect } from 'vitest';
import { calculateNetSalary } from './calc';

describe('calculateNetSalary', () => {
  it('handles 0 and negative inputs safely', () => {
    const zero = calculateNetSalary({ annualManwon: 0, nonTaxableManwon: 20, dependents: 1 });
    expect(zero.netMonthly).toBe(0);
    expect(zero.totalDeduction).toBe(0);

    const neg = calculateNetSalary({ annualManwon: -5000, nonTaxableManwon: -10, dependents: 0 });
    expect(neg.netMonthly).toBe(0);
  });

  it('handles decimal and very large inputs without NaN', () => {
    const dec = calculateNetSalary({ annualManwon: 4550.5, nonTaxableManwon: 20, dependents: 1 });
    expect(dec.netMonthly).toBeGreaterThan(3000000);
    expect(Number.isFinite(dec.effectiveRate)).toBe(true);

    const huge = calculateNetSalary({ annualManwon: 9999999, nonTaxableManwon: 20, dependents: 1 });
    expect(huge.netMonthly).toBeGreaterThan(0);
  });

  it('calculates reasonable net salary for 5,000만원', () => {
    const res = calculateNetSalary({ annualManwon: 5000, nonTaxableManwon: 20, dependents: 1 });
    expect(res.grossMonthly).toBe(4166667);
    expect(res.netMonthly).toBeGreaterThan(3400000);
    expect(res.netMonthly).toBeLessThan(3800000);
  });
});
