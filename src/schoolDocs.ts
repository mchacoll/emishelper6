/* (v8.63) وثائق المدرسة الجاهزة (PDF عبر HTML):
   - إنذار غياب لولي الأمر (من سجل الغياب في EMIS)
   - البطاقة المدرسية للطالب (8 بطاقات في صفحة A4، مع الصورة من EMIS)
   - التقرير الإحصائي للمدرسة */
import { academicYear, FORM_THEMES } from './emisForms';
import { LOGO_EMIS, LOGO_MOE } from './formLogos';

const esc = (t: unknown) => String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const ar = (n: number | string) => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[+d]);
const themeOf = (k?: string) => FORM_THEMES.find(t => t.key === k) || FORM_THEMES[0];
const head = (fontR: string, fontB: string, css: string, size = 'A4 portrait', margin = '12mm') => `<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8"/><style>
@font-face { font-family: 'Tajawal'; src: url(data:font/ttf;base64,${fontR}) format('truetype'); font-weight: 400; }
@font-face { font-family: 'Tajawal'; src: url(data:font/ttf;base64,${fontB}) format('truetype'); font-weight: 700; }
@page { size: ${size}; margin: ${margin}; }
* { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
html, body { margin: 0; padding: 0; font-family: 'Tajawal', sans-serif; color: #111; }
${css}
</style></head><body>`;
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}`;
};
const logos = (h = 20) => `<img src="data:image/png;base64,${LOGO_MOE}" style="height:${h}mm"/><img src="data:image/png;base64,${LOGO_EMIS}" style="height:${h}mm"/>`;

/* ===================== إنذار الغياب ===================== */
export type WarnStudent = { name: string; stage: string; absences: number; leaves: number; fail: boolean };
export function warningsHtml(list: WarnStudent[], school: string, themeKey: string | undefined, fontR: string, fontB: string): string {
  const th = themeOf(themeKey);
  const [y1, y2] = academicYear();
  const page = (s: WarnStudent, i: number) => `<section class="pg">
    <div class="hd">
      <div class="r">جمهورية العراق<br/>وزارة التربية<br/><b>${esc(school)}</b></div>
      <div class="lg">${logos(19)}</div>
      <div class="l">العدد: ............<br/>التاريخ: ${today()}<br/>العام الدراسي ${ar(y1)} - ${ar(y2)}</div>
    </div>
    <div class="ttl">${s.fail ? 'إنذار نهائي بالغياب' : 'إنذار غياب'}</div>
    <p class="to">إلى / ولي أمر الطالب المحترم</p>
    <p class="b">م / غيابات</p>
    <p>تحية طيبة ...</p>
    <p>نود إعلامكم بأن ابنكم الطالب (<b>${esc(s.name)}</b>) في <b>${esc(s.stage)}</b> قد تغيّب عن الدوام الرسمي
    (<b>${ar(s.absences)}</b>) يوماً${s.leaves ? `، إضافة إلى (${ar(s.leaves)}) إجازة` : ''}، حسب سجل الغياب في نظام EMIS لغاية تاريخ ${today()}.</p>
    ${
      s.fail
        ? '<p class="warn">وقد تجاوز الحد المسموح به للغياب الذي يُعرّضه للرسوب بالغياب حسب التعليمات النافذة.</p>'
        : '<p>ولكون استمرار الغياب يؤثر على مستواه الدراسي ويعرّضه للإجراءات المنصوص عليها في التعليمات،</p>'
    }
    <p>لذا نرجو حضوركم إلى إدارة المدرسة خلال ثلاثة أيام من تاريخه لغرض متابعة ابنكم، مع التقدير.</p>
    <div class="sig"><div>توقيع ولي الأمر بالتبلّغ<br/><span>......................</span></div><div>مدير المدرسة<br/><span>......................</span></div></div>
    <div class="ft">نسخة منه إلى: الإضبارة الشخصية للطالب · سجل الغياب</div>
    <div class="seq">${ar(i + 1)}</div>
  </section>`;
  return (
    head(
      fontR,
      fontB,
      `.pg { height: 270mm; position: relative; page-break-after: always; padding: 4mm 6mm; border: 1.5px solid ${th.main}; border-radius: 3mm; font-size: 13.5pt; line-height: 2; }
.pg:last-child { page-break-after: auto; }
.hd { display: flex; align-items: center; justify-content: space-between; border-bottom: 2px solid ${th.main}; padding-bottom: 3mm; font-size: 11pt; line-height: 1.6; }
.hd .r, .hd .l { width: 36%; } .hd .l { text-align: left; } .lg { display: flex; gap: 2mm; }
.ttl { text-align: center; margin: 8mm auto 6mm; font-size: 20pt; font-weight: 700; color: #fff; background: ${th.main}; width: 70mm; border-radius: 3mm; padding: 1mm 0; }
.to { font-weight: 700; margin: 0; } .b { font-weight: 700; text-decoration: underline; text-align: center; margin: 2mm 0; }
p { margin: 1.5mm 0; text-align: justify; } .warn { color: #B42318; font-weight: 700; }
.sig { display: flex; justify-content: space-between; margin-top: 20mm; text-align: center; font-weight: 700; padding: 0 6mm; } .sig span { color: #888; font-weight: 400; }
.ft { position: absolute; bottom: 8mm; right: 6mm; font-size: 9.5pt; color: #666; } .seq { position: absolute; bottom: 8mm; left: 6mm; font-size: 9pt; color: #aaa; }`,
    ) +
    list.map(page).join('') +
    '</body></html>'
  );
}

/* ===================== البطاقة المدرسية ===================== */
export type CardStudent = { name: string; stage: string; room: string; birth: string; idNo: string; gender: string; image?: string; phone?: string };
export function cardsHtml(list: CardStudent[], school: string, themeKey: string | undefined, fontR: string, fontB: string): string {
  const th = themeOf(themeKey);
  const [y1, y2] = academicYear();
  const card = (s: CardStudent) => `<div class="cd">
    <div class="top"><div class="lg">${logos(9)}</div><div class="tt"><b>البطاقة المدرسية</b><span>${esc(school)}</span></div></div>
    <div class="bd">
      <div class="ph">${s.image ? `<img src="${s.image}"/>` : '<span>الصورة</span>'}</div>
      <div class="in">
        <div class="nm">${esc(s.name)}</div>
        <div><i>الصف:</i> ${esc(s.stage)} ${s.room ? `/ ${esc(s.room)}` : ''}</div>
        <div><i>المواليد:</i> ${esc(s.birth || '—')}</div>
        <div><i>الرقم الوطني:</i> ${esc(s.idNo || '—')}</div>
      </div>
    </div>
    <div class="bt"><span>العام الدراسي ${ar(y1)} - ${ar(y2)}</span><span>توقيع المدير ..........</span></div>
  </div>`;
  const pages: string[] = [];
  for (let i = 0; i < list.length; i += 10) pages.push(`<section class="pg">${list.slice(i, i + 10).map(card).join('')}</section>`);
  return (
    head(
      fontR,
      fontB,
      `.pg { display: grid; grid-template-columns: 1fr 1fr; grid-auto-rows: 53mm; gap: 2.5mm 4mm; page-break-after: always; }
.pg:last-child { page-break-after: auto; }
.cd { border: 1px solid ${th.main}; border-radius: 3mm; overflow: hidden; display: flex; flex-direction: column; background: #fff; }
.top { background: ${th.main}; color: #fff; display: flex; align-items: center; gap: 2mm; padding: 1.2mm 2.5mm; }
.top .lg { display: flex; gap: 1mm; background: #fff; border-radius: 1.5mm; padding: 0.5mm 1mm; } .top img { height: 8mm !important; }
.tt { display: flex; flex-direction: column; line-height: 1.25; } .tt b { font-size: 10.5pt; } .tt span { font-size: 8pt; opacity: .95; }
.bd { flex: 1; display: flex; gap: 3mm; padding: 2.5mm; background: ${th.soft}; }
.ph { width: 22mm; height: 28mm; border: 1px solid #999; background: #fff; display: flex; align-items: center; justify-content: center; font-size: 8pt; color: #999; overflow: hidden; }
.ph img { width: 100%; height: 100%; object-fit: cover; }
.in { flex: 1; font-size: 8.8pt; line-height: 1.75; } .in i { font-style: normal; color: #555; } .nm { font-size: 10.5pt; font-weight: 700; line-height: 1.4; margin-bottom: 0.5mm; }
.bt { display: flex; justify-content: space-between; font-size: 7.5pt; color: #555; padding: 0.8mm 2.5mm; border-top: 1px dashed ${th.main}; }`,
      'A4 portrait',
      '8mm',
    ) +
    pages.join('') +
    '</body></html>'
  );
}

/* ===================== التقرير الإحصائي ===================== */
/** (v8.64) s: رقم السلسلة (ذكور/إناث، معلم/موظف) */
export type StatPerson = { name: string; sub?: string; s?: number };
export type StatBar = { label: string; values: number[]; people?: StatPerson[] };
export type StatBlock = { title: string; legend: string[]; bars: StatBar[] };
export function statsHtml(blocks: StatBlock[], totals: [string, number][], school: string, themeKey: string | undefined, fontR: string, fontB: string): string {
  const th = themeOf(themeKey);
  const [y1, y2] = academicYear();
  const COLORS = [th.main, '#FF7A59', '#14B8A6', '#F59E0B', '#7C6CF6'];
  const block = (b: StatBlock) => {
    const max = Math.max(1, ...b.bars.map(x => x.values.reduce((a, c) => a + c, 0)));
    return `<div class="bk"><h3>${esc(b.title)}</h3>
      ${b.legend.length > 1 ? `<div class="lgd">${b.legend.map((l, i) => `<span><i style="background:${COLORS[i]}"></i>${esc(l)}</span>`).join('')}</div>` : ''}
      <table>${b.bars
        .map(x => {
          const sum = x.values.reduce((a, c) => a + c, 0);
          return `<tr><td class="lb">${esc(x.label)}</td><td class="br"><div class="track">${x.values
            .map((v, i) => (v ? `<div style="width:${(v / max) * 100}%;background:${COLORS[i]}">${v >= max * 0.08 ? v : ''}</div>` : ''))
            .join('')}</div></td><td class="sm">${sum}</td></tr>`;
        })
        .join('')}</table></div>`;
  };
  return (
    head(
      fontR,
      fontB,
      `.hd { display: flex; align-items: center; justify-content: space-between; border-bottom: 2px solid ${th.main}; padding-bottom: 3mm; }
.hd .lg { display: flex; gap: 2mm; } .hd h1 { font-size: 17pt; color: ${th.main}; margin: 0; text-align: center; } .hd small { display: block; text-align: center; color: #555; font-size: 10pt; }
.tot { display: flex; gap: 3mm; margin: 4mm 0; } .tot div { flex: 1; background: ${th.soft}; border-radius: 2.5mm; padding: 2.5mm; text-align: center; }
.tot b { display: block; font-size: 18pt; color: ${th.main}; } .tot span { font-size: 9.5pt; color: #444; }
.bk { break-inside: avoid; margin-bottom: 5mm; } h3 { margin: 0 0 2mm; font-size: 12.5pt; border-right: 4px solid ${th.main}; padding-right: 2mm; }
.lgd { display: flex; gap: 4mm; font-size: 9pt; margin-bottom: 1.5mm; } .lgd i { display: inline-block; width: 3mm; height: 3mm; border-radius: 1mm; margin-left: 1mm; vertical-align: middle; }
table { width: 100%; border-collapse: collapse; font-size: 9.5pt; } td { padding: 0.9mm 0; } .lb { width: 34%; } .sm { width: 9%; text-align: left; font-weight: 700; }
.track { display: flex; height: 5mm; background: #F1F1F4; border-radius: 1.2mm; overflow: hidden; } .track div { color: #fff; font-size: 8pt; text-align: center; line-height: 5mm; }
.ft { margin-top: 6mm; font-size: 9pt; color: #666; display: flex; justify-content: space-between; }`,
    ) +
    `<div class="hd"><div style="width:30%;font-size:10pt;line-height:1.6">جمهورية العراق<br/>وزارة التربية<br/><b>${esc(school)}</b></div><div><h1>التقرير الإحصائي للمدرسة</h1><small>العام الدراسي ${ar(y1)} - ${ar(y2)} · ${today()}</small></div><div class="lg" style="width:30%;justify-content:flex-end">${logos(16)}</div></div>
    <div class="tot">${totals.map(([k, v]) => `<div><b>${v}</b><span>${esc(k)}</span></div>`).join('')}</div>
    ${blocks.map(block).join('')}
    <div class="ft"><span>المصدر: بيانات نظام EMIS</span><span>مدير المدرسة ..................</span></div></body></html>`
  );
}
