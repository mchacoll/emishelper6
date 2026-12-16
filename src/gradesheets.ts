/* (v8.43) قوائم الدرجات الرسمية (Word) مملوءة من EMIS:
   - «قوائم درجات الامتحانات الشهرية» للخامس والسادس الابتدائي
   - «سجل درجات الصفوف الأولية» للأول إلى الرابع
   الملف الأصلي نفسه؛ يُكتب اسم المدرسة والصف والشعبة وأسماء التلاميذ الثلاثية (أبجدياً)، والدرجات تبقى فارغة */
import { base64, x, zipStored } from './docx';
import { acYears } from './official';
import { SHEET_14, SHEET_56, SHEET_GEN, SHEET_WJ, type SheetTpl } from './gradesheets.generated';
import { arCompare, type NameMode, type RosterRow, studentName } from './roster';

// wj = (v8.52) سجل الصفوف الأولية الخاص بمدرسة الوجدان الابتدائية
// gen = (v8.54) سجل الصفوف الأولية العام لكل المدارس الابتدائية (اسم المدرسة من EMIS)
export type SheetKind = '56' | '14' | 'wj' | 'gen';
const NAME_W: Record<SheetKind, number> = { '56': 2462, '14': 2268, wj: 2534, gen: 2700 };
const BASE: Record<SheetKind, number> = { '56': 24, '14': 22, wj: 24, gen: 30 };

/** الصفوف المسموحة لكل قائمة (مفتاح الصف من EMIS) */
export const sheetGrades = (kind: SheetKind) => (kind === '56' ? ['5', '6'] : ['1', '2', '3', '4']);
export const SHEET_TITLE: Record<SheetKind, string> = { '56': 'قوائم درجات الامتحانات الشهرية', '14': 'سجل درجات الصفوف الأولية', wj: 'سجل درجات الوجدان — الصفوف الأولية', gen: 'سجل درجات الصفوف الأولية (عام)' };

const fit = (t: string, w: number, base: number) => Math.max(14, Math.min(base, Math.floor((w - 230) / (Math.max(1, [...t].length) * 4.7)))); // عرض الحرف المقاس ≈ 4.1 + هامش أمان
// كل الأسماء بحجم واحد = أكبر حجم يتسع فيه أطول اسم في القائمة
const nameRun = (t: string, sz: number) =>
  t
    ? `<w:r><w:rPr><w:rFonts w:asciiTheme="majorBidi" w:hAnsiTheme="majorBidi" w:cstheme="majorBidi" w:hint="cs" /><w:b /><w:bCs /><w:sz w:val="${sz}" /><w:szCs w:val="${sz}" /><w:rtl /><w:lang w:bidi="ar-IQ" /></w:rPr><w:t xml:space="preserve">${x(t)}</w:t></w:r>`
    : '';

/** (v8.54) السجل العام: صفحة لكل 24 تلميذاً، والرأس (المدرسة والصف والشعبة والسنة) في كل صفحة، والتسلسل أرقام عادية */
function generalSheet(names: string[], school: string, grade: string, section: string): string {
  const T = SHEET_GEN;
  const [y1, y2] = acYears();
  const sz = names.reduce((m, n) => Math.min(m, fit(n, NAME_W.gen, BASE.gen)), BASE.gen);
  const schoolSz = Math.max(20, Math.min(32, Math.floor(4100 / (Math.max(1, [...school].length) * 4.6))));
  const schoolRun = `<w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:eastAsia="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman" /><w:b /><w:bCs /><w:sz w:val="${schoolSz}" /><w:szCs w:val="${schoolSz}" /><w:rtl /></w:rPr><w:t xml:space="preserve">${x(school)}</w:t></w:r>`;
  // (v8.79) في الفقرات العربية يعكس Word «right» إلى اليسار: «left» = يمين الصفحة فعلاً.
  // فتصير «إدارة / مدرسة» ملاصقة لليمين، و«الصف / الشعبة» إلى يمين خانتها (أقرب للوسط ومرتبة)
  const head = T.head
    .replace(/<w:jc w:val="right" \/>/g, '<w:jc w:val="left" />')
    .replace('{{SCHOOLRUN}}', school ? schoolRun : '')
    .replace('{{GRADE}}', x(grade))
    .replace('{{SECTION}}', x(section))
    .replace('{{Y1}}', String(y1))
    .replace('{{Y2}}', String(y2));
  // (v8.79) سطر التواقيع كان مسافات فيلتف إلى سطر ثانٍ ويُسقط الصفحة الثانية: صار جدولاً بلا حدود بخانتين
  const sigIdx = T.foot.lastIndexOf('<w:p>', T.foot.indexOf('مرشدة الصف'));
  const sigCell = (t: string) =>
    `<w:tc><w:tcPr><w:tcW w:w="5625" w:type="dxa" /><w:tcBorders><w:top w:val="nil" /><w:left w:val="nil" /><w:bottom w:val="nil" /><w:right w:val="nil" /></w:tcBorders></w:tcPr><w:p><w:pPr><w:bidi /><w:spacing w:after="0" w:line="240" w:lineRule="auto" /><w:jc w:val="center" /></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman" /><w:b /><w:bCs /><w:sz w:val="30" /><w:szCs w:val="30" /><w:rtl /></w:rPr><w:t>${t}</w:t></w:r></w:p></w:tc>`;
  const sig = `<w:tbl><w:tblPr><w:bidiVisual /><w:tblW w:w="11250" w:type="dxa" /><w:tblInd w:w="108" w:type="dxa" /><w:tblBorders><w:top w:val="nil" /><w:left w:val="nil" /><w:bottom w:val="nil" /><w:right w:val="nil" /><w:insideH w:val="nil" /><w:insideV w:val="nil" /></w:tblBorders><w:tblLayout w:type="fixed" /></w:tblPr><w:tblGrid><w:gridCol w:w="5625" /><w:gridCol w:w="5625" /></w:tblGrid><w:tr>${sigCell('مرشدة الصف')}${sigCell('المدير')}</w:tr></w:tbl><w:p><w:pPr><w:spacing w:after="0" w:line="20" w:lineRule="exact" /></w:pPr></w:p>`;
  const foot = (sigIdx > 0 ? T.foot.slice(0, sigIdx) + sig : T.foot).replace('{{COUNT}}', String(names.length));
  // (v8.79) صف أقصر قليلاً، وعدد الصفوف حسب التلاميذ (مع 3 فارغة للإضافة) — فتبقى القائمة صفحة واحدة
  const per = Math.min(T.perPage, Math.max(names.length + 3, 18));
  const shrink = (r: string) => r.replace('<w:trHeight w:val="442" />', '<w:trHeight w:val="410" />');
  const ROW = shrink(T.row);
  const LAST = shrink(T.last);
  const pages = Math.max(1, Math.ceil(names.length / T.perPage));
  let body = '';
  for (let p = 0; p < pages; p++) {
    let rowsXml = '';
    const n0 = pages > 1 ? T.perPage : per;
    for (let i = 0; i < n0; i++) {
      const k = p * T.perPage + i;
      const n = names[k];
      rowsXml += (i === n0 - 1 ? LAST : ROW).replace('{{RN}}', n ? String(k + 1) : '').replace('{{N}}', nameRun(n || '', sz));
    }
    // صفحة جديدة لكل مجموعة (فقرة صغيرة جداً حتى لا تزيد طول الصفحة)
    if (p > 0) body += '<w:p><w:pPr><w:pageBreakBefore /><w:spacing w:after="0" w:line="20" w:lineRule="exact" /></w:pPr></w:p>';
    else body += T.first;
    body += head + T.table.replace('{{ROWS}}', rowsXml) + foot;
  }
  return base64(zipStored(T.parts.map(pt => ({ name: pt.name, data: pt.name === 'word/document.xml' ? pt.data.replace('{{BODY}}', body) : pt.data }))));
}

export function gradeSheetDocxBase64(kind: SheetKind, rows: RosterRow[], school: string, classTitle: string, mode: NameMode = '3', grade = '', section = ''): string {
  if (kind === 'gen')
    return generalSheet(
      rows
        .filter(r => !r.failed)
        .map(r => studentName(r, mode))
        .sort((a, b) => arCompare(a, b)),
      school,
      grade,
      section,
    );
  const tpl: SheetTpl = kind === '56' ? SHEET_56 : kind === 'wj' ? SHEET_WJ : SHEET_14;
  const names = rows
    .filter(r => !r.failed)
    .map(r => studentName(r, mode)) // (v8.52) حسب اختيار المستخدم
    .sort((a, b) => arCompare(a, b));
  const extra = Math.max(0, names.length - tpl.capacity);
  const sz = names.reduce((m, n) => Math.min(m, fit(n, NAME_W[kind], BASE[kind])), BASE[kind]);
  const parts = tpl.parts.map(p => {
    let d = p.data;
    if (p.name === 'word/document.xml') {
      d = d.replace('{{EXTRA}}', Array.from({ length: extra }, (_, i) => tpl.row.replace('{{RN}}', String(tpl.capacity + i + 1))).join(''));
      const seg = d.split('{{N}}');
      d = seg.map((s, i) => (i === 0 ? s : nameRun(names[i - 1] || '', sz) + s)).join('');
    }
    if (d.includes('{{SCHOOL}}') || d.includes('{{CLASS}}') || d.includes('{{COUNT}}'))
      d = d
        .replace('{{SCHOOL}}', x(school || ''))
        .split('{{CLASS}}')
        .join(x(classTitle || ''))
        .replace('{{COUNT}}', String(names.length));
    // (v8.53) السنة الدراسية تلقائياً
    if (d.includes('{{Y1}}')) d = d.split('{{Y1}}').join(String(acYears()[0])).split('{{Y2}}').join(String(acYears()[1]));
    return { name: p.name, data: d };
  });
  return base64(zipStored(parts));
}
