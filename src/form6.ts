/* (v8.38) استمارة «قائمة أسماء تلاميذ الصف السادس الابتدائي المشاركين في الامتحانات العامة» (Word)
   تُملأ في الملف الرسمي نفسه من بيانات EMIS؛ وما ليس في EMIS يبقى فارغاً */
import { base64, x, zipStored } from './docx';
import { FORM6_PARTS, FORM6_ROW } from './form6.generated';
import { arCompare, type RosterRow } from './roster';

const MIN_ROWS = 25; // عدد أسطر الاستمارة الأصلية
const run = (t: string, sz = 24) =>
  t
    ? `<w:r><w:rPr><w:b /><w:bCs /><w:sz w:val="${sz}" /><w:szCs w:val="${sz}" /><w:rtl /><w:lang w:bidi="ar-IQ" /></w:rPr><w:t xml:space="preserve">${x(t)}</w:t></w:r>`
    : '';

const genderCode = (g?: string) => (g === 'm' ? '1' : g === 'f' ? '2' : '');
const religionCode = (t?: string) => {
  const s = String(t || '');
  if (!s.trim()) return '';
  if (/اسلام|إسلام|مسلم/.test(s)) return '3';
  if (/مسيح/.test(s)) return '4';
  return '5';
};
const nationality = (t?: string) => {
  const s = String(t || '').trim();
  if (!s) return '';
  return /عراق/.test(s) ? 'عراقية' : s;
};

/** طلاب السادس الابتدائي من نسخة EMIS */
export const sixthGrade = (rows: RosterRow[]) => rows.filter(r => !r.failed && r.gk === '6');

export function form6DocxBase64(rows: RosterRow[], school: string): string {
  const list = sixthGrade(rows)
    .map(r => ({ r, name: [r.name, r.father, r.gf, r.ggf].filter(Boolean).join(' ') || r.full || '' }))
    .sort((a, b) => arCompare(a.name, b.name) || a.r.id - b.r.id);
  const boys = list.filter(v => v.r.gender === 'm').length;
  const girls = list.filter(v => v.r.gender === 'f').length;
  const cells = (i: number, v?: { r: RosterRow; name: string }) => {
    const r = v?.r;
    const c = v
      ? [
          String(i + 1),
          v.name,
          genderCode(r!.gender),
          religionCode(r!.relText),
          nationality(r!.natText),
          (r!.dob || '').slice(0, 4),
          [r!.m1, r!.m2].filter(Boolean).join(' '),
          '', // مسقط الرأس (المحافظة): غير موجود في EMIS
          '', // الانتساب: غير موجود في EMIS
        ]
      : ['', '', '', '', '', '', '', '', ''];
    let row = FORM6_ROW;
    c.forEach((t, k) => {
      // أحجام تناسب عرض أعمدة الاستمارة: الاسم واسم الأم 10.5، الجنسية 9 (لا تنكسر «عراقية»)
      row = row.replace(`{{C${k}}}`, run(t, k === 1 || k === 6 ? 21 : k === 4 ? 18 : 24));
    });
    return row;
  };
  const rowsXml = [...list.map((v, i) => cells(i, v)), ...Array.from({ length: Math.max(0, MIN_ROWS - list.length) }, (_, i) => cells(list.length + i))].join('');
  const parts = FORM6_PARTS.map(p =>
    p.name === 'word/document.xml'
      ? {
          name: p.name,
          data: p.data
            .replace('{{SCHOOL}}', x(school || ''))
            .replace('{{BOYS}}', ' ' + boys)
            .replace('{{GIRLS}}', ' ' + girls)
            .replace('{{TOTAL}}', ' ' + list.length)
            .replace('{{ROWS}}', rowsXml),
        }
      : p,
  );
  return base64(zipStored(parts));
}
