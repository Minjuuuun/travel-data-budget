import { calculate, defaults, toCsv } from './budget.mjs';

const $ = (id) => document.getElementById(id);
const d = defaults();
let last = null;

for (const it of d.items) {
  const tr = document.createElement('tr');
  const name = document.createElement('td'); name.textContent = it.label;
  const mk = (field, max) => {
    const td = document.createElement('td'); const i = document.createElement('input');
    Object.assign(i, { type: 'number', min: 0, max, step: field === 'rate' ? 0.1 : 5, value: it[field] });
    i.dataset.key = it.key; i.dataset.field = field; i.setAttribute('aria-label', `${it.label} ${field === 'rate' ? 'MB per minute' : 'minutes per day'}`);
    i.addEventListener('input', update); td.append(i); return td;
  };
  tr.append(name, mk('minutes', 1440), mk('rate', 1000));
  $('items').append(tr);
}
$('days').addEventListener('input', update);
$('wifi').addEventListener('input', update);

const fmt = (gb) => (gb < 0.1 && gb > 0 ? '<0.1 GB' : `${gb.toFixed(gb < 10 ? 1 : 0)} GB`);

function update() {
  $('wifiOut').textContent = `${$('wifi').value}%`;
  const items = d.items.map((it) => {
    const g = (f) => document.querySelector(`input[data-key="${it.key}"][data-field="${f}"]`).value;
    return { ...it, minutes: g('minutes'), rate: g('rate') };
  });
  try {
    last = calculate({ days: $('days').value, wifi: $('wifi').value, items });
  } catch (e) {
    $('msg').textContent = 'Please enter valid numbers (days 1–365, minutes 0–1440, MB/min ≥ 0).'; last = null; return;
  }
  $('msg').textContent = '';
  $('rMin').textContent = fmt(last.range.min);
  $('rRec').textContent = fmt(last.range.rec);
  $('rBuf').textContent = fmt(last.range.buffer);
  $('plan').textContent = last.plan ? `Closest common plan size: ${last.plan} GB or larger.` : 'Above 100 GB — consider an unlimited plan.';
  const tb = $('rows'); tb.replaceChildren();
  for (const r of last.rows) {
    const tr = document.createElement('tr');
    [r.label, `${(r.totalMB / 1024).toFixed(2)} GB`, `${(r.share * 100).toFixed(0)}%`].forEach((v) => { const td = document.createElement('td'); td.textContent = v; tr.append(td); });
    tb.append(tr);
  }
}

$('csv').addEventListener('click', () => {
  if (!last) return;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([toCsv(last)], { type: 'text/csv' }));
  a.download = 'travel-data-budget.csv'; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});
update();
