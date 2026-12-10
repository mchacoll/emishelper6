import * as XLSX from 'xlsx';

/** طالب في الكشوفات (من EMIS) */
export type RosterRow = {
  id: number;
  stage: string;
  room: string;
  gk: string; // مفتاح الصف (للترتيب والتجميع)
  rk: string; // مفتاح الشعبة
  name?: string;
  father?: string;
  gf?: string;
  ggf?: string;
  sur?: string;
  full?: string;
  mother?: string;
  gender?: string;
  idNumber?: string;
  idType?: number;
  m1?: string; // اسم الأم
  m2?: string; // اسم والد الأم
  relText?: string; // الديانة (نص)
  natText?: string; // الجنسية (نص)
  phone?: string;
  dob?: string;
  address?: string;
  welfare?: string;
  living?: string;
  failed?: boolean;
};

export type FieldKey = 'idNumber' | 'phone' | 'dob' | 'mother' | 'address' | 'welfare' | 'living';
export const FIELDS: { key: FieldKey; label: string; icon: string }[] = [
  { key: 'idNumber', label: 'رقم الهوية', icon: 'card-account-details-outline' },
  { key: 'phone', label: 'رقم الهاتف', icon: 'phone-outline' },
  { key: 'dob', label: 'تاريخ الميلاد', icon: 'cake-variant-outline' },
  { key: 'mother', label: 'اسم الأم الثلاثي', icon: 'human-female-girl' },
  { key: 'address', label: 'العنوان', icon: 'map-marker-outline' },
  { key: 'welfare', label: 'المشمولون بالرعاية الاجتماعية', icon: 'hand-heart-outline' },
  { key: 'living', label: 'المستوى المعيشي', icon: 'chart-bar' },
];

export type Scope = 'room' | 'grade' | 'school';

/** «قبل 5 دقائق» */
export function agoText(t?: number) {
  if (!t) return '';
  const m = Math.max(0, Math.round((Date.now() - t) / 60000));
  if (m < 1) return 'الآن';
  if (m < 60) return `قبل ${m} دقيقة`;
  const h = Math.round(m / 60);
  return h < 24 ? `قبل ${h} ساعة` : `قبل ${Math.round(h / 24)} يوم`;
}
export type RosterOptions = { scope: Scope; gk: string; rk: string; fields: FieldKey[]; fourPart: boolean; landscape: boolean };
export type Group = { stage: string; room: string; rows: RosterRow[] };

const digits = (v?: string) =>
  String(v || '')
    .replace(/[\u0660-\u0669]/g, x => String(x.charCodeAt(0) - 0x660))
    .replace(/[\u06F0-\u06F9]/g, x => String(x.charCodeAt(0) - 0x6f0))
    .replace(/\D/g, '');

/** (v8.34) كشف الهاتف والبطاقة من نسخة EMIS المحفوظة في الهاتف */
export function auditFromRows(rows: RosterRow[]) {
  const out = [];
  for (const r of rows) {
    if (r.failed) continue;
    const pd = digits(r.phone), idd = digits(r.idNumber);
    const badPhone = pd.length < 11;
    const badCard = r.idType === 12 && idd.length < 12;
    if (badPhone || badCard)
      out.push({ id: r.id, name: studentName(r, true), stage: r.stage, room: r.room, phone: r.phone || '', phoneLen: pd.length, badPhone, idNumber: r.idNumber || '', idLen: idd.length, badCard });
  }
  return out;
}

/** (v8.34) إحصاء EMIS (صف + شعبة، ذكور/إناث) من النسخة المحفوظة */
export function statsFromRows(rows: RosterRow[]) {
  const g: Record<string, { key: string; grade: string; room: string; m: number; f: number; u: number }> = {};
  for (const r of rows) {
    const k = r.gk + '|' + r.rk;
    const x = g[k] || (g[k] = { key: k, grade: r.stage || '—', room: r.room || '', m: 0, f: 0, u: 0 });
    if (r.gender === 'm') x.m++;
    else if (r.gender === 'f') x.f++;
    else x.u++;
  }
  return Object.values(g);
}

/** (v8.37) مفتاح ترتيب أبجدي عربي من الألف إلى الياء (لا يعتمد على لغة الهاتف):
    توحيد الهمزات (أ إ آ ← ا، ؤ ← و، ئ ى ← ي)، ة ← ه، حذف الحركات والتطويل، والحروف الفارسية/الكردية.
    بعد التوحيد يطابق ترتيبُ رموز الحروف ترتيبَ الأبجدية: ا ب ت ث ج ح خ د ذ ر ز س ش ص ض ط ظ ع غ ف ق ك ل م ن ه و ي */
export const arKey = (s: string) =>
  String(s || '')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ؤ/g, 'و')
    .replace(/[ئىیې]/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[ەھۀ]/g, 'ه')
    .replace(/[کڪ]/g, 'ك')
    .replace(/ء/g, '')
    .replace(/\s+/g, ' ')
    .trim();
export const arCompare = (a: string, b: string) => {
  const x = arKey(a), y = arKey(b);
  return x < y ? -1 : x > y ? 1 : 0;
};

const ordOf = (gk: string) => {
  const m = gk.match(/^(\d+)(\D*)$/);
  return m ? (m[2] ? 100 : 0) + Number(m[1]) : 999;
};

export const studentName = (r: RosterRow, fourPart: boolean) => {
  if (!r.name) return r.full || '';
  const parts = fourPart ? [r.name, r.father, r.gf, r.ggf] : [r.name, r.father, r.gf];
  const sur = r.sur && r.sur !== r.ggf ? r.sur : fourPart ? '' : r.sur || '';
  return [...parts, sur].filter(Boolean).join(' ');
};

/** الصفوف والشعب الموجودة (مرتبة) */
export function gradesOf(rows: RosterRow[]) {
  const m = new Map<string, { gk: string; stage: string; rooms: Map<string, string> }>();
  for (const r of rows) {
    const g = m.get(r.gk) || { gk: r.gk, stage: r.stage || '—', rooms: new Map() };
    if (!g.rooms.has(r.rk)) g.rooms.set(r.rk, r.room || 'بدون شعبة');
    m.set(r.gk, g);
  }
  return [...m.values()]
    .sort((a, b) => ordOf(a.gk) - ordOf(b.gk))
    .map(g => ({ gk: g.gk, stage: g.stage, rooms: [...g.rooms.entries()].map(([rk, room]) => ({ rk, room })).sort((a, b) => a.room.localeCompare(b.room, 'ar')) }));
}

/** المجموعات حسب النطاق: شعبة / صف (كل شعبة وحدها) / المدرسة */
export function buildGroups(rows: RosterRow[], o: RosterOptions): Group[] {
  const pick = rows.filter(r => (o.scope === 'school' ? true : r.gk === o.gk && (o.scope === 'grade' || r.rk === o.rk)));
  const m = new Map<string, Group>();
  for (const r of pick) {
    const k = r.gk + '|' + r.rk;
    const g = m.get(k) || { stage: r.stage || '—', room: r.room, rows: [] };
    g.rows.push(r);
    m.set(k, g);
  }
  const groups = [...m.entries()].sort((a, b) => {
    const [ga, ra] = a[0].split('|');
    const [gb, rb] = b[0].split('|');
    return ordOf(ga) - ordOf(gb) || a[1].room.localeCompare(b[1].room, 'ar') || ra.localeCompare(rb);
  });
  return groups.map(([, g]) => ({ ...g, rows: g.rows.sort((a, b) => arCompare(studentName(a, true), studentName(b, true)) || a.id - b.id) }));
}

const fieldLabel = (k: FieldKey) => FIELDS.find(f => f.key === k)!.label.replace('المشمولون بالرعاية الاجتماعية', 'الرعاية الاجتماعية');
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const groupTitle = (g: Group) => [g.stage, g.room].filter(Boolean).join(' - ');

/** Excel: ورقة لكل شعبة، من اليمين إلى اليسار، بعنوان وعدد وتاريخ */
export function rosterXlsxBase64(groups: Group[], o: RosterOptions, school: string): string {
  const wb = XLSX.utils.book_new();
  if (!wb.Workbook) wb.Workbook = {};
  wb.Workbook.Views = [{ RTL: true }];
  const used = new Set<string>();
  for (const g of groups) {
    const head = ['ت', 'اسم الطالب', ...o.fields.map(fieldLabel)];
    const body = g.rows.map((r, i) => [i + 1, studentName(r, o.fourPart), ...o.fields.map(k => String(r[k] ?? ''))]);
    const aoa: (string | number)[][] = [
      ['كشف بيانات الطلاب' + (school ? ' — ' + school : '')],
      [groupTitle(g)],
      [`عدد الطلاب: ${g.rows.length}    |    تاريخ التصدير: ${today()}`],
      [],
      head,
      ...body,
    ];
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!merges'] = [0, 1, 2].map(r => ({ s: { r, c: 0 }, e: { r, c: head.length - 1 } }));
    ws['!cols'] = head.map((h, i) => ({
      wch: i === 0 ? 5 : Math.min(50, Math.max(h.length, ...body.map(r => String(r[i] ?? '').length)) + 2),
    }));
    let name = groupTitle(g).replace(/[\\/?*[\]:]/g, ' ').slice(0, 28) || 'كشف';
    while (used.has(name)) name = name.slice(0, 26) + '_' + used.size;
    used.add(name);
    XLSX.utils.book_append_sheet(wb, ws, name);
  }
  return XLSX.write(wb, { type: 'base64', bookType: 'xlsx' });
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** PDF (v8.35): A4 من اليمين إلى اليسار؛ الأرقام لا تنكسر أبداً (عرض الأعمدة من طول المحتوى،
    ويصغر الخط قليلاً عند الحاجة فقط)؛ رأس رسمي + بطاقات معلومات + خانات توقيع في نهاية كل كشف */
/** (v8.39) هل يجب أن يكون الكشف أفقياً؟ إذا لم تتسع الأعمدة عمودياً حتى بأصغر خط مقروء، يصبح أفقياً تلقائياً */
export function needsLandscape(groups: Group[], o: RosterOptions): boolean {
  if (o.landscape) return true;
  const all = groups.flatMap(g => g.rows);
  const NUMK = ['idNumber', 'phone', 'dob'];
  const order = ['n', 'name', ...o.fields];
  const p90 = (arr: number[]) => {
    const a = [...arr].sort((x, y) => x - y);
    return a.length ? a[Math.min(a.length - 1, Math.floor(a.length * 0.9))] : 3;
  };
  const per = (k: string) => (k === 'n' || NUMK.includes(k) ? 0.6 : k === 'name' ? 0.57 : 0.55);
  const len = (k: string) => {
    const l = all.map((r, i) => [...(k === 'n' ? String(i + 1) : k === 'name' ? studentName(r, o.fourPart) : String(r[k as FieldKey] ?? ''))].length);
    return ['name', 'mother', 'address', 'living'].includes(k) ? p90(l) : Math.max(3, ...l);
  };
  const total = order.reduce((a, k) => a + Math.ceil(len(k) * per(k) * 7.5 + 16), 0);
  return total > 712;
}

export function rosterHtml(groups: Group[], o0: RosterOptions, school: string, fontRegular: string, fontBold: string, fontBlack = fontBold): string {
  const o = { ...o0, landscape: needsLandscape(groups, o0) };
  const NUM: FieldKey[] = ['idNumber', 'phone', 'dob'];
  const usable = o.landscape ? 1040 : 712; // عرض الصفحة المتاح بالبكسل (A4 ناقص الهوامش)
  const all = groups.flatMap(g => g.rows);
  // عرض العمود اللازم ليبقى كل نص في سطر واحد (عرض الحرف ≈ نسبة × حجم الخط)
  const per = (k: string) => (k === 'n' || NUM.includes(k as FieldKey) ? 0.6 : k === 'name' ? 0.57 : 0.55);
  const textOf = (k: string, r: RosterRow, i: number) => (k === 'n' ? String(i + 1) : k === 'name' ? studentName(r, o.fourPart) : String(r[k as FieldKey] ?? ''));
  const order = ['n', 'name', ...o.fields];
  // طول المحتوى: الحد الأقصى للأرقام، والطول الغالب (90%) للأسماء والعنوان — الحالات النادرة الأطول تصغر وحدها
  const p90 = (arr: number[]) => {
    const a = [...arr].sort((x, y) => x - y);
    return a.length ? a[Math.min(a.length - 1, Math.floor(a.length * 0.9))] : 3;
  };
  const maxLen: Record<string, number> = {};
  const FLEX = ['name', 'mother', 'address', 'living'];
  for (const k of order) {
    const lens = all.map((r, i) => [...textOf(k, r, i)].length);
    maxLen[k] = Math.max(k === 'n' ? 2 : 3, FLEX.includes(k) ? p90(lens) : Math.max(0, ...lens));
    // العمود لا يضيق عن أطول كلمة في عنوانه (فلا تنكسر الكلمة في رأس الجدول)
    const hw = Math.max(...(k === 'n' ? ['ت'] : k === 'name' ? ['اسم', 'الطالب'] : fieldLabel(k as FieldKey).split(/\s+/)).map(w => [...w].length));
    maxLen[k] = Math.max(maxLen[k], Math.ceil(hw * 1.05));
  }
  const need = (k: string, size: number) => Math.ceil(maxLen[k] * per(k) * size + 16);
  let fs = 11;
  const total = (size: number) => order.reduce((a, k) => a + need(k, size), 0);
  while (fs > 7.5 && total(fs) > usable) fs -= 0.5;
  const widths: Record<string, number> = {};
  for (const k of order) widths[k] = need(k, fs);
  const sum = order.reduce((a, k) => a + widths[k], 0);
  if (sum <= usable) {
    // يتسع: المساحة الزائدة بنسبة حاجة كل عمود (الترقيم لا يكبر)
    const growSum = sum - widths.n;
    for (const k of order) if (k !== 'n') widths[k] = Math.floor(widths[k] + ((usable - sum) * widths[k]) / growSum);
  } else {
    // لا يتسع حتى بأصغر خط: الأرقام كما هي، والاسم واسم الأم والعنوان والمستوى تتقاسم الباقي بالنسبة
    const flex = order.filter(k => FLEX.includes(k));
    const rigidSum = order.filter(k => !FLEX.includes(k)).reduce((a, k) => a + widths[k], 0);
    const flexNeed = flex.reduce((a, k) => a + widths[k], 0);
    const avail = Math.max(flex.length * 60, usable - rigidSum);
    for (const k of flex) widths[k] = Math.floor((avail * widths[k]) / flexNeed);
  }
  const wrapAddress = false;

  const cols = order.map(k => `<col style="width:${widths[k]}px">`).join('');
  const head = ['ت', 'اسم الطالب', ...o.fields.map(fieldLabel)];
  const cls = (k: FieldKey) => (NUM.includes(k) ? 'num' : k === 'welfare' ? 'ctr' : 'tx');
  // كل خلية في سطر واحد: حجم الخط يصغر بقدر الحاجة فقط حتى يتسع النص لعرض العمود (لا ينزل حرف ولا رقم)
  const tdFit = (c: string, v: string, w: number, bold: boolean, wrap = false) => {
    if (!v) return `<td class="${c}"><i>—</i></td>`;
    const len = Math.max(1, [...v].length);
    const k = /^[\d\s\-/.:]+$/.test(v) ? 0.6 : bold ? 0.57 : 0.55;
    const fit = Math.floor(((w - 16) / (len * k)) * 2) / 2;
    // عنوان طويل جداً لا يتسع حتى بخط 6.5: يلتف هو وحده (النص كاملاً)
    if (wrap || fit < 6 || (c === 'tx' && fit < 6.5 && v.length > 30)) return `<td class="${c}" style="font-size:${Math.min(fs, 8)}px;white-space:normal;line-height:1.4">${esc(v)}</td>`;
    const size = Math.max(6, Math.min(fs, fit));
    return `<td class="${c}" style="font-size:${size}px">${esc(v)}</td>`;
  };
  // كل الأسماء بحجم واحد في الملف كله = أكبر حجم يتسع فيه أطول اسم
  const nameLen = Math.max(1, ...groups.flatMap(g => g.rows).map(r => [...studentName(r, o.fourPart)].length));
  const nameSize = Math.max(6, Math.min(fs, Math.floor(((widths.name - 16) / (nameLen * 0.57)) * 2) / 2));
  const tdName = (v: string) => (v ? `<td class="nm" style="font-size:${nameSize}px">${esc(v)}</td>` : `<td class="nm"><i>—</i></td>`);
  const pill = (label: string, value: string | number, gold = false) => `<div class="pill${gold ? ' gold' : ''}"><span>${esc(label)}</span><b>${esc(String(value))}</b></div>`;
  const sections = groups
    .map(g => {
      const boys = g.rows.filter(r => r.gender === 'm').length;
      const girls = g.rows.filter(r => r.gender === 'f').length;
      return `
<section>
  <header>
    <div class="band">
      <div class="brand">
        <div class="doc">كشف بيانات الطلاب</div>
        <div class="school">${esc(school || 'المدرسة')}</div>
      </div>
      <div class="cls">${esc(g.stage)}<small>${esc(g.room ? 'الشعبة ' + g.room : 'بدون شعبة')}</small></div>
    </div>
    <div class="pills">
      ${pill('عدد الطلاب', g.rows.length, true)}${boys ? pill('الذكور', boys) : ''}${girls ? pill('الإناث', girls) : ''}${pill('تاريخ الكشف', today())}${pill('المصدر', 'EMIS')}
    </div>
  </header>
  <table style="font-size:${fs}px">
    <colgroup>${cols}</colgroup>
    <thead><tr>${head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead>
    <tbody>
      ${g.rows
        .map(
          (r, i) =>
            `<tr><td class="idx"><span>${i + 1}</span></td>${tdName(studentName(r, o.fourPart))}${o.fields
              .map(k => tdFit(cls(k), String(r[k] ?? ''), widths[k], false, wrapAddress && k === 'address'))
              .join('')}</tr>`,
        )
        .join('')}
    </tbody>
  </table>
  <div class="sign">
    <div><span>المعلم المسؤول</span></div>
    <div><span>معاون المدير</span></div>
    <div><span>مدير المدرسة</span></div>
    <div class="stamp"><span>الختم</span></div>
  </div>
</section>`;
    })
    .join('');
  return `<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8">
<style>
@font-face { font-family: 'Tajawal'; src: url(data:font/ttf;base64,${fontRegular}) format('truetype'); font-weight: 400; }
@font-face { font-family: 'Tajawal'; src: url(data:font/ttf;base64,${fontBold}) format('truetype'); font-weight: 700; }
@font-face { font-family: 'Tajawal'; src: url(data:font/ttf;base64,${fontBlack}) format('truetype'); font-weight: 800; }
@page { size: A4 ${o.landscape ? 'landscape' : 'portrait'}; margin: 10mm 10mm 12mm 10mm; }
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; }
body { font-family: 'Tajawal', 'Noto Naskh Arabic', sans-serif; color: #12202B; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
section { page-break-after: always; }
section:last-child { page-break-after: auto; }
header { margin-bottom: 8px; }
.band { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 12px 16px;
  background: linear-gradient(135deg, #0A2335 0%, #0F3B57 60%, #17506F 100%); color: #fff; border-radius: 12px; border-bottom: 4px solid #C9A24A; }
.brand .doc { font-size: 11px; letter-spacing: .5px; color: #E9C97A; font-weight: 700; }
.brand .school { font-size: 20px; font-weight: 800; line-height: 1.3; }
.cls { text-align: center; background: rgba(255,255,255,.1); border: 1px solid rgba(233,201,122,.55); border-radius: 10px; padding: 6px 14px; font-size: 15px; font-weight: 700; white-space: nowrap; }
.cls small { display: block; font-size: 13px; font-weight: 700; color: #E9C97A; margin-top: 1px; }
.pills { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 7px; }
.pill { display: flex; align-items: center; gap: 6px; padding: 3px 10px; border-radius: 999px; background: #EEF3F8; border: 1px solid #D9E2EC; font-size: 10.5px; color: #3A4B5A; }
.pill b { color: #0F3B57; font-size: 11.5px; }
.pill.gold { background: #FBF3E2; border-color: #E9D3A0; }
.pill.gold b { color: #8A6413; }
table { width: 100%; border-collapse: separate; border-spacing: 0; table-layout: fixed; border: 1px solid #CBD6E2; border-radius: 10px; overflow: hidden; }
thead { display: table-header-group; }
th { background: #0F3B57; color: #fff; font-weight: 700; padding: 6px 4px; border-bottom: 3px solid #C9A24A; line-height: 1.3; font-size: .95em; }
th + th, td + td { border-right: 1px solid #E1E8EF; }
td { padding: 5px 6px; border-top: 1px solid #E6ECF2; vertical-align: middle; white-space: nowrap; overflow: hidden; }
tr { page-break-inside: avoid; }
tbody tr:nth-child(even) td { background: #F5F8FB; }
td.idx { text-align: center; padding: 3px; }
td.idx span { display: inline-block; min-width: 1.9em; padding: 1px 4px; border-radius: 999px; background: #EAF0F6; color: #0F3B57; font-weight: 700; font-size: .9em; }
td.nm { font-weight: 700; text-align: center; vertical-align: middle; }
td.num { text-align: center; white-space: nowrap; direction: ltr; unicode-bidi: plaintext; font-variant-numeric: tabular-nums; letter-spacing: .2px; }
td.ctr { text-align: center; white-space: nowrap; }
td.tx { color: #2A3A47; }
td i { color: #B4C0CC; font-style: normal; }
.sign { display: flex; gap: 10px; margin-top: 14px; page-break-inside: avoid; }
.sign div { flex: 1; height: 58px; border: 1px dashed #B9C6D3; border-radius: 10px; display: flex; align-items: flex-end; justify-content: center; padding-bottom: 6px; }
.sign span { font-size: 10.5px; color: #5A6B7A; font-weight: 700; border-top: 1px solid #C9D4DE; padding-top: 3px; min-width: 70%; text-align: center; }
.sign .stamp { flex: .7; border-radius: 50%; border-color: #E0C47D; }
.sign .stamp span { border: 0; color: #A07A20; }
</style></head><body>${sections}</body></html>`;
}
