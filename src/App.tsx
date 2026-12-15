import React, { useMemo, useState, useEffect } from 'react';
import { calculateNetSalary } from './calc';

interface SavedRecord {
  id: string;
  annualManwon: number;
  dependents: number;
  netMonthly: number;
  savedAt: string;
}

const STORAGE_KEY = 'toss_salary_history_v1';
const fmt = (n: number) => n.toLocaleString('ko-KR');

export function App() {
  const [annualInput, setAnnualInput] = useState('5000');
  const [nonTaxableInput, setNonTaxableInput] = useState('20');
  const [dependents, setDependents] = useState(1);
  const [step, setStep] = useState<'input' | 'result'>('input');
  const [toast, setToast] = useState('');
  const [history, setHistory] = useState<SavedRecord[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 2000);
    return () => clearTimeout(t);
  }, [toast]);

  const parsedAnnual = Number(annualInput.replace(/[^0-9.]/g, '')) || 0;
  const parsedNonTax = Number(nonTaxableInput.replace(/[^0-9.]/g, '')) || 0;

  const result = useMemo(
    () =>
      calculateNetSalary({
        annualManwon: parsedAnnual,
        nonTaxableManwon: parsedNonTax,
        dependents,
      }),
    [parsedAnnual, parsedNonTax, dependents]
  );

  const handleCalculate = () => {
    if (parsedAnnual <= 0) return;
    setStep('result');
    const next: SavedRecord[] = [
      {
        id: String(Date.now()),
        annualManwon: parsedAnnual,
        dependents,
        netMonthly: result.netMonthly,
        savedAt: new Date().toLocaleDateString('ko-KR', { month: 'numeric', day: 'numeric' }),
      },
      ...history.filter((h) => !(h.annualManwon === parsedAnnual && h.dependents === dependents)),
    ].slice(0, 5);
    setHistory(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {}
  };

  const handleCopy = async () => {
    const text = `연봉 ${fmt(parsedAnnual)}만원 예상 월 실수령액: ${fmt(result.netMonthly)}원 (총 공제 ${fmt(result.totalDeduction)}원, 실효공제율 ${result.effectiveRate}%)`;
    try {
      await navigator.clipboard.writeText(text);
      setToast('결과를 복사했어요');
    } catch {
      setToast('복사 권한을 확인해 주세요');
    }
  };

  return (
    <div style={styles.page}>
      <div style={styles.container}>
        <h1 style={styles.title}>월급 실수령액 계산기</h1>
        <p style={styles.sub}>2026년 4대보험·간이세액 기준 예상 금액</p>

        {step === 'input' ? (
          <>
            <div style={styles.card}>
              <label style={styles.label}>세전 연봉 (만원)</label>
              <input
                style={styles.input}
                type="text"
                inputMode="decimal"
                value={annualInput}
                onChange={(e) => setAnnualInput(e.target.value.replace(/[^0-9.]/g, ''))}
                placeholder="예: 5000"
              />
              <div style={styles.presets}>
                {[3600, 4500, 5000, 6000, 8000].map((v) => (
                  <button
                    key={v}
                    type="button"
                    style={styles.presetBtn}
                    onClick={() => setAnnualInput(String(v))}
                  >
                    {fmt(v)}만
                  </button>
                ))}
              </div>

              <div style={styles.row2}>
                <div style={{ flex: 1 }}>
                  <label style={styles.label}>비과세 식대 (만원)</label>
                  <input
                    style={styles.input}
                    type="text"
                    inputMode="numeric"
                    value={nonTaxableInput}
                    onChange={(e) => setNonTaxableInput(e.target.value.replace(/[^0-9]/g, ''))}
                  />
                </div>
                <div style={{ flex: 1 }}>
                  <label style={styles.label}>부양가족 (본인 포함)</label>
                  <select
                    style={styles.input}
                    value={dependents}
                    onChange={(e) => setDependents(Number(e.target.value))}
                  >
                    {[1, 2, 3, 4, 5].map((n) => (
                      <option key={n} value={n}>
                        {n}명
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <button
              type="button"
              style={{
                ...styles.primaryBtn,
                opacity: parsedAnnual > 0 ? 1 : 0.45,
              }}
              onClick={handleCalculate}
              disabled={parsedAnnual <= 0}
            >
              실수령액 계산하기
            </button>

            <div style={styles.card}>
              <div style={styles.label}>최근 비교 기록</div>
              {history.length === 0 ? (
                <div style={styles.empty}>아직 계산한 기록이 없어요</div>
              ) : (
                history.map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    style={styles.histRow}
                    onClick={() => {
                      setAnnualInput(String(h.annualManwon));
                      setDependents(h.dependents);
                      setStep('result');
                    }}
                  >
                    <span>
                      연봉 {fmt(h.annualManwon)}만원 · {h.dependents}인
                    </span>
                    <strong style={{ color: '#3182F6' }}>월 {fmt(h.netMonthly)}원</strong>
                  </button>
                ))
              )}
            </div>
          </>
        ) : (
          <>
            <div style={styles.card}>
              <div style={styles.label}>예상 월 실수령액</div>
              <div style={styles.bigNum}>{fmt(result.netMonthly)}원</div>
              <div style={styles.basis}>
                <div>세전 월급 {fmt(result.grossMonthly)}원 · 공제 합계 {fmt(result.totalDeduction)}원 ({result.effectiveRate}%)</div>
                <div>국민연금 {fmt(result.pension)}원 · 건강·장기요양 {fmt(result.health + result.longTermCare)}원</div>
                <div>고용보험 {fmt(result.employment)}원 · 소득세·지방세 {fmt(result.incomeTax + result.localTax)}원</div>
              </div>

              <details style={styles.details}>
                <summary style={styles.summary}>계산식 보기</summary>
                <div style={styles.formula}>
                  과세급여 = (연봉 ÷ 12) − 비과세 식대({fmt(parsedNonTax)}만원)
                  <br />
                  국민연금 4.5% · 건강보험 3.545% · 장기요양 12.95% · 고용보험 0.9%
                </div>
              </details>
            </div>

            <button type="button" style={styles.primaryBtn} onClick={handleCopy}>
              결과 복사하기
            </button>
            <button
              type="button"
              style={styles.secondaryBtn}
              onClick={() => setStep('input')}
            >
              다시 계산하기
            </button>
          </>
        )}

        <p style={styles.disclaimer}>
          예상 금액은 참고용이며 실제 급여명세서와 차이가 있을 수 있습니다.
        </p>

        <div id="ad-slot" style={styles.adSlot} />
      </div>

      {toast && <div style={styles.toast}>{toast}</div>}
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  page: {
    minHeight: '100vh',
    background: '#F2F4F6',
    color: '#191F28',
    fontFamily: '-apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", sans-serif',
  },
  container: {
    maxWidth: 390,
    margin: '0 auto',
    padding: '20px 20px 28px',
    boxSizing: 'border-box',
  },
  title: { margin: 0, fontSize: 23, fontWeight: 700, letterSpacing: '-0.02em' },
  sub: { margin: '6px 0 16px', fontSize: 13, color: '#8B95A1' },
  card: {
    background: '#FFFFFF',
    borderRadius: 18,
    border: '1px solid #E5E8EB',
    padding: 18,
    marginBottom: 12,
  },
  label: { display: 'block', fontSize: 13, fontWeight: 600, color: '#8B95A1', marginBottom: 8 },
  input: {
    width: '100%',
    height: 48,
    borderRadius: 12,
    border: '1px solid #E5E8EB',
    padding: '0 14px',
    fontSize: 17,
    fontWeight: 700,
    color: '#191F28',
    background: '#F9FAFB',
    boxSizing: 'border-box',
  },
  presets: { display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 10, marginBottom: 14 },
  presetBtn: {
    padding: '7px 10px',
    borderRadius: 8,
    border: '1px solid #E5E8EB',
    background: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: 600,
    color: '#191F28',
    cursor: 'pointer',
  },
  row2: { display: 'flex', gap: 10 },
  primaryBtn: {
    width: '100%',
    height: 54,
    borderRadius: 14,
    border: 'none',
    background: '#3182F6',
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 700,
    marginBottom: 10,
    cursor: 'pointer',
  },
  secondaryBtn: {
    width: '100%',
    height: 52,
    borderRadius: 14,
    border: '1px solid #E5E8EB',
    background: '#FFFFFF',
    color: '#191F28',
    fontSize: 15,
    fontWeight: 700,
    marginBottom: 12,
    cursor: 'pointer',
  },
  bigNum: { fontSize: 34, fontWeight: 800, color: '#3182F6', margin: '4px 0 12px', letterSpacing: '-0.02em' },
  basis: { fontSize: 13.5, lineHeight: 1.65, color: '#191F28' },
  details: { marginTop: 12, paddingTop: 10, borderTop: '1px solid #E5E8EB' },
  summary: { fontSize: 13, fontWeight: 600, color: '#8B95A1', cursor: 'pointer' },
  formula: { marginTop: 8, fontSize: 12.5, color: '#8B95A1', lineHeight: 1.5 },
  histRow: {
    width: '100%',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '12px 0',
    border: 'none',
    borderBottom: '1px solid #F2F4F6',
    background: 'transparent',
    fontSize: 14,
    color: '#191F28',
    cursor: 'pointer',
  },
  empty: { fontSize: 13.5, color: '#8B95A1', padding: '8px 0' },
  disclaimer: { fontSize: 12, color: '#8B95A1', textAlign: 'center', margin: '8px 0 16px' },
  adSlot: { height: 60 },
  toast: {
    position: 'fixed',
    bottom: 84,
    left: '50%',
    transform: 'translateX(-50%)',
    background: '#191F28',
    color: '#FFFFFF',
    padding: '10px 16px',
    borderRadius: 999,
    fontSize: 13,
    fontWeight: 600,
  },
};
