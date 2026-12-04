// Чётко — учёт расходов. Без фреймворков: весь код здесь, данные в localStorage.
// Суммы хранятся целыми числами в сумах. Ввод — в тысячах: «15» = 15 000, «15,5» = 15 500.

const KEY = 'chetko-v2';
const OLD_KEYS = ['chetkо-expenses-v1', 'chetko-expenses-v1']; // первая — с русской «о», как в старой версии
const META_KEY = 'chetko-meta';
const MAX_INT_DIGITS = 7; // до 9 999 999 тыс. = ~10 млрд сум

const $ = (s) => document.querySelector(s);
const nf = new Intl.NumberFormat('ru-RU');
const fmt = (n) => nf.format(n);
const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const uid = () => globalThis.crypto?.randomUUID?.() ?? `e-${Date.now()}-${Math.random().toString(16).slice(2)}`;
const plural = (n, one, few, many) => {
  const a = n % 10, b = n % 100;
  return a === 1 && b !== 11 ? one : a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many;
};

/* ---------- Даты ---------- */
const p2 = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const today = () => iso(new Date());
const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / 864e5) + 1;
const dfShort = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short' });
const dfLong = new Intl.DateTimeFormat('ru-RU', { weekday: 'short', day: 'numeric', month: 'long' });
const dfMonth = new Intl.DateTimeFormat('ru-RU', { month: 'long' });
const short = (s) => dfShort.format(parse(s)).replace('.', '');
function dayTitle(s) {
  const t = today();
  if (s === t) return 'Сегодня';
  if (s === addDays(t, -1)) return 'Вчера';
  const d = parse(s);
  const label = cap(dfLong.format(d));
  return d.getFullYear() === new Date().getFullYear() ? label : `${label} ${d.getFullYear()}`;
}

/* ---------- Хранилище ---------- */
function normalize(e, mult = 1) {
  if (!e || typeof e !== 'object') return null;
  let a = typeof e.amount === 'number' ? e.amount : Number(String(e.amount ?? '').replace(/[\s ]/g, '').replace(',', '.'));
  a = Math.round(a * mult);
  if (!Number.isSafeInteger(a) || a <= 0) return null;
  if (typeof e.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(e.date)) return null;
  return {
    id: typeof e.id === 'string' && e.id ? e.id : uid(),
    amount: a,
    note: typeof e.note === 'string' ? e.note.trim().slice(0, 120) : '',
    date: e.date,
    createdAt: typeof e.createdAt === 'string' ? e.createdAt : new Date().toISOString(),
  };
}
const listOf = (d) => (Array.isArray(d) ? d : d?.expenses ?? d?.items ?? []);

function loadList() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return listOf(JSON.parse(raw)).map((e) => normalize(e)).filter(Boolean);
  } catch { /* повреждённые данные — пробуем старый ключ */ }
  for (const k of OLD_KEYS) {
    try {
      const raw = localStorage.getItem(k);
      if (!raw) continue;
      const out = listOf(JSON.parse(raw)).map((e) => normalize(e)).filter(Boolean);
      if (out.length) { persist(out); return out; }
    } catch { /* пропускаем */ }
  }
  return [];
}

function persist(list = state.list) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ version: 2, unit: 'sum', expenses: list }));
    if (!meta.persistAsked) { meta.persistAsked = true; saveMeta(); navigator.storage?.persist?.(); }
    return true;
  } catch {
    toast('Не удалось сохранить: память браузера заполнена. Сохраните копию.');
    return false;
  }
}

const meta = (() => { try { return JSON.parse(localStorage.getItem(META_KEY)) || {}; } catch { return {}; } })();
function saveMeta() { try { localStorage.setItem(META_KEY, JSON.stringify(meta)); } catch { /* не критично */ } }

/* ---------- Состояние ---------- */
const state = {
  list: loadList(),
  period: 'custom', // по умолчанию свой период: с 1-го числа по сегодня
  offset: 0,
  from: `${today().slice(0, 8)}01`,
  to: today(),
  autoRange: true, // пока даты не трогали руками, «По» всегда = сегодня, «С» = 1-е число
  editing: null,
  date: today(),
  draft: { raw: '', note: '', date: null },
  pendingImport: null,
};

/* ---------- Период ---------- */
function currentRange() {
  const t = today();
  const { period, offset } = state;
  if (period === 'day') {
    const d = addDays(t, offset);
    return { from: d, to: d, label: offset === 0 ? 'Сегодня' : dayTitle(d) };
  }
  if (period === 'week') {
    const mon = addDays(t, -((parse(t).getDay() + 6) % 7) + offset * 7);
    const sun = addDays(mon, 6);
    const label = offset === 0 ? 'Эта неделя' : offset === -1 ? 'Прошлая неделя' : `${short(mon)} – ${short(sun)}`;
    return { from: mon, to: sun, label };
  }
  if (period === 'month') {
    const now = new Date();
    const first = new Date(now.getFullYear(), now.getMonth() + offset, 1);
    const last = new Date(first.getFullYear(), first.getMonth() + 1, 0);
    const name = cap(dfMonth.format(first));
    return { from: iso(first), to: iso(last), label: first.getFullYear() === now.getFullYear() ? name : `${name} ${first.getFullYear()}` };
  }
  if (period === 'custom') {
    return { from: state.from, to: state.to, label: `${short(state.from)} – ${short(state.to)}` };
  }
  return { from: '0000-01-01', to: '9999-12-31', label: 'За всё время' };
}

/* ---------- Отрисовка главного экрана ---------- */
const el = {
  seg: $('#seg'), label: $('#period-label'), nav: $('.period-nav'), prev: $('#prev'), next: $('#next'),
  range: $('#range'), from: $('#from'), to: $('#to'), total: $('#total'), sub: $('#sub'), list: $('#list'),
  hint: $('#install-hint'), dot: $('#backup-dot'),
};

function render() {
  if (state.autoRange) { state.to = today(); state.from = `${state.to.slice(0, 8)}01`; }
  const r = currentRange();
  for (const b of el.seg.children) b.setAttribute('aria-checked', String(b.dataset.period === state.period));
  el.label.textContent = r.label;
  const navigable = state.period === 'day' || state.period === 'week' || state.period === 'month';
  el.nav.classList.toggle('static', !navigable);
  el.next.disabled = state.offset >= 0;
  el.range.hidden = state.period !== 'custom';
  if (state.period === 'custom') { el.from.value = state.from; el.to.value = state.to; }

  const items = state.list
    .filter((e) => e.date >= r.from && e.date <= r.to)
    .sort((a, b) => (a.date === b.date ? (a.createdAt < b.createdAt ? 1 : -1) : a.date < b.date ? 1 : -1));
  const sum = items.reduce((s, e) => s + e.amount, 0);
  el.total.innerHTML = `${fmt(sum)} <small>сум</small>`;

  let sub = items.length ? `${items.length} ${plural(items.length, 'запись', 'записи', 'записей')}` : 'Записей нет';
  if (items.length && state.period !== 'day') {
    const t = today();
    const start = state.period === 'all' ? items[items.length - 1].date : r.from;
    const end = r.to > t ? t : r.to;
    const days = end >= start ? daysBetween(start, end) : 0;
    if (days > 1) sub += ` · ~${fmt(Math.round(sum / days / 1000) * 1000)} в день`;
  }
  el.sub.textContent = sub;

  if (!items.length) {
    el.list.innerHTML = state.list.length
      ? '<div class="empty-state"><b>Здесь пусто</b>За этот период записей нет.</div>'
      : '<div class="empty-state"><b>Пока тихо</b>Нажмите «Расход» внизу и наберите сумму в тысячах: 15 — это 15&nbsp;000 сум.</div>';
  } else {
    let html = '';
    let i = 0;
    while (i < items.length) {
      const d = items[i].date;
      let rows = '';
      let daySum = 0;
      for (; i < items.length && items[i].date === d; i++) {
        const e = items[i];
        daySum += e.amount;
        rows += `<div class="row" data-id="${esc(e.id)}"><span class="row-note${e.note ? '' : ' empty'}">${e.note ? esc(e.note) : 'Без комментария'}</span><span class="row-sum">${fmt(e.amount)}</span>`
          + '<button type="button" class="row-act" data-act="edit" aria-label="Изменить"><svg aria-hidden="true"><use href="#i-edit"/></svg></button>'
          + '<button type="button" class="row-act del" data-act="del" aria-label="Удалить"><svg aria-hidden="true"><use href="#i-trash"/></svg></button></div>';
      }
      html += `<section class="day"><h3 class="day-head"><span>${dayTitle(d)}</span><b>${fmt(daySum)} сум</b></h3><div class="rows">${rows}</div></section>`;
    }
    el.list.innerHTML = html;
  }

  const standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  el.hint.hidden = standalone || meta.hideHint || !state.list.length || !matchMedia('(pointer: coarse)').matches;
  const week = 7 * 864e5;
  el.dot.hidden = !state.list.length || (meta.lastBackupAt && Date.now() - meta.lastBackupAt < week);
}

function flash(id) {
  const row = el.list.querySelector(`[data-id="${CSS.escape(id)}"]`);
  if (!row) return;
  row.classList.add('flash');
  row.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

el.seg.addEventListener('click', (ev) => {
  const b = ev.target.closest('button');
  if (!b) return;
  state.period = b.dataset.period;
  state.offset = 0;
  if (state.period === 'custom' && !state.from) {
    state.to = today();
    state.from = `${state.to.slice(0, 8)}01`;
  }
  render();
});
el.prev.addEventListener('click', () => { state.offset--; render(); });
el.next.addEventListener('click', () => { if (state.offset < 0) { state.offset++; render(); } });
function onRange() {
  let a = el.from.value || state.from, b = el.to.value || state.to;
  if (a > b) [a, b] = [b, a];
  state.from = a; state.to = b;
  state.autoRange = false;
  render();
}
el.from.addEventListener('change', onRange);
el.to.addEventListener('change', onRange);
$('#hide-hint').addEventListener('click', () => { meta.hideHint = true; saveMeta(); render(); });
el.list.addEventListener('click', (ev) => {
  const b = ev.target.closest('.row-act');
  if (!b) return;
  const id = b.closest('.row').dataset.id;
  if (b.dataset.act === 'edit') openAdd(state.list.find((e) => e.id === id));
  else removeEntry(id);
});

function removeEntry(id) {
  const idx = state.list.findIndex((x) => x.id === id);
  if (idx < 0) return;
  const [removed] = state.list.splice(idx, 1);
  persist();
  render();
  toast(`Удалено: ${fmt(removed.amount)} сум`, () => { state.list.push(removed); persist(); render(); flash(removed.id); });
}

/* ---------- Ввод суммы (системная цифровая клавиатура) ---------- */
const add = {
  sheet: $('#sheet-add'), form: $('#add-form'), title: $('#add-title'),
  amount: $('#amount'), full: $('#amount-full'), note: $('#note'),
  dates: $('.dates'), date: $('#date'), pick: $('#date-pick-wrap'), pickText: $('#date-pick-text'),
  save: $('#save'),
};

// raw — то, что набрано, в тысячах: «15», «15,5», «1250».
function rawValue(raw) {
  if (!raw) return 0;
  const [i, f = ''] = raw.split(',');
  return Number(i || 0) * 1000 + Number((f + '000').slice(0, 3));
}
function toRaw(amount) {
  const t = Math.floor(amount / 1000), rest = amount % 1000;
  return rest ? `${t},${String(rest).padStart(3, '0').replace(/0+$/, '')}` : String(t);
}
// Оставляет цифры и одну запятую, не больше 3 знаков после неё.
function cleanRaw(text) {
  let s = text.replace(/\./g, ',').replace(/[^\d,]/g, '');
  const c = s.indexOf(',');
  let i = c < 0 ? s : s.slice(0, c);
  let f = c < 0 ? null : s.slice(c + 1).replace(/,/g, '').slice(0, 3);
  i = i.replace(/^0+(?=\d)/, '').slice(0, MAX_INT_DIGITS);
  if (f !== null && !i) i = '0';
  return f === null ? i : `${i},${f}`;
}
function rawText(raw) {
  if (!raw) return '';
  const [i, f] = raw.split(',');
  return fmt(Number(i || 0)) + (f !== undefined ? `,${f}` : '');
}

function renderAmount() {
  const raw = cleanRaw(add.amount.value);
  const text = rawText(raw);
  if (add.amount.value !== text) add.amount.value = text;
  const v = rawValue(raw);
  add.full.innerHTML = v ? `= <b>${fmt(v)} сум</b>` : '';
  add.save.disabled = !v;
  add.save.textContent = v ? `${state.editing ? 'Сохранить' : 'Записать'} ${fmt(v)} сум` : state.editing ? 'Сохранить' : 'Записать';
}
add.amount.addEventListener('input', renderAmount);
for (const f of [add.amount, add.note]) {
  f.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); add.form.requestSubmit(); } });
}

function renderDate() {
  const t = today();
  const which = state.date === t ? '0' : state.date === addDays(t, -1) ? '1' : null;
  for (const b of add.dates.querySelectorAll('[data-day]')) b.setAttribute('aria-checked', String(b.dataset.day === which));
  add.pick.classList.toggle('on', !which);
  add.pickText.textContent = which ? 'Дата' : short(state.date);
  add.date.value = state.date;
  add.date.max = t;
}
add.dates.addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-day]');
  if (!b) return;
  state.date = addDays(today(), -Number(b.dataset.day));
  renderDate();
});
add.date.addEventListener('change', () => { if (add.date.value) { state.date = add.date.value; renderDate(); } });

function openAdd(entry) {
  state.editing = entry ? entry.id : null;
  if (entry) {
    add.amount.value = rawText(toRaw(entry.amount));
    add.note.value = entry.note;
    state.date = entry.date;
  } else {
    add.amount.value = rawText(state.draft.raw);
    add.note.value = state.draft.note;
    state.date = state.draft.date || today();
  }
  add.title.textContent = entry ? 'Изменить расход' : 'Новый расход';
  renderAmount();
  renderDate();
  add.sheet.showModal();
  // Фокус в том же нажатии — иначе iOS не откроет клавиатуру.
  add.amount.focus({ preventScroll: true });
  const n = add.amount.value.length;
  try { add.amount.setSelectionRange(n, n); } catch { /* не критично */ }
}
$('#open-add').addEventListener('click', () => openAdd());

add.sheet.addEventListener('close', () => {
  if (!state.editing) state.draft = { raw: cleanRaw(add.amount.value), note: add.note.value, date: state.date === today() ? null : state.date };
  state.editing = null;
  add.amount.blur();
  add.note.blur();
});

add.form.addEventListener('submit', (ev) => {
  ev.preventDefault();
  const amount = rawValue(cleanRaw(add.amount.value));
  if (!amount) { add.amount.focus(); return; }
  const note = add.note.value.trim().slice(0, 120); // комментарий не обязателен
  let id;
  let undo;
  if (state.editing) {
    const e = state.list.find((x) => x.id === state.editing);
    const before = { ...e };
    Object.assign(e, { amount, note, date: state.date });
    id = e.id;
    undo = () => { Object.assign(e, before); persist(); render(); };
  } else {
    const e = { id: uid(), amount, note, date: state.date, createdAt: new Date().toISOString() };
    state.list.push(e);
    id = e.id;
    undo = () => { state.list = state.list.filter((x) => x.id !== id); persist(); render(); };
  }
  const wasEditing = !!state.editing;
  const date = state.date;
  persist();
  state.editing = null;
  state.draft = { raw: '', note: '', date: null };
  add.amount.value = '';
  add.note.value = '';
  add.sheet.close();
  render();
  flash(id);
  const when = date === today() ? '' : ` на ${short(date)}`;
  toast(`${wasEditing ? 'Сохранено' : 'Записано'}: ${fmt(amount)} сум${when}`, undo);
});

// Клавиатура iOS не сдвигает шторку сама: поднимаем её на высоту клавиатуры.
if (window.visualViewport) {
  const vv = window.visualViewport;
  const fit = () => {
    const kb = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
    document.documentElement.style.setProperty('--kb', `${Math.round(kb)}px`);
  };
  vv.addEventListener('resize', fit);
  vv.addEventListener('scroll', fit);
}

/* ---------- Шторки: закрытие ---------- */
for (const d of document.querySelectorAll('dialog')) {
  d.addEventListener('click', (ev) => { if (ev.target === d || ev.target.closest('[data-close]')) d.close(); });
}

/* ---------- Копия данных ---------- */
const st = {
  sheet: $('#sheet-settings'), status: $('#backup-status'), info: $('#storage-info'),
  file: $('#import-file'), box: $('#import'), summary: $('#import-summary'), thousands: $('#import-thousands'),
  total: $('#import-total'), apply: $('#import-apply'),
};

async function openSettings() {
  const n = state.list.length;
  if (meta.lastBackupAt) {
    const days = Math.floor((Date.now() - meta.lastBackupAt) / 864e5);
    st.status.textContent = `Последняя копия: ${days === 0 ? 'сегодня' : days === 1 ? 'вчера' : `${days} ${plural(days, 'день', 'дня', 'дней')} назад`}.`;
  } else {
    st.status.textContent = 'Копий ещё не было.';
  }
  st.box.hidden = true;
  state.pendingImport = null;
  st.info.textContent = `Записей на телефоне: ${n}.`;
  st.sheet.showModal();
  const persisted = await navigator.storage?.persisted?.();
  if (persisted !== undefined) st.info.textContent += persisted ? ' Хранилище защищено от авто-очистки.' : '';
}
$('#open-settings').addEventListener('click', openSettings);

$('#export').addEventListener('click', async () => {
  const data = JSON.stringify({ app: 'chetko', version: 2, unit: 'sum', exportedAt: new Date().toISOString(), expenses: state.list }, null, 1);
  const name = `chetko-${today()}.json`;
  const file = new File([data], name, { type: 'application/json' });
  const done = () => { meta.lastBackupAt = Date.now(); saveMeta(); render(); st.sheet.close(); toast(`Копия сохранена: ${state.list.length} ${plural(state.list.length, 'запись', 'записи', 'записей')}`); };
  try {
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: 'Чётко — копия расходов' });
      return done();
    }
  } catch (e) {
    if (e.name === 'AbortError') return;
  }
  const url = URL.createObjectURL(file);
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  done();
});

$('#import-btn').addEventListener('click', () => st.file.click());
st.file.addEventListener('change', async () => {
  const f = st.file.files?.[0];
  st.file.value = '';
  if (!f) return;
  let data;
  try { data = JSON.parse(await f.text()); } catch {
    st.box.hidden = false;
    st.summary.textContent = 'Файл не читается. Выберите JSON-копию из «Чётко».';
    st.thousands.parentElement.hidden = true; st.total.textContent = ''; st.apply.hidden = true;
    return;
  }
  const list = listOf(data);
  const nums = list.map((e) => Number(String(e?.amount ?? '').replace(/[\s ]/g, '').replace(',', '.'))).filter((n) => n > 0).sort((a, b) => a - b);
  const median = nums[Math.floor(nums.length / 2)] ?? 0;
  // Новые копии подписаны unit: 'sum'. В старых, если почти все суммы меньше тысячи, — это тысячи.
  const guessThousands = data?.unit !== 'sum' && nums.length > 0 && median < 1000 && nums[nums.length - 1] < 100000;
  state.pendingImport = list;
  st.thousands.checked = guessThousands;
  st.thousands.parentElement.hidden = false;
  st.apply.hidden = false;
  st.box.hidden = false;
  updateImport();
});
st.thousands.addEventListener('change', updateImport);

function importItems() {
  const mult = st.thousands.checked ? 1000 : 1;
  return (state.pendingImport || []).map((e) => normalize(e, mult)).filter(Boolean);
}
function updateImport() {
  const items = importItems();
  const all = state.pendingImport?.length || 0;
  if (!items.length) {
    st.summary.textContent = 'В файле нет записей, которые можно восстановить.';
    st.total.textContent = '';
    st.apply.hidden = true;
    return;
  }
  const dates = items.map((e) => e.date).sort();
  const sum = items.reduce((s, e) => s + e.amount, 0);
  const ids = new Set(state.list.map((e) => e.id));
  const fresh = items.filter((e) => !ids.has(e.id)).length;
  st.summary.innerHTML = `В файле <b>${items.length} ${plural(items.length, 'запись', 'записи', 'записей')}</b>, ${short(dates[0])} – ${short(dates[dates.length - 1])}.`;
  st.total.textContent = `Итого по файлу: ${fmt(sum)} сум. Новых: ${fresh}, совпадающие обновятся.${all > items.length ? ` Пропущено с ошибками: ${all - items.length}.` : ''}`;
  st.apply.hidden = false;
  st.apply.textContent = `Восстановить ${items.length} ${plural(items.length, 'запись', 'записи', 'записей')}`;
}
st.apply.addEventListener('click', () => {
  const items = importItems();
  const byId = new Map(state.list.map((e) => [e.id, e]));
  for (const e of items) byId.set(e.id, e);
  const before = state.list;
  state.list = [...byId.values()];
  if (!persist()) { state.list = before; return; }
  state.pendingImport = null;
  state.period = 'all';
  state.offset = 0;
  st.sheet.close();
  render();
  toast(`Восстановлено: ${items.length} ${plural(items.length, 'запись', 'записи', 'записей')}`, () => { state.list = before; persist(); render(); });
});

/* ---------- Тост ---------- */
const tst = { box: $('#toast'), text: $('#toast-text'), undo: $('#toast-undo'), timer: 0, fn: null };
function toast(text, undo) {
  clearTimeout(tst.timer);
  tst.text.textContent = text;
  tst.fn = undo || null;
  tst.undo.hidden = !undo;
  tst.box.hidden = false;
  tst.timer = setTimeout(() => { tst.box.hidden = true; tst.fn = null; }, undo ? 5000 : 2600);
}
tst.undo.addEventListener('click', () => {
  const fn = tst.fn;
  tst.box.hidden = true;
  tst.fn = null;
  clearTimeout(tst.timer);
  fn?.();
});

/* ---------- Старт ---------- */
render();
window.addEventListener('storage', (e) => { if (e.key === KEY) { state.list = loadList(); render(); } });
document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });
// Если приложение открыто в полночь — сдвинуть даты без перезапуска.
setInterval(() => { if (!document.hidden && state.autoRange && state.to !== today()) render(); }, 60000); // новый день — новые «Сегодня/Вчера»
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('./sw.js');
