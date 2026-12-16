/* (v8.38) استمارة «قائمة أسماء تلاميذ الصف السادس الابتدائي المشاركين في الامتحانات العامة» (Word)
   تُملأ في الملف الرسمي نفسه من بيانات EMIS؛ وما ليس في EMIS يبقى فارغاً */
import { base64, x, zipStored } from './docx';
import { acYears } from './official';
import { FORM6_PARTS, FORM6_ROW } from './form6.generated';
import { arCompare, type RosterRow, type NameMode, studentName } from './roster';

const MIN_ROWS = 25; // عدد أسطر الاستمارة الأصلية
// عرض أعمدة جدول الطلاب في الاستمارة (twips): ت، الاسم، الجنس، الديانة، الجنسية، التولد، اسم الأم، مسقط الرأس، الانتساب
const COL_W = [532, 3026, 751, 892, 892, 976, 1718, 1301, 1042]; // (v8.39) اسم التلميذ أعرض
/** أكبر حجم خط (نصف نقطة) يجعل النص في سطر واحد داخل عرض الخلية — لا ينزل حرف ولا رقم */
export const fitSz = (text: string, widthTw: number, base: number, min = 12, perText = 6.6) => {
  const len = Math.max(1, [...text].length);
  // عرض الحرف ≈ هذا × الحجم (twips) — تقدير متحفّظ (أعرض من Arial) حتى لا يلتف النص في أي برنامج
  const perChar = /^[\d\s\-/.:]+$/.test(text) ? 6.0 : perText;
  const fit = Math.floor((widthTw - 230) / (len * perChar));
  return Math.max(min, Math.min(base, fit));
};
// (v8.40) الأرقام (الترقيم، الرموز، السنة، الأعداد) بدون w:rtl حتى لا يعكس Word ترتيبها
const run = (t: string, sz = 24) =>
  t
    ? `<w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial" /><w:b /><w:bCs /><w:sz w:val="${sz}" /><w:szCs w:val="${sz}" />${/^[\d\s\-/.:]+$/.test(t.trim()) ? '' : '<w:rtl />'}<w:lang w:bidi="ar-IQ" /></w:rPr><w:t xml:space="preserve">${x(t)}</w:t></w:r>`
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

export function form6DocxBase64(rows: RosterRow[], school: string, mode: NameMode = '4'): string {
  const list = sixthGrade(rows)
    .map(r => ({ r, name: studentName(r, mode) }))
    .sort((a, b) => arCompare(a.name, b.name) || a.r.id - b.r.id);
  const boys = list.filter(v => v.r.gender === 'm').length;
  const girls = list.filter(v => v.r.gender === 'f').length;
  const values = (i: number, v: { r: RosterRow; name: string }) => {
    const r = v.r;
    return [
      String(i + 1),
      v.name,
      genderCode(r.gender),
      religionCode(r.relText),
      nationality(r.natText),
      (r.dob || '').slice(0, 4),
      [r.m1, r.m2].filter(Boolean).join(' '),
      '', // مسقط الرأس (المحافظة): غير موجود في EMIS
      '', // الانتساب: غير موجود في EMIS
    ];
  };
  const nameSz = list.reduce((m, v) => Math.min(m, fitSz(v.name || 'x', COL_W[1], 22, 12, 5.8)), 22);
  const motherSz = list.reduce((m, v) => Math.min(m, fitSz([v.r.m1, v.r.m2].filter(Boolean).join(' ') || 'x', COL_W[6], 22, 12, 5.8)), 22);
  const cells = (i: number, v?: { r: RosterRow; name: string }) => {
    const c = v ? values(i, v) : ['', '', '', '', '', '', '', '', ''];
    let row = FORM6_ROW;
    c.forEach((t, k) => {
      // اسم التلميذ واسم الأم: حجم واحد لكل العمود (أكبر حجم يتسع فيه أطول اسم)؛ وغيرهما حسب طول القيمة
      row = row.replace(`{{C${k}}}`, run(t, k === 1 ? nameSz : k === 6 ? motherSz : fitSz(k === 0 ? String(list.length).replace(/\d/g, '0') : t || 'x', COL_W[k], 24)));
    });
    return row;
  };
  const rowsXml = [...list.map((v, i) => cells(i, v)), ...Array.from({ length: Math.max(0, MIN_ROWS - list.length) }, (_, i) => cells(list.length + i))].join('');
  const parts = FORM6_PARTS.map(p =>
    p.name === 'word/document.xml'
      ? {
          name: p.name,
          data: p.data
            .replace('{{SCHOOL}}', run(school || '', fitSz(school || '', 3685, 24)))
            .replace('{{BOYS}}', run(' ' + boys, 22))
            .replace('{{GIRLS}}', run(' ' + girls, 22))
            .replace('{{TOTAL}}', run(' ' + list.length, 22))
            .replace('{{ROWS}}', rowsXml)
            .replace('{{Y1}}', String(acYears()[0]))
            .replace('{{Y2}}', String(acYears()[1])),
        }
      : p,
  );
  return base64(zipStored(parts));
}
