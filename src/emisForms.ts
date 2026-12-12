/* (v8.59) استمارتا EMIS (الطالب والتلميذ / الموظفين والمعلمين) بتصميم جديد، PDF و Word، صفحة A4 لكل شخص.
   القيم من سجل EMIS نفسه (getstudent / getemployee)، وألوان التصميم ولون الكتابة حسب اختيار المستخدم */
import { base64, zipStored } from './docx';
import { fieldText, STAFF_SECTIONS, STUDENT_SECTIONS, withStatus, type FieldSpec, type Opts, type Section } from './emisFields';

export type FormKind = 'staff' | 'students';
export type FormTheme = { key: string; name: string; main: string; soft: string };
export const FORM_THEMES: FormTheme[] = [
  { key: 'olive', name: 'زيتي', main: '#24635A', soft: '#EAF2EF' },
  { key: 'navy', name: 'كحلي', main: '#1F4E79', soft: '#E8EFF6' },
  { key: 'maroon', name: 'عنابي', main: '#7A2E2E', soft: '#F5E9E7' },
  { key: 'gray', name: 'رمادي', main: '#3D4549', soft: '#EEF0F1' },
  { key: 'blue', name: 'أزرق', main: '#1565C0', soft: '#E7F0FB' },
  { key: 'teal', name: 'فيروزي', main: '#00796B', soft: '#E3F3F1' },
  { key: 'purple', name: 'بنفسجي', main: '#5B3E96', soft: '#EFEAF7' },
  { key: 'brown', name: 'بني', main: '#795548', soft: '#F3EDEA' },
];
/** لون الكتابة في الاستمارة أسود دائماً، ولون التصميم حسب الاختيار */
const INK = '#111111';
export type FormStyle = { theme: string; ink?: string };
export type FormPerson = { id: number; rec: unknown; image?: string; stage?: string; room?: string };
type Cell = { label: string; value: string; req: boolean };
type Block = { title: string; cells: Cell[] };

const REQ_STUDENT = new Set(['الاسم', 'اسم الأب', 'اسم والد الأب', 'اسم جد الأب', 'تاريخ الولادة', 'الجنس']);
const REQ_STAFF = new Set(['الاسم']);

export function academicYear(d = new Date()): [number, number] {
  const y = d.getFullYear();
  return d.getMonth() >= 8 ? [y, y + 1] : [y - 1, y];
}

function blocks(kind: FormKind, p: FormPerson, opts: Opts, school: string): Block[] {
  const staff = kind === 'staff';
  const rec = staff ? withStatus(p.rec) : p.rec;
  const req = staff ? REQ_STAFF : REQ_STUDENT;
  const val = (fs: FieldSpec) => {
    if (!staff && fs.label === 'الصف الدراسي' && p.stage) return p.stage;
    if (!staff && fs.label === 'الشعبة' && p.room) return p.room;
    const v = fieldText(rec, fs, opts);
    return fs.ed === 'bool' ? v : v;
  };
  const titles = staff
    ? ['أولاً: معلومات الاسم والنسب', 'ثانياً: وثيقة التعريف والبيانات الشخصية', 'ثالثاً: المعلومات الوظيفية والتحصيل الدراسي', 'رابعاً: ذوو الاحتياجات الخاصة والطوارئ والسكن والاتصال']
    : ['أولاً: معلومات الاسم والنسب', 'ثانياً: وثيقة التعريف والبيانات الشخصية', 'ثالثاً: الحالة الاجتماعية والتعليمية والدراسية / الاحتياجات الخاصة (إن وجدت)', 'رابعاً: معلومات السكن'];
  const secs: Section[] = staff ? STAFF_SECTIONS : STUDENT_SECTIONS;
  return secs.map((s, i) => {
    let cells: Cell[] = s.fields.filter(fs => !(staff && fs.label === 'النصاب الأسبوعي')).map(fs => ({ label: fs.label, value: val(fs), req: req.has(fs.label) }));
    if (staff && i === 2) {
      const at = cells.findIndex(c => c.label === 'المنصب الحالي');
      cells.splice(at + 1, 0, { label: 'اسم المدرسة', value: school, req: false });
    }
    return { title: titles[i] || s.title, cells };
  });
}

const esc = (t: string) => String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const themeOf = (k: string) => FORM_THEMES.find(t => t.key === k) || FORM_THEMES[0];
const titleOf = (kind: FormKind) => (kind === 'staff' ? 'استمارة معلومات الموظفين والمعلمين لنظام EMIS' : 'استمارة معلومات الطالب والتلميذ لنظام EMIS');

/* ===================== PDF (HTML) ===================== */
export function formsHtml(kind: FormKind, people: FormPerson[], opts: Opts, school: string, st: FormStyle, fontR: string, fontB: string): string {
  const th = themeOf(st.theme);
  const [y1, y2] = academicYear();
  const page = (p: FormPerson, n: number) => {
    const bl = blocks(kind, p, opts, school);
    const rows = bl
      .map(
        (b, bi) => `
      <div class="sec"><span class="num">${bi + 1}</span><span>${esc(b.title.replace(/^[^:]+:\s*/, ''))}</span></div>
      <div class="grid">${b.cells
        .map(c => `<div class="cell"><div class="lb">${esc(c.label)}${c.req ? ' <b class="star">*</b>' : ''}</div><div class="v">${esc(c.value) || '&nbsp;'}</div></div>`)
        .join('')}</div>`,
      )
      .join('');
    const foot =
      kind === 'students'
        ? `<div class="pledge">أتعهد بصحة المعلومات المدونة أعلاه وأتحمل كافة التبعات القانونية.<span class="sig">اسم ولي الأمر والتوقيع: ............................................</span></div>`
        : `<div class="signs"><div>توقيع الموظف<br/><span>............................</span></div><div>مدير المدرسة<br/><span>............................</span></div></div>`;
    return `<section class="page">
      <header>
        <div class="titles">
          <div class="min">جمهورية العراق — وزارة التربية</div>
          <div class="ttl">${esc(titleOf(kind))}</div>
          <div class="yr">العام الدراسي ${y1} – ${y2}</div>
          <div class="sch">إدارة المدرسة: <b>${esc(school)}</b></div>
        </div>
        <div class="photo">${p.image ? `<img src="${p.image}"/>` : '<span>الصورة<br/>الشخصية</span>'}</div>
      </header>
      ${rows}
      <div class="end">
        <div class="note">ملاحظة: الحقول المؤشرة بنجمة (<b class="star">*</b>) إجبارية لإدخال البيانات في نظام EMIS.</div>
        ${foot}
        <div class="seq">تسلسل الاستمارة: ${n}</div>
      </div>
    </section>`;
  };
  return `<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8"/><style>
@font-face { font-family: 'Tajawal'; src: url(data:font/ttf;base64,${fontR}) format('truetype'); font-weight: 400; }
@font-face { font-family: 'Tajawal'; src: url(data:font/ttf;base64,${fontB}) format('truetype'); font-weight: 700; }
@page { size: A4 portrait; margin: 9mm; }
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; font-family: 'Tajawal', sans-serif; color: #222; }
.page { height: 276mm; overflow: hidden; padding: 5mm 7mm; border: 1.2px solid ${th.main}; border-radius: 3mm; position: relative; page-break-after: always; display: flex; flex-direction: column; }
.page:last-child { page-break-after: auto; }
header { display: flex; align-items: stretch; gap: 6mm; border-bottom: 2px solid ${th.main}; padding-bottom: 3mm; margin-bottom: 3mm; }
.titles { flex: 1; }
.min { font-size: 10.5pt; color: #555; }
.ttl { font-size: 15pt; font-weight: 700; color: ${th.main}; margin: 1mm 0; }
.yr { font-size: 10pt; color: #555; }
.sch { font-size: 11pt; margin-top: 2mm; }
.sch b { color: ${INK}; }
.photo { width: 30mm; height: 38mm; border: 1px solid #999; display: flex; align-items: center; justify-content: center; text-align: center; font-size: 9pt; color: #888; overflow: hidden; background: #fafafa; }
.photo img { width: 100%; height: 100%; object-fit: cover; }
.sec { display: flex; align-items: center; gap: 2.5mm; background: ${th.soft}; color: ${th.main}; font-weight: 700; font-size: 11pt; padding: 1.6mm 3mm; border-right: 4px solid ${th.main}; margin-top: 2mm; }
.num { display: inline-flex; width: 5.5mm; height: 5.5mm; border-radius: 50%; background: ${th.main}; color: #fff; font-size: 8.5pt; align-items: center; justify-content: center; }
.grid { display: grid; grid-template-columns: 1fr 1fr 1fr; column-gap: 5mm; padding: 0 1mm; }
.cell { border-bottom: 1px dotted #aaa; padding: 1.1mm 0 0.6mm; min-height: 8.6mm; }
.lb { font-size: 8pt; color: #777; }
.v { font-size: 10.5pt; font-weight: 700; color: ${INK}; min-height: 4.5mm; }
.star { color: #B53A2E; }
.end { margin-top: auto; font-size: 9pt; }
.note { color: #666; margin-bottom: 2mm; }
.pledge { border: 1px solid ${th.main}; border-radius: 2mm; padding: 2.5mm 3mm; font-size: 10pt; display: flex; justify-content: space-between; gap: 4mm; }
.signs { display: flex; justify-content: space-between; padding: 0 8mm; font-size: 10pt; text-align: center; }
.signs span { color: #999; }
.seq { color: #999; font-size: 8pt; margin-top: 2mm; text-align: left; }
${kind === 'staff' ? '.cell { min-height: 7.7mm; padding-top: 0.8mm; } .photo { width: 27mm; height: 34mm; } header { padding-bottom: 2mm; margin-bottom: 1mm; } .sec { padding: 1.2mm 3mm; }' : ''}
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
  const rels: string[] = [];
  const media: { name: string; data: Uint8Array }[] = [];
  const exts = new Set<string>();
  const CW = 3500; // عرض العمود (3 أعمدة)
  const body = people
    .map((p, pi) => {
      const bl = blocks(kind, p, opts, school);
      // الرأس: العناوين يميناً والصورة يساراً
      let photo = para(run('الصورة الشخصية', { sz: 16, color: '888888' }), { jc: 'center', before: 700 });
      const im = p.image ? imagePart(p.image, pi + 1) : null;
      if (im) {
        rels.push(im.rel);
        media.push(im.file);
        exts.add(im.ext);
        photo = para(drawing(`rImg${pi + 1}`, pi + 1, 1080000, 1368000), { jc: 'center' });
      }
      const head = `<w:tbl><w:tblPr><w:bidiVisual/><w:tblW w:w="10500" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblBorders><w:top w:val="nil"/><w:left w:val="nil"/><w:right w:val="nil"/><w:bottom w:val="single" w:sz="12" w:color="${hex(th.main)}"/><w:insideH w:val="nil"/><w:insideV w:val="nil"/></w:tblBorders></w:tblPr><w:tblGrid><w:gridCol w:w="8700"/><w:gridCol w:w="1800"/></w:tblGrid><w:tr><w:trPr><w:trHeight w:val="2200" w:hRule="exact"/></w:trPr>
        <w:tc><w:tcPr><w:tcW w:w="8700" w:type="dxa"/><w:vAlign w:val="center"/></w:tcPr>
          ${para(run('جمهورية العراق — وزارة التربية', { sz: 20, color: '555555' }))}
          ${para(run(titleOf(kind), { b: true, sz: 30, color: th.main }), { before: 60, after: 60 })}
          ${para(run(`العام الدراسي ${y1} – ${y2}`, { sz: 19, color: '555555' }))}
          ${para(run('إدارة المدرسة: ', { sz: 22 }) + run(school, { b: true, sz: 22, color: INK }), { before: 120 })}
        </w:tc>
        <w:tc><w:tcPr><w:tcW w:w="1800" w:type="dxa"/><w:tcBorders><w:top w:val="single" w:sz="6" w:color="999999"/><w:left w:val="single" w:sz="6" w:color="999999"/><w:bottom w:val="single" w:sz="6" w:color="999999"/><w:right w:val="single" w:sz="6" w:color="999999"/></w:tcBorders><w:vAlign w:val="center"/></w:tcPr>${photo}</w:tc>
      </w:tr></w:tbl>`;
      const secs = bl
        .map(b => {
          const title = `<w:tr><w:tc><w:tcPr><w:tcW w:w="${CW * 3}" w:type="dxa"/><w:gridSpan w:val="3"/><w:shd w:val="clear" w:color="auto" w:fill="${hex(th.soft)}"/><w:tcBorders>${nb}<w:bottom w:val="nil"/><w:right w:val="single" w:sz="24" w:color="${hex(th.main)}"/></w:tcBorders></w:tcPr>${para(run(b.title, { b: true, sz: 21, color: th.main }), { before: 40, after: 40 })}</w:tc></w:tr>`;
          const rows: string[] = [];
          for (let i = 0; i < b.cells.length; i += 3) {
            const cs = [0, 1, 2].map(j => b.cells[i + j]);
            rows.push(
              `<w:tr><w:trPr><w:trHeight w:val="500"/></w:trPr>${cs
                .map(
                  c =>
                    `<w:tc><w:tcPr><w:tcW w:w="${CW}" w:type="dxa"/><w:tcBorders>${nb}<w:bottom w:val="dotted" w:sz="6" w:color="AAAAAA"/></w:tcBorders></w:tcPr>${
                      c ? para(run(c.label, { sz: 15, color: '777777' }) + (c.req ? run(' *', { sz: 15, color: 'B53A2E' }) : '')) + para(run(c.value || ' ', { b: true, sz: 20, color: INK }), { after: 30 }) : para('')
                    }</w:tc>`,
                )
                .join('')}</w:tr>`,
            );
          }
          return `${para('', { after: 80 })}<w:tbl><w:tblPr><w:bidiVisual/><w:tblW w:w="${CW * 3}" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="90" w:type="dxa"/><w:right w:w="90" w:type="dxa"/></w:tblCellMar><w:tblBorders><w:top w:val="nil"/><w:left w:val="nil"/><w:bottom w:val="nil"/><w:right w:val="nil"/><w:insideH w:val="nil"/><w:insideV w:val="nil"/></w:tblBorders></w:tblPr><w:tblGrid><w:gridCol w:w="${CW}"/><w:gridCol w:w="${CW}"/><w:gridCol w:w="${CW}"/></w:tblGrid>${title}${rows.join('')}</w:tbl>`;
        })
        .join('');
      const foot =
        para(run('ملاحظة: الحقول المؤشرة بنجمة (*) إجبارية لإدخال البيانات في نظام EMIS.', { sz: 16, color: '666666' }), { before: 200, after: 80 }) +
        (kind === 'students'
          ? para(run('أتعهد بصحة المعلومات المدونة أعلاه وأتحمل كافة التبعات القانونية.     اسم ولي الأمر والتوقيع: ..................................', { sz: 19 }), { after: 60 })
          : para(run('توقيع الموظف: ............................                    مدير المدرسة: ............................', { sz: 19 }), { after: 60, jc: 'center' })) +
        para(run(`تسلسل الاستمارة: ${pi + 1}`, { sz: 14, color: '999999' }), { jc: 'left' });
      return (pi ? para('', { pageBreak: true }) : '') + head + secs + foot;
    })
    .join('');
  const doc = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="${W}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="567" w:right="680" w:bottom="567" w:left="680" w:header="0" w:footer="0" w:gutter="0"/><w:bidi/></w:sectPr></w:body></w:document>`;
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
