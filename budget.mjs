// 여행 모바일 데이터 예산 계산 (순수 함수). 단위: MB, 분/일.
export const ITEMS = [
  { key: 'map', label: 'Maps & navigation', rate: 0.5, minutes: 60 },   // MB/min, 기본 분/일
  { key: 'sns', label: 'Social & messaging', rate: 4, minutes: 60 },
  { key: 'video', label: 'Video streaming (480p–720p)', rate: 10, minutes: 30 },
  { key: 'call', label: 'Video calls', rate: 8, minutes: 10 },
];
export const MULTIPLIERS = { min: 1, rec: 1.25, buffer: 1.5 };
export const PLAN_GB = [1, 3, 5, 10, 20, 30, 50, 100];

export function defaults() {
  return { days: 7, wifi: 50, items: ITEMS.map((i) => ({ ...i })) };
}

function num(v, name, lo, hi) {
  const n = Number(v);
  if (!Number.isFinite(n) || n < lo || n > hi) throw new RangeError(`${name} must be a number in ${lo}..${hi}`);
  return n;
}

// input: { days, wifi(0..100, Wi-Fi로 쓰는 비중 %), items:[{key,label,rate,minutes}] }
export function calculate(input) {
  const days = num(input.days, 'days', 1, 365);
  const wifi = num(input.wifi, 'wifi', 0, 100);
  const cellular = 1 - wifi / 100;
  const rows = input.items.map((it) => {
    const rate = num(it.rate, `${it.key} rate`, 0, 1000);
    const minutes = num(it.minutes, `${it.key} minutes`, 0, 1440);
    const dailyMB = rate * minutes;
    return { key: it.key, label: it.label, dailyMB, totalMB: dailyMB * days * cellular };
  });
  const base = rows.reduce((s, r) => s + r.totalMB, 0);
  for (const r of rows) r.share = base > 0 ? r.totalMB / base : 0;
  const gb = (m) => m / 1024;
  const range = { min: gb(base * MULTIPLIERS.min), rec: gb(base * MULTIPLIERS.rec), buffer: gb(base * MULTIPLIERS.buffer) };
  return { days, wifi, rows, baseMB: base, range, plan: planFor(range.rec), perDayGB: gb(base / days) };
}

// 권장량 이상인 가장 작은 흔한 요금제 용량(GB). 최대 초과 시 null.
export function planFor(gb) {
  if (gb <= 0) return PLAN_GB[0];
  return PLAN_GB.find((p) => p >= gb) ?? null;
}

export function toCsv(result) {
  const esc = (v) => { const s = String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const out = [['item', 'daily_mb', 'cellular_total_mb', 'share_percent'].join(',')];
  for (const r of result.rows) out.push([esc(r.label), r.dailyMB.toFixed(1), r.totalMB.toFixed(1), (r.share * 100).toFixed(1)].join(','));
  out.push(['TOTAL', '', result.baseMB.toFixed(1), result.baseMB > 0 ? '100.0' : '0.0'].join(','));
  out.push('');
  out.push(['days', result.days].join(','), ['wifi_percent', result.wifi].join(','));
  out.push(['min_gb', result.range.min.toFixed(2)].join(','), ['recommended_gb', result.range.rec.toFixed(2)].join(','), ['buffer_gb', result.range.buffer.toFixed(2)].join(','));
  out.push(['suggested_plan_gb', result.plan ?? '>100'].join(','));
  return out.join('\n') + '\n';
}
