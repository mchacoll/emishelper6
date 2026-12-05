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
  return groups.map(([, g]) => ({ ...g, rows: g.rows.sort((a, b) => studentName(a, true).localeCompare(studentName(b, true), 'ar')) }));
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

/** PDF: صفحات A4 من اليمين إلى اليسار، كل شعبة تبدأ بصفحة جديدة، ورأس الجدول يتكرر */
export function rosterHtml(groups: Group[], o: RosterOptions, school: string, fontRegular: string, fontBold: string): string {
  const head = ['ت', 'اسم الطالب', ...o.fields.map(fieldLabel)];
  const wide: Partial<Record<FieldKey, number>> = { address: 2.2, mother: 1.6 };
  const weights = [0.35, o.fourPart ? 2 : 1.6, ...o.fields.map(k => wide[k] || 1)];
  const sum = weights.reduce((a, b) => a + b, 0);
  const cols = weights.map(w => `<col style="width:${((100 * w) / sum).toFixed(2)}%">`).join('');
  const sections = groups
    .map(
      g => `
<section>
  <div class="title">كشف بيانات الطلاب</div>
  <div class="sub">${esc(school ? school + ' · ' : '')}${esc(groupTitle(g))}</div>
  <div class="meta">عدد الطلاب: ${g.rows.length}&nbsp;&nbsp;|&nbsp;&nbsp;الذكور: ${g.rows.filter(r => r.gender === 'm').length}&nbsp;&nbsp;|&nbsp;&nbsp;الإناث: ${g.rows.filter(r => r.gender === 'f').length}&nbsp;&nbsp;|&nbsp;&nbsp;تاريخ التصدير: ${today()}</div>
  <table>
    <colgroup>${cols}</colgroup>
    <thead><tr>${head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead>
    <tbody>
      ${g.rows
        .map(
          (r, i) =>
            `<tr><td class="n">${i + 1}</td><td class="nm">${esc(studentName(r, o.fourPart))}</td>${o.fields
              .map(k => `<td class="${k === 'address' || k === 'mother' ? 'tx' : 'c'}">${esc(String(r[k] ?? ''))}</td>`)
              .join('')}</tr>`,
        )
        .join('')}
    </tbody>
  </table>
</section>`,
    )
    .join('');
  return `<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8">
<style>
@font-face { font-family: 'Cairo'; src: url(data:font/ttf;base64,${fontRegular}) format('truetype'); font-weight: 400; }
@font-face { font-family: 'Cairo'; src: url(data:font/ttf;base64,${fontBold}) format('truetype'); font-weight: 700; }
@page { size: A4 ${o.landscape ? 'landscape' : 'portrait'}; margin: 12mm 10mm 14mm 10mm; }
* { box-sizing: border-box; }
body { font-family: 'Cairo', 'Noto Naskh Arabic', sans-serif; color: #13212C; margin: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
section { page-break-after: always; }
section:last-child { page-break-after: auto; }
.title { background: #0C2C44; color: #fff; text-align: center; font-weight: 700; font-size: 17px; padding: 9px; border-radius: 8px; border-bottom: 3px solid #C9A24A; }
.sub { margin-top: 6px; background: #EEF2F8; text-align: center; font-weight: 700; font-size: 12.5px; padding: 6px; border-radius: 6px; }
.meta { margin-top: 4px; margin-bottom: 8px; background: #EEF2F8; text-align: center; font-size: 11px; padding: 5px; border-radius: 6px; color: #3A4A58; }
table { width: 100%; border-collapse: collapse; table-layout: fixed; font-size: 10.5px; }
thead { display: table-header-group; }
th { background: #1B4D6E; color: #fff; font-weight: 700; padding: 6px 4px; border: 1px solid #1B4D6E; }
td { border: 1px solid #D5DDE6; padding: 5px 4px; vertical-align: middle; word-wrap: break-word; }
tr { page-break-inside: avoid; }
tbody tr:nth-child(even) td { background: #F6F8FB; }
td.n { text-align: center; color: #6A7886; }
td.nm { font-weight: 700; }
td.c { text-align: center; direction: ltr; unicode-bidi: plaintext; }
td.tx { font-size: 9.5px; line-height: 1.5; }
</style></head><body>${sections}</body></html>`;
}
