/* (v8.50) التصميم الرسمي للكشوف والإحصاء (PDF و Word): أبيض وأسود، رأس «جمهورية العراق / وزارة التربية»،
   عنوان في الوسط، جدول بحدود سوداء ورأس رمادي، وتواقيع في الأسفل — بدون ألوان أو زخارف */
export const esc = (s: string) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** العام الدراسي: يبدأ في أيلول */
export const acYears = (d = new Date()): [number, number] => {
  const y = d.getFullYear();
  return d.getMonth() >= 8 ? [y, y + 1] : [y - 1, y];
};
export const acYear = (d = new Date()) => acYears(d).join(' - ');
/** بالأرقام العربية الهندية (٢٠٢٦ - ٢٠٢٧) */
export const acYearAr = (d = new Date()) => acYear(d).replace(/\d/g, c => '٠١٢٣٤٥٦٧٨٩'[Number(c)]);
export const todayText = (d = new Date()) => `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}`;

/** رأس الصفحة الرسمي (HTML) */
export const officialHeadHtml = (school: string, title: string, sub?: string) => `
<div class="ohead">
  <div class="or">جمهورية العراق<br>وزارة التربية<br><b>${esc(school || 'المدرسة')}</b></div>
  <div class="oc"></div>
  <div class="ol">العام الدراسي: ${esc(acYear())}<br>التاريخ: <span class="ltr">${esc(todayText())}</span></div>
</div>
<div class="otitle">${esc(title)}</div>
${sub ? `<div class="osub">${esc(sub)}</div>` : ''}`;

export const officialSignHtml = (names: string[]) =>
  `<div class="osign">${names.map(n => `<div><b>${esc(n)}</b><span>الاسم والتوقيع</span></div>`).join('')}</div>`;

/** الأنماط الرسمية المشتركة (HTML) */
export const OFFICIAL_CSS = `
body { color: #000; }
.ohead { display: flex; justify-content: space-between; align-items: flex-start; font-size: 12.5px; line-height: 1.7; margin-bottom: 6px; }
.ohead .or { text-align: right; }
.ohead .ol { text-align: left; }
.ohead .oc { flex: 1; }
.ltr { direction: ltr; unicode-bidi: embed; }
.otitle { text-align: center; font-size: 16px; font-weight: 800; text-decoration: underline; text-underline-offset: 5px; margin: 4px 0 4px; }
.osub { text-align: center; font-size: 12px; margin-bottom: 8px; }
table { width: 100%; border-collapse: collapse; table-layout: fixed; }
thead { display: table-header-group; }
th, td { border: 1px solid #000; }
th { background: #D9D9D9; color: #000; font-weight: 700; padding: 5px 3px; line-height: 1.3; font-size: .95em; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
td { padding: 4px 5px; vertical-align: middle; white-space: nowrap; overflow: hidden; color: #000; }
tr { page-break-inside: avoid; }
.osign { display: flex; justify-content: space-between; gap: 20px; margin-top: 26px; page-break-inside: avoid; font-size: 12.5px; }
.osign div { flex: 1; text-align: center; display: flex; flex-direction: column; gap: 26px; }
.osign span { font-size: 10.5px; border-top: 1px dotted #000; padding-top: 3px; margin: 0 14px; }
`;

/** (v8.50) إحصاء المدرسة (PDF) بالتصميم الرسمي */
export function statsHtml(headers: string[], rows: string[][], school: string, fontRegular: string, fontBold: string) {
  const body = rows
    .map((r, ri) => `<tr${ri === rows.length - 1 ? ' class="tot"' : ''}>${r.map((v, i) => `<td${i === 0 ? ' class="g"' : ''}>${esc(v)}</td>`).join('')}</tr>`)
    .join('');
  return `<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><style>
@font-face { font-family: 'Tajawal'; src: url(data:font/ttf;base64,${fontRegular}) format('truetype'); font-weight: 400; }
@font-face { font-family: 'Tajawal'; src: url(data:font/ttf;base64,${fontBold}) format('truetype'); font-weight: 700; }
@page { size: A4 landscape; margin: 10mm; }
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; }
body { font-family: 'Tajawal', 'Noto Naskh Arabic', sans-serif; }
${OFFICIAL_CSS}
table { font-size: 12.5px; }
td { text-align: center; }
td.g { font-weight: 700; }
tr.tot td { font-weight: 700; background: #EFEFEF; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
</style></head><body>
${officialHeadHtml(school, 'إحصائية أعداد الطلبة حسب الصف والشعبة')}
<table><thead><tr>${headers.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table>
</body></html>`;
}
