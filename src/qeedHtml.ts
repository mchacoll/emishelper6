/* (v8.90) سجل الدرجات (المتوسطة والثانوية) بصيغة HTML: يُستعمل لملف PDF ولمعاينة الصفحة قبل الإنشاء
   - الأول والثاني: نفس تخطيط القالب القديم (10 أعمدة، المواليد، شعار)
   - الثالث متوسط: نفس تخطيط القالب الجديد (دروس + الفصلان + السعي + الملاحظات) مع الشعار */
import { esc } from './official';
import type { QeedPage, QeedStyle } from './qeed';

export type QeedHtmlOpts = {
  third: boolean;
  school: string;
  year: string;
  logo?: { b64: string; png: boolean } | null;
  style: QeedStyle;
  fontR?: string;
  fontB?: string;
  /** معاينة: صفحة واحدة على خلفية رمادية */
  preview?: boolean;
};

const SUBJ3 = ['التربية الاسلامية', 'اللغة العربية', 'اللغة الانكليزية', 'الاجتماعيات', 'الرياضيات', 'الفيزياء', 'الكيمياء', 'الاحياء', 'التربية الرياضية', 'التربية الفنية'];
const SUBJ12 = ['التربية الإسلامية', 'اللغة العربية', 'اللغة الإنكليزية', 'الاجتماعيات', 'الرياضيات', 'الفيزياء', 'علم الأحياء', 'الكيمياء', 'التربية الرياضية', 'التربية الفنية', 'الأخلاقية'];
const HEAD12 = ['الدروس', 'معدل نصف الأول', 'نصف السنة', 'معدل نصف الثاني', 'درجة السعي السنوي', 'درجة الامتحان النهائي', 'الدرجة النهائية', 'درجة الإكمال', 'الدرجة النهائية بعد الإكمال', 'النتيجة'];

const head = (p: QeedPage, o: QeedHtmlOpts, withDob: boolean, oldLabel = true) => {
  const logo = o.logo ? `<img class="lg" src="data:image/${o.logo.png ? 'png' : 'jpeg'};base64,${o.logo.b64}" />` : '';
  return `<div class="hd">
  <div class="hr"><div class="b">إدارة المدرسة</div><div class="b sc">${esc(o.school)}</div><div class="b">رقم الصفحة : <span class="v">( ${p.page} )</span></div></div>
  <div class="hc">${logo}</div>
  <div class="hl">
    <div class="b">اسم الطالب : <span class="v nm">${esc(p.name)}</span></div>
    ${withDob ? `<div class="b">المواليد : <span class="v">${esc(p.dob)}</span></div>` : ''}
    <div class="b">${oldLabel ? 'صفه وشعبته' : 'الصف والشعبة'} : <span class="v">${esc(p.cls)}</span></div>
    <div class="b">رقم القيد : <span class="v">${esc(p.qeed)}</span></div>
  </div>
</div>`;
};

function page3(p: QeedPage, o: QeedHtmlOpts) {
  const rows = SUBJ3.map(
    (s, i) => `<tr class="r"><td class="s">${s}</td><td></td><td></td><td></td><td></td>${i === 0 ? `<td rowspan="${SUBJ3.length}"></td>` : ''}</tr>`,
  ).join('');
  return `<div class="pg">
  <div class="t1">(( سجل درجات المدارس المتوسطة والثانوية ))</div>
  <div class="t2">للعام الدراسي ${esc(o.year)}</div>
  ${head(p, o, true, !o.third)}
  <table class="g">
    <tr class="h"><th>المواد</th><th>الفصل<br>الاول</th><th>نصف<br>السنة</th><th>الفصل<br>الثاني</th><th>السعي<br>السنوي</th><th>الملاحظات</th></tr>
    ${rows}
    <tr class="res"><td class="s">النتيجة</td><td colspan="5"></td></tr>
  </table>
  <div class="sg">مدير المدرسة</div>
</div>`;
}

function page12(p: QeedPage, o: QeedHtmlOpts) {
  const rows = SUBJ12.map(
    (s, i) => `<tr class="r"><td class="s">${s}</td>${'<td></td>'.repeat(8)}${i === 0 ? `<td rowspan="${SUBJ12.length}"></td>` : ''}</tr>`,
  ).join('');
  return `<div class="pg">
  <div class="t0"><span>الدرجات للمدارس المتوسطة والثانوية</span></div>
  <div class="t2">السنة الدراسية ${esc(o.year)}</div>
  ${head(p, o, true)}
  <table class="g">
    <tr class="h">${HEAD12.map(h => `<th>${h}</th>`).join('')}</tr>
    ${rows}
    <tr class="r2"><td class="s">نتيجة الدور الأول</td><td colspan="9"></td></tr>
    <tr class="r2"><td class="s">نتيجة الدور الثاني</td><td colspan="9"></td></tr>
  </table>
  <div class="sg">مدير المدرسة</div>
</div>`;
}

export function qeedHtml(pages: QeedPage[], o: QeedHtmlOpts): string {
  const col = /^[0-9A-F]{6}$/i.test(o.style.color) ? '#' + o.style.color : '#000';
  const fonts =
    o.fontR && o.fontB
      ? `@font-face { font-family: 'Tajawal'; src: url(data:font/ttf;base64,${o.fontR}) format('truetype'); font-weight: 400; }
@font-face { font-family: 'Tajawal'; src: url(data:font/ttf;base64,${o.fontB}) format('truetype'); font-weight: 700; }`
      : '';
  const css = `${fonts}
@page { size: 595px 842px; margin: 0; }
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; }
body { font-family: 'Tajawal', 'Noto Naskh Arabic', sans-serif; color: #000; ${o.preview ? 'background: #8a8f98;' : ''} }
.pg { width: 595px; height: 842px; padding: 34px 32px 20px; background: #fff; position: relative; overflow: hidden; ${o.preview ? 'margin: 0 auto;' : ''} }
.pg + .pg { page-break-before: always; }
.t1 { text-align: center; font-size: 17px; font-weight: 700; margin-bottom: 2px; }
.t0 { text-align: center; margin-bottom: 4px; } .t0 span { display: inline-block; border: 1.5px solid #000; padding: 2px 34px; font-size: 19px; font-weight: 700; }
.t2 { text-align: center; font-size: 13px; font-weight: 700; margin-bottom: 10px; }
.hd { display: flex; align-items: center; margin-bottom: 12px; min-height: 76px; }
.hr { flex: 1; text-align: right; } .hl { flex: 1; text-align: right; padding-right: 10px; } .hc { flex: 0 0 82px; text-align: center; }
.lg { width: 66px; height: 66px; object-fit: contain; }
.b { font-size: 12px; font-weight: 700; line-height: 1.75; }
.sc { font-size: 12.5px; }
.v { color: ${col}; font-weight: ${o.style.bold ? 700 : 400}; }
.v.nm { font-size: 12px; }
table.g { width: 100%; border-collapse: collapse; table-layout: fixed; }
table.g th, table.g td { border: 1px solid #000; text-align: center; padding: 0 2px; }
table.g tr.h th { font-size: ${o.third ? 11 : 10.5}px; font-weight: 700; height: ${o.third ? 46 : 54}px; line-height: 1.25; }
table.g td.s { font-size: ${o.third ? 11.5 : 11.5}px; font-weight: 700; text-align: center; }
table.g tr.r td { height: ${o.third ? 40 : 38}px; }
table.g tr.r2 td { height: 38px; }
table.g tr.res td { height: 118px; font-size: 16px; font-weight: 700; }
.sg { margin-top: 26px; padding-left: 28px; text-align: left; font-size: 13px; font-weight: 700; }
${o.third ? 'table.g th:first-child, table.g td.s:first-child { width: 22%; } table.g th:last-child { width: 24%; }' : 'table.g th:first-child, table.g td.s:first-child { width: 18%; }'}
`;
  const body = pages.map(p => (o.third ? page3(p, o) : page12(p, o))).join('');
  return `<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><meta name="viewport" content="width=595, initial-scale=${o.preview ? 0.58 : 1}, user-scalable=yes"><style>${css}</style></head><body>${body}</body></html>`;
}
