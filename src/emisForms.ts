/* (v8.61) استمارتا EMIS (الطالب والتلميذ / الموظفين والمعلمين) بنفس شكل الاستمارة الرسمية:
   شعار الوزارة وشعار EMIS، أشرطة الأقسام بلون التصميم المختار، والكتابة باللون الأسود دائماً.
   PDF و Word، صفحة A4 لكل شخص، والقيم من سجل EMIS نفسه (getstudent / getemployee) */
import { base64, zipStored } from './docx';
import { fieldText, STAFF_SECTIONS, STUDENT_SECTIONS, withStatus, type FieldSpec, type Opts } from './emisFields';
import { LOGO_EMIS, LOGO_MOE } from './formLogos';

export type FormKind = 'staff' | 'students';
export type FormTheme = { key: string; name: string; main: string; soft: string };
export const FORM_THEMES: FormTheme[] = [
  { key: 'sky', name: 'سماوي', main: '#33AAE2', soft: '#E6F4FB' },
  { key: 'navy', name: 'كحلي', main: '#1F4E79', soft: '#E8EFF6' },
  { key: 'olive', name: 'زيتي', main: '#24635A', soft: '#EAF2EF' },
  { key: 'teal', name: 'فيروزي', main: '#00897B', soft: '#E3F3F1' },
  { key: 'blue', name: 'أزرق', main: '#1565C0', soft: '#E7F0FB' },
  { key: 'purple', name: 'بنفسجي', main: '#5B3E96', soft: '#EFEAF7' },
  { key: 'maroon', name: 'عنابي', main: '#7A2E2E', soft: '#F5E9E7' },
  { key: 'brown', name: 'بني', main: '#795548', soft: '#F3EDEA' },
  { key: 'gray', name: 'رمادي', main: '#3D4549', soft: '#EEF0F1' },
];
/** لون الكتابة في الاستمارة أسود دائماً، ولون التصميم حسب الاختيار */
const INK = '#111111';
const GREEN = '#6AAF46';
export type FormStyle = { theme: string; ink?: string };
export type FormPerson = { id: number; rec: unknown; image?: string; stage?: string; room?: string };
type Cell = { label: string; value: string; req: boolean };
type Block = { title: string; cells: Cell[] };

const REQ_STUDENT = new Set(['الاسم', 'اسم الأب', 'اسم والد الأب', 'اسم جد الأب', 'تاريخ الولادة', 'الجنس']);
const REQ_STAFF = new Set(['الاسم']);

/* ترتيب الحقول كما في الاستمارة الورقية (3 حقول في كل سطر) */
const NAMES = ['الاسم', 'اسم الأب', 'اسم والد الأب', 'اسم جد الأب', 'اللقب', 'اسم الأم', 'اسم والد الأم', 'اسم جد الأم', 'تاريخ الولادة'];
const LAYOUT: Record<FormKind, { title: string; labels: string[] }[]> = {
  staff: [
    { title: 'أولاً: معلومات الاسم والنسب', labels: NAMES },
    {
      title: 'ثانياً: وثيقة التعريف والبيانات الشخصية',
      labels: ['نوع الهوية', 'بلد الإصدار', 'رقم الموحدة / الجنسية', 'السجل', 'الصحيفة', 'الرقم العائلي', 'الرقم الوظيفي', 'الجنس', 'الجنسية', 'دولة التولد', 'مسقط الرأس', 'اللغة الأم', 'الحالة الاجتماعية', 'فئة الدم', 'الديانة'],
    },
    {
      title: 'ثالثاً: المعلومات الوظيفية والتحصيل الدراسي',
      labels: ['نوع التوظيف', 'نوع الموظف', 'الحالة الوظيفية', 'المسمى الوظيفي', 'الدرجة الوظيفية', 'التصنيف', 'العنوان الوظيفي', 'المنصب الحالي', 'اسم المدرسة', 'تاريخ أول تعيين', 'التحصيل الدراسي', 'اسم الكلية / المعهد', 'سنة التخرج', 'الاختصاص', 'ذوي الاحتياجات الخاصة'],
    },
    {
      title: 'رابعاً: ذوي الاحتياجات الخاصة والطوارئ والسكن والاتصال',
      labels: ['التفاصيل', 'جهة الاتصال للطوارئ', 'صلة جهة الطوارئ', 'رقم هاتف الطوارئ', 'المدينة / القرية', 'الحي', 'المحلة', 'الزقاق', 'عنوان حالي', 'أقرب نقطة دالة', 'رقم الهاتف', 'البريد الإلكتروني'],
    },
  ],
  students: [
    { title: 'أولاً: معلومات الاسم والنسب', labels: NAMES },
    {
      title: 'ثانياً: وثيقة التعريف والبيانات الشخصية',
      labels: ['نوع الهوية', 'رقم الموحدة / الجنسية', 'بلد الإصدار', 'السجل', 'الصحيفة', 'الرقم الإحصائي', 'الجنس', 'الجنسية', 'دولة التولد', 'مسقط الرأس', 'اللغة الأم', 'فئة الدم', 'الديانة', 'رقم الهاتف'],
    },
    {
      title: 'ثالثاً: الحالة الاجتماعية والتعليمية والدراسية / الاحتياجات الخاصة (إن وجدت)',
      labels: ['لغة الدرس', 'الاحتياجات الخاصة', 'المستوى المعيشي', 'مشمول بمنحة الرعاية الاجتماعية', 'الصف الدراسي', 'الشعبة'],
    },
    { title: 'رابعاً: معلومات السكن والعمل', labels: ['المدينة / القرية', 'الحي', 'المحلة', 'الزقاق', 'عنوان 1', 'عنوان 2', 'أقرب نقطة دالة', 'البريد الإلكتروني'] },
  ],
};

export function academicYear(d = new Date()): [number, number] {
  const y = d.getFullYear();
  return d.getMonth() >= 8 ? [y, y + 1] : [y - 1, y];
}

function blocks(kind: FormKind, p: FormPerson, opts: Opts, school: string): Block[] {
  const staff = kind === 'staff';
  const rec = staff ? withStatus(p.rec) : p.rec;
  const req = staff ? REQ_STAFF : REQ_STUDENT;
  const specs = new Map<string, FieldSpec>();
  (staff ? STAFF_SECTIONS : STUDENT_SECTIONS).forEach(s => s.fields.forEach(fs => specs.set(fs.label, fs)));
  const val = (label: string) => {
    if (label === 'اسم المدرسة') return school;
    if (!staff && label === 'الصف الدراسي' && p.stage) return p.stage;
    if (!staff && label === 'الشعبة' && p.room) return p.room;
    const fs = specs.get(label);
    return fs ? fieldText(rec, fs, opts) : '';
  };
  return LAYOUT[kind].map(b => ({ title: b.title, cells: b.labels.map(l => ({ label: l, value: val(l), req: req.has(l) })) }));
}

const esc = (t: string) => String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const themeOf = (k: string) => FORM_THEMES.find(t => t.key === k) || FORM_THEMES[0];
const titleOf = (kind: FormKind) => (kind === 'staff' ? 'استمارة معلومات الموظفين والمعلمين لنظام EMIS' : 'استمارة معلومات الطالب والتلميذ لنظام EMIS');
const arDigits = (n: number) => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[+d]);

/* ===================== PDF (HTML) ===================== */
export function formsHtml(kind: FormKind, people: FormPerson[], opts: Opts, school: string, st: FormStyle, fontR: string, fontB: string): string {
  const th = themeOf(st.theme);
  const [y1, y2] = academicYear();
  const stu = kind === 'students';
  const page = (p: FormPerson, n: number) => {
    const bl = blocks(kind, p, opts, school);
    const rows = bl
      .map(
        b => `
      <div class="sec">${esc(b.title)}</div>
      <div class="grid">${b.cells
        .map(c => `<div class="cell"><span class="lb">${esc(c.label)}${c.req ? ' *' : ''}</span> <span class="v">${esc(c.value)}</span></div>`)
        .join('')}</div>`,
      )
      .join('');
    const photo = stu || p.image ? `<div class="photo">${p.image ? `<img src="${p.image}"/>` : '<span>الصورة الشخصية</span>'}</div>` : '<div class="photo none"></div>';
    return `<section class="page"><div class="in">
      <header>
        <div class="logos"><img src="data:image/png;base64,${LOGO_MOE}"/><img src="data:image/png;base64,${LOGO_EMIS}"/></div>
        <div class="titles">
          <div class="min">جمهورية العراق – وزارة التربية</div>
          <div class="ttl">${esc(titleOf(kind))}</div>
          ${stu ? `<div class="yr">العام الدراسي (${arDigits(y1)} - ${arDigits(y2)})</div>` : ''}
          <div class="line"></div>
        </div>
        ${photo}
      </header>
      <div class="sch">إدارة المدرسة: ${esc(school)}</div>
      ${rows}
      <div class="end">
        <div class="noteRow"><div class="note">ملاحظة: الحقول المصحوبة بنجمة (*) إجبارية لإدخال البيانات في نظام (EMIS)</div><div class="done"><span class="box"></span>تم تسجيله</div></div>
        ${stu ? '<div class="pledge">أتعهد بصحة المعلومات المدونة أعلاه وأتحمل كافة التبعات القانونية.&nbsp;&nbsp; اسم ولي الأمر والتوقيع: ______________</div>' : ''}
        <div class="seq">تسلسل الاستمارة: ${n}</div>
      </div>
    </div></section>`;
  };
  return `<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8"/><style>
@font-face { font-family: 'Tajawal'; src: url(data:font/ttf;base64,${fontR}) format('truetype'); font-weight: 400; }
@font-face { font-family: 'Tajawal'; src: url(data:font/ttf;base64,${fontB}) format('truetype'); font-weight: 700; }
@page { size: A4 portrait; margin: 7mm; }
* { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
html, body { margin: 0; padding: 0; font-family: 'Tajawal', sans-serif; color: ${INK}; }
.page { height: 282mm; border: 1.6px solid #111; padding: 2mm; page-break-after: always; }
.page:last-child { page-break-after: auto; }
.in { height: 100%; border: 0.8px solid #bbb; padding: 3mm 3mm 2mm; display: flex; flex-direction: column; }
header { display: flex; align-items: flex-start; gap: 4mm; }
.logos { display: flex; gap: 2mm; align-items: center; width: 40mm; }
.logos img:first-child { width: 22mm; height: 22mm; object-fit: contain; }
.logos img:last-child { width: 15mm; height: 21mm; object-fit: contain; }
.titles { flex: 1; text-align: center; padding-top: 1mm; }
.min { font-size: 13pt; color: ${th.main}; }
.ttl { font-size: 15.5pt; color: ${th.main}; margin: 1.5mm 0; }
.yr { font-size: 11pt; }
.line { width: 75mm; height: 0; border-top: 2px solid ${GREEN}; margin: 3mm auto 0; }
.photo { width: 28mm; height: 36mm; border: 1px solid #111; display: flex; align-items: center; justify-content: center; text-align: center; font-size: 9pt; overflow: hidden; }
.photo.none { border: 0; }
.photo img { width: 100%; height: 100%; object-fit: cover; }
.sch { font-size: 11pt; margin: 2mm 0 1mm; }
.sec { background: ${th.main}; color: #fff; text-align: center; font-size: 12pt; padding: 2.4mm 3mm; margin-top: 2.5mm; }
.grid { display: grid; grid-template-columns: 1fr 1fr 1fr; column-gap: 2mm; padding: 0 1mm; }
.cell { border-bottom: 1px solid #bbb; padding: 2.4mm 1mm 0.8mm; min-height: 9mm; white-space: nowrap; overflow: hidden; }
.lb { font-size: 8.5pt; color: #333; }
.v { font-size: 10.5pt; font-weight: 700; color: ${INK}; }
.end { margin-top: auto; font-size: 9pt; }
.noteRow { display: flex; justify-content: space-between; align-items: center; margin-bottom: 2mm; }
.note { color: #C0392B; }
.done { display: flex; align-items: center; gap: 1.5mm; font-size: 10pt; }
.box { display: inline-block; width: 3.2mm; height: 3.2mm; border: 1px solid #111; }
.pledge { border: 1.2px solid ${GREEN}; padding: 3mm; font-size: 10pt; }
.seq { color: #999; font-size: 8pt; margin-top: 1.5mm; text-align: left; }
${kind === 'staff' ? '.ttl { font-size: 13.5pt; white-space: nowrap; } .cell { min-height: 8.4mm; padding-top: 2mm; } .sec { padding: 2mm 3mm; margin-top: 2mm; }' : ''}
</style></head><body>${people.map((p, i) => page(p, i + 1)).join('')}</body></html>`;
}

/* ===================== Word ===================== */
const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const hex = (c: string) => c.replace('#', '').toUpperCase();
const run = (t: string, o: { b?: boolean; sz?: number; color?: string } = {}) =>
  `<w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/>${o.b ? '<w:b/><w:bCs/>' : ''}${o.color ? `<w:color w:val="${hex(o.color)}"/>` : ''}<w:sz w:val="${o.sz || 20}"/><w:szCs w:val="${o.sz || 20}"/><w:rtl/></w:rPr><w:t xml:space="preserve">${esc(t)}</w:t></w:r>`;
const para = (runs: string, o: { jc?: string; after?: number; before?: number; pageBreak?: boolean } = {}) =>
  `<w:p><w:pPr>${o.pageBreak ? '<w:pageBreakBefore/>' : ''}<w:bidi/><w:spacing w:before="${o.before || 0}" w:after="${o.after || 0}" w:line="240" w:lineRule="auto"/>${o.jc ? `<w:jc w:val="${o.jc}"/>` : ''}</w:pPr>${runs}</w:p>`;
const nb = '<w:top w:val="nil"/><w:left w:val="nil"/><w:right w:val="nil"/>';

function imagePart(dataUrl: string, id: number): { rel: string; file: { name: string; data: Uint8Array }; ext: string } | null {
  const m = /^data:image\/(png|jpe?g);base64,(.*)$/i.exec(dataUrl || '');
  if (!m) return null;
  const ext = m[1].toLowerCase() === 'png' ? 'png' : 'jpeg';
  const bin = b64decode(m[2]);
  return { rel: `<Relationship Id="rImg${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/p${id}.${ext}"/>`, file: { name: `word/media/p${id}.${ext}`, data: bin }, ext };
}
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function b64decode(s: string): Uint8Array {
  const clean = s.replace(/[^A-Za-z0-9+/]/g, '');
  const out = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let o = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const n = (B64.indexOf(clean[i]) << 18) | (B64.indexOf(clean[i + 1]) << 12) | ((B64.indexOf(clean[i + 2] || 'A') & 63) << 6) | (B64.indexOf(clean[i + 3] || 'A') & 63);
    out[o++] = (n >> 16) & 255;
    if (clean[i + 2]) out[o++] = (n >> 8) & 255;
    if (clean[i + 3]) out[o++] = n & 255;
  }
  return out.slice(0, o);
}
const drawing = (rid: string, n: number, cx: number, cy: number) =>
  `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${n}" name="p${n}"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${n}" name="p${n}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;

export function formsDocxBase64(kind: FormKind, people: FormPerson[], opts: Opts, school: string, st: FormStyle): string {
  const th = themeOf(st.theme);
  const [y1, y2] = academicYear();
  const stu = kind === 'students';
  const rels: string[] = [
    '<Relationship Id="rLogo1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/moe.png"/>',
    '<Relationship Id="rLogo2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/emis.png"/>',
  ];
  const media: { name: string; data: Uint8Array }[] = [
    { name: 'word/media/moe.png', data: b64decode(LOGO_MOE) },
    { name: 'word/media/emis.png', data: b64decode(LOGO_EMIS) },
  ];
  const exts = new Set<string>(['png']);
  const CW = 3500; // عرض العمود (3 أعمدة)
  const none = '<w:top w:val="nil"/><w:left w:val="nil"/><w:bottom w:val="nil"/><w:right w:val="nil"/>';
  const box = (c: string, sz = 6) => `<w:top w:val="single" w:sz="${sz}" w:color="${c}"/><w:left w:val="single" w:sz="${sz}" w:color="${c}"/><w:bottom w:val="single" w:sz="${sz}" w:color="${c}"/><w:right w:val="single" w:sz="${sz}" w:color="${c}"/>`;
  const tbl = (grid: number[], rows: string, borders = `${none}<w:insideH w:val="nil"/><w:insideV w:val="nil"/>`) =>
    `<w:tbl><w:tblPr><w:bidiVisual/><w:tblW w:w="${grid.reduce((x, y) => x + y, 0)}" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="80" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar><w:tblBorders>${borders}</w:tblBorders></w:tblPr><w:tblGrid>${grid
      .map(g => `<w:gridCol w:w="${g}"/>`)
      .join('')}</w:tblGrid>${rows}</w:tbl>`;
  let pic = 100;
  const body = people
    .map((p, pi) => {
      const bl = blocks(kind, p, opts, school);
      let photo = stu ? para(run('الصورة الشخصية', { sz: 18 }), { jc: 'center' }) : para('');
      const im = p.image ? imagePart(p.image, pi + 1) : null;
      if (im) {
        rels.push(im.rel);
        media.push(im.file);
        exts.add(im.ext);
        photo = para(drawing(`rImg${pi + 1}`, pi + 1, 1008000, 1296000), { jc: 'center' });
      }
      const logos = para(drawing('rLogo1', ++pic, 760000, 745000) + run(' ') + drawing('rLogo2', ++pic, 530000, 720000), { jc: 'right' });
      // الجدول من اليمين لليسار: الشعارات يميناً، العناوين في الوسط، الصورة يساراً
      const head = tbl(
        [2300, 6200, 2000],
        `<w:tr><w:trPr><w:trHeight w:val="${stu ? 2050 : 1800}" w:hRule="exact"/></w:trPr>
        <w:tc><w:tcPr><w:tcW w:w="2300" w:type="dxa"/><w:vAlign w:val="top"/></w:tcPr>${logos}</w:tc>
        <w:tc><w:tcPr><w:tcW w:w="6200" w:type="dxa"/></w:tcPr>
          ${para(run('جمهورية العراق – وزارة التربية', { sz: 26, color: th.main }), { jc: 'center', before: 60 })}
          ${para(run(titleOf(kind), { sz: 31, color: th.main }), { jc: 'center', before: 80, after: 60 })}
          ${stu ? para(run(`العام الدراسي (${arDigits(y1)} - ${arDigits(y2)})`, { sz: 22 }), { jc: 'center' }) : ''}
          <w:p><w:pPr><w:bidi/><w:pBdr><w:bottom w:val="single" w:sz="18" w:space="1" w:color="${hex(GREEN)}"/></w:pBdr><w:spacing w:before="0" w:after="0"/><w:ind w:left="1400" w:right="1400"/></w:pPr></w:p>
        </w:tc>
        <w:tc><w:tcPr><w:tcW w:w="2000" w:type="dxa"/><w:tcBorders>${stu || im ? box('111111') : none}</w:tcBorders><w:vAlign w:val="center"/></w:tcPr>${photo}</w:tc>
      </w:tr>`,
      );
      const sch = para(run(`إدارة المدرسة: ${school}`, { sz: 22 }), { before: 140, after: 40 });
      const secs = bl
        .map(b => {
          const title = `<w:tr><w:trPr><w:trHeight w:val="560"/></w:trPr><w:tc><w:tcPr><w:tcW w:w="${CW * 3}" w:type="dxa"/><w:gridSpan w:val="3"/><w:shd w:val="clear" w:color="auto" w:fill="${hex(th.main)}"/><w:vAlign w:val="center"/></w:tcPr>${para(run(b.title, { sz: 23, color: '#FFFFFF' }), { jc: 'center' })}</w:tc></w:tr>`;
          const rows: string[] = [];
          for (let i = 0; i < b.cells.length; i += 3) {
            const cs = [0, 1, 2].map(j => b.cells[i + j]);
            rows.push(
              `<w:tr><w:trPr><w:trHeight w:val="${stu ? 500 : 470}"/></w:trPr>${cs
                .map(
                  c =>
                    `<w:tc><w:tcPr><w:tcW w:w="${CW}" w:type="dxa"/><w:tcBorders><w:bottom w:val="single" w:sz="6" w:color="BBBBBB"/></w:tcBorders><w:vAlign w:val="bottom"/></w:tcPr>${
                      c ? para(run(c.label + (c.req ? ' *' : '') + '  ', { sz: 16, color: '333333' }) + run(c.value || '', { b: true, sz: 20, color: INK }), { after: 20 }) : para('')
                    }</w:tc>`,
                )
                .join('')}</w:tr>`,
            );
          }
          return `${para('', { after: 60 })}${tbl([CW, CW, CW], title + rows.join(''))}`;
        })
        .join('');
      const noteRow = tbl(
        [7400, 3100],
        `<w:tr><w:tc><w:tcPr><w:tcW w:w="7400" w:type="dxa"/></w:tcPr>${para(run('ملاحظة: الحقول المصحوبة بنجمة (*) إجبارية لإدخال البيانات في نظام (EMIS)', { sz: 17, color: 'C0392B' }))}</w:tc><w:tc><w:tcPr><w:tcW w:w="3100" w:type="dxa"/></w:tcPr>${para(run('☐ تم تسجيله', { sz: 20 }), { jc: 'left' })}</w:tc></w:tr>`,
      );
      const pledge = stu
        ? tbl([10500], `<w:tr><w:trPr><w:trHeight w:val="600"/></w:trPr><w:tc><w:tcPr><w:tcW w:w="10500" w:type="dxa"/><w:vAlign w:val="center"/></w:tcPr>${para(run('أتعهد بصحة المعلومات المدونة أعلاه وأتحمل كافة التبعات القانونية.    اسم ولي الأمر والتوقيع: ______________', { sz: 20 }))}</w:tc></w:tr>`, `${box(hex(GREEN), 12)}<w:insideH w:val="nil"/><w:insideV w:val="nil"/>`)
        : '';
      const foot = para('', { before: 300 }) + noteRow + para('', { after: 60 }) + pledge + para(run(`تسلسل الاستمارة: ${pi + 1}`, { sz: 14, color: '999999' }), { jc: 'left', before: 60 });
      return (pi ? para('', { pageBreak: true }) : '') + head + sch + secs + foot;
    })
    .join('');
  const doc = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="${W}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="567" w:right="680" w:bottom="567" w:left="680" w:header="0" w:footer="0" w:gutter="0"/><w:pgBorders w:offsetFrom="page"><w:top w:val="single" w:sz="12" w:space="18" w:color="111111"/><w:left w:val="single" w:sz="12" w:space="18" w:color="111111"/><w:bottom w:val="single" w:sz="12" w:space="18" w:color="111111"/><w:right w:val="single" w:sz="12" w:space="18" w:color="111111"/></w:pgBorders><w:bidi/></w:sectPr></w:body></w:document>`;
  const ct = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${
    exts.has('png') ? '<Default Extension="png" ContentType="image/png"/>' : ''
  }${exts.has('jpeg') ? '<Default Extension="jpeg" ContentType="image/jpeg"/>' : ''}<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`;
  const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`;
  const docRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels.join('')}</Relationships>`;
  return base64(
    zipStored([
      { name: '[Content_Types].xml', data: ct },
      { name: '_rels/.rels', data: rootRels },
      { name: 'word/document.xml', data: doc },
      { name: 'word/_rels/document.xml.rels', data: docRels },
      ...media,
    ]),
  );
}
