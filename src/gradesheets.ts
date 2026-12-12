/* (v8.43) قوائم الدرجات الرسمية (Word) مملوءة من EMIS:
   - «قوائم درجات الامتحانات الشهرية» للخامس والسادس الابتدائي
   - «سجل درجات الصفوف الأولية» للأول إلى الرابع
   الملف الأصلي نفسه؛ يُكتب اسم المدرسة والصف والشعبة وأسماء التلاميذ الثلاثية (أبجدياً)، والدرجات تبقى فارغة */
import { base64, x, zipStored } from './docx';
import { SHEET_14, SHEET_56, type SheetTpl } from './gradesheets.generated';
import { arCompare, type NameMode, type RosterRow, studentName } from './roster';

export type SheetKind = '56' | '14';
const NAME_W: Record<SheetKind, number> = { '56': 2462, '14': 2268 };
const BASE: Record<SheetKind, number> = { '56': 24, '14': 22 };

/** الصفوف المسموحة لكل قائمة (مفتاح الصف من EMIS) */
export const sheetGrades = (kind: SheetKind) => (kind === '56' ? ['5', '6'] : ['1', '2', '3', '4']);

const fit = (t: string, w: number, base: number) => Math.max(14, Math.min(base, Math.floor((w - 230) / (Math.max(1, [...t].length) * 4.7)))); // عرض الحرف المقاس ≈ 4.1 + هامش أمان
// كل الأسماء بحجم واحد = أكبر حجم يتسع فيه أطول اسم في القائمة
const nameRun = (t: string, sz: number) =>
  t
    ? `<w:r><w:rPr><w:rFonts w:asciiTheme="majorBidi" w:hAnsiTheme="majorBidi" w:cstheme="majorBidi" w:hint="cs" /><w:b /><w:bCs /><w:sz w:val="${sz}" /><w:szCs w:val="${sz}" /><w:rtl /><w:lang w:bidi="ar-IQ" /></w:rPr><w:t xml:space="preserve">${x(t)}</w:t></w:r>`
    : '';

export function gradeSheetDocxBase64(kind: SheetKind, rows: RosterRow[], school: string, classTitle: string, mode: NameMode = '3'): string {
  const tpl: SheetTpl = kind === '56' ? SHEET_56 : SHEET_14;
  const names = rows
    .filter(r => !r.failed)
    .map(r => studentName(r, mode)) // (v8.52) حسب اختيار المستخدم
    .sort((a, b) => arCompare(a, b));
  const extra = Math.max(0, names.length - tpl.capacity);
  const sz = names.reduce((m, n) => Math.min(m, fit(n, NAME_W[kind], BASE[kind])), BASE[kind]);
  const parts = tpl.parts.map(p => {
    let d = p.data;
    if (p.name === 'word/document.xml') {
      d = d.replace('{{EXTRA}}', tpl.row.repeat(extra));
      const seg = d.split('{{N}}');
      d = seg.map((s, i) => (i === 0 ? s : nameRun(names[i - 1] || '', sz) + s)).join('');
    }
    if (d.includes('{{SCHOOL}}') || d.includes('{{CLASS}}') || d.includes('{{COUNT}}'))
      d = d
        .replace('{{SCHOOL}}', x(school || ''))
        .replace('{{CLASS}}', x(classTitle || ''))
        .replace('{{COUNT}}', String(names.length));
    return { name: p.name, data: d };
  });
  return base64(zipStored(parts));
}
