/* (v8.36) ملف Word (docx) للكشوفات بدون مكتبات: XML + ضغط zip بسيط (بدون ضغط، «stored»)
   من اليمين إلى اليسار، A4 عمودي/أفقي، رأس الجدول يتكرر، والأرقام لا تنكسر */
import { acYear, todayText } from './official';
import { type FieldKey, FIELDS, type Group, needsLandscape, type RosterOptions, type RosterRow, studentName } from './roster';

/* ---------- zip (stored) ---------- */
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
const crc32 = (b: Uint8Array) => {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = CRC_TABLE[(c ^ b[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
export function utf8(s: string): Uint8Array {
  // (v8.47) مصفوفة محجوزة مسبقاً: أسرع وأقل ذاكرة للملفات الكبيرة
  const out = new Uint8Array(s.length * 3);
  let o = 0;
  for (let i = 0; i < s.length; i++) {
    let c = s.charCodeAt(i);
    if (c >= 0xd800 && c <= 0xdbff && i + 1 < s.length) {
      const d = s.charCodeAt(i + 1);
      if (d >= 0xdc00 && d <= 0xdfff) {
        c = 0x10000 + ((c - 0xd800) << 10) + (d - 0xdc00);
        i++;
      }
    }
    if (c < 0x80) out[o++] = c;
    else if (c < 0x800) {
      out[o++] = 0xc0 | (c >> 6);
      out[o++] = 0x80 | (c & 63);
    } else if (c < 0x10000) {
      out[o++] = 0xe0 | (c >> 12);
      out[o++] = 0x80 | ((c >> 6) & 63);
      out[o++] = 0x80 | (c & 63);
    } else {
      out[o++] = 0xf0 | (c >> 18);
      out[o++] = 0x80 | ((c >> 12) & 63);
      out[o++] = 0x80 | ((c >> 6) & 63);
      out[o++] = 0x80 | (c & 63);
    }
  }
  return out.slice(0, o);
}
export function zipStored(files: { name: string; data: string }[]): Uint8Array {
  const parts: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  const u16 = (v: number) => [v & 255, (v >> 8) & 255];
  const u32 = (v: number) => [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255];
  for (const f of files) {
    const name = utf8(f.name);
    const data = utf8(f.data);
    const crc = crc32(data);
    const head = Uint8Array.from([
      ...u32(0x04034b50), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21),
      ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(name.length), ...u16(0),
    ]);
    parts.push(head, name, data);
    central.push(
      Uint8Array.from([
        ...u32(0x02014b50), ...u16(20), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21),
        ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(name.length), ...u16(0), ...u16(0),
        ...u16(0), ...u16(0), ...u32(0), ...u32(offset),
      ]),
      name,
    );
    offset += head.length + name.length + data.length;
  }
  const cdSize = central.reduce((a, b) => a + b.length, 0);
  const end = Uint8Array.from([
    ...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(files.length), ...u16(files.length), ...u32(cdSize), ...u32(offset), ...u16(0),
  ]);
  const all = [...parts, ...central, end];
  const out = new Uint8Array(all.reduce((a, b) => a + b.length, 0));
  let p = 0;
  for (const b of all) {
    out.set(b, p);
    p += b.length;
  }
  return out;
}
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
export function base64(b: Uint8Array): string {
  let s = '';
  for (let i = 0; i < b.length; i += 3) {
    const n = (b[i] << 16) | ((b[i + 1] ?? 0) << 8) | (b[i + 2] ?? 0);
    s += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + (i + 1 < b.length ? B64[(n >> 6) & 63] : '=') + (i + 2 < b.length ? B64[n & 63] : '=');
  }
  return s;
}

/* ---------- WordprocessingML ---------- */
export const x = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const FONT = 'Arial';
// (v8.40) الأرقام والتواريخ تُكتب من اليسار إلى اليمين (بدون w:rtl) حتى لا يعكس Word ترتيبها — كما في PDF
const isNumText = (t: string) => /^[\d\s\-/.:+]+$/.test(t.trim()) && /\d/.test(t);
const run = (t: string, o: { b?: boolean; sz?: number; color?: string; ltr?: boolean } = {}) => {
  const ltr = o.ltr ?? isNumText(t);
  return `<w:r><w:rPr><w:rFonts w:ascii="${FONT}" w:hAnsi="${FONT}" w:cs="${FONT}"/>${o.b ? '<w:b/><w:bCs/>' : ''}${o.color ? `<w:color w:val="${o.color}"/>` : ''}<w:sz w:val="${o.sz ?? 20}"/><w:szCs w:val="${o.sz ?? 20}"/>${ltr ? '' : '<w:rtl/>'}<w:lang w:val="en-US" w:bidi="ar-IQ"/></w:rPr><w:t xml:space="preserve">${x(t)}</w:t></w:r>`;
};
// في فقرة من اليمين إلى اليسار يفسّر Word «right/left» نسبةً لاتجاه النص؛ لذا لا نكتب المحاذاة لليمين أصلاً
// (البداية في فقرة RTL = اليمين تلقائياً)، ونكتب «center» فقط
const jcXml = (jc?: string) => (jc === 'center' ? '<w:jc w:val="center"/>' : '');
const para = (inner: string, o: { jc?: 'center' | 'left' | 'right'; shd?: string; after?: number; before?: number; pageBreak?: boolean } = {}) =>
  `<w:p><w:pPr>${o.pageBreak ? '<w:pageBreakBefore/>' : ''}${o.shd ? `<w:shd w:val="clear" w:color="auto" w:fill="${o.shd}"/>` : ''}<w:bidi/><w:spacing w:before="${o.before ?? 0}" w:after="${o.after ?? 60}"/>${jcXml(o.jc)}</w:pPr>${inner}</w:p>`;
const cell = (inner: string, w: number, o: { fill?: string; nowrap?: boolean; jc?: 'center' | 'right' } = {}) =>
  `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${o.fill ? `<w:shd w:val="clear" w:color="auto" w:fill="${o.fill}"/>` : ''}${o.nowrap ? '<w:noWrap/>' : ''}<w:vAlign w:val="center"/></w:tcPr><w:p><w:pPr><w:bidi/><w:spacing w:before="20" w:after="20"/>${jcXml(o.jc)}</w:pPr>${inner}</w:p></w:tc>`;

/* ---------- (v8.50) الرأس والتواقيع الرسمية (Word) ---------- */
const OFFICIAL_BORDERS = `<w:tblBorders>${['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(b => `<w:${b} w:val="single" w:sz="6" w:space="0" w:color="000000"/>`).join('')}</w:tblBorders>`;
const NO_BORDERS = `<w:tblBorders>${['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(b => `<w:${b} w:val="nil"/>`).join('')}</w:tblBorders>`;
const plainCell = (lines: string[], w: number, jc?: 'center') =>
  `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/><w:vAlign w:val="top"/></w:tcPr>${lines.map(l => `<w:p><w:pPr><w:bidi/><w:spacing w:before="0" w:after="20"/>${jcXml(jc)}</w:pPr>${l}</w:p>`).join('')}</w:tc>`;
function officialHeadDocx(school: string, title: string, sub: string, usable: number, pageBreak: boolean) {
  const w3 = Math.floor(usable / 3);
  // الخلية الأولى يمين الصفحة (الجدول من اليمين إلى اليسار)
  const top =
    `<w:tbl><w:tblPr><w:bidiVisual/><w:tblW w:w="${usable}" w:type="dxa"/>${NO_BORDERS}<w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid><w:gridCol w:w="${w3}"/><w:gridCol w:w="${w3}"/><w:gridCol w:w="${usable - 2 * w3}"/></w:tblGrid><w:tr>` +
    plainCell([run('جمهورية العراق', { b: true, sz: 24 }), run('وزارة التربية', { b: true, sz: 24 }), run(school || 'المدرسة', { b: true, sz: 24 })], w3) +
    plainCell([run(' ', { sz: 20 })], w3) +
    plainCell([run('العام الدراسي: ', { b: true, sz: 22 }) + run(acYear(), { b: true, sz: 22 }), run('التاريخ: ', { b: true, sz: 22 }) + run(todayText(), { b: true, sz: 22 })], usable - 2 * w3) +
    `</w:tr></w:tbl>`;
  const titleP = `<w:p><w:pPr><w:bidi/><w:spacing w:before="120" w:after="60"/><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="${FONT}" w:hAnsi="${FONT}" w:cs="${FONT}"/><w:b/><w:bCs/><w:u w:val="single"/><w:sz w:val="30"/><w:szCs w:val="30"/><w:rtl/></w:rPr><w:t xml:space="preserve">${x(title)}</w:t></w:r></w:p>`;
  return (pageBreak ? para('', { pageBreak: true, after: 0 }) : '') + top + titleP + (sub ? para(run(sub, { sz: 22 }), { jc: 'center', after: 120 }) : '');
}
function officialSignDocx(names: string[], usable: number) {
  const w = Math.floor(usable / names.length);
  return (
    para(run(' ', { sz: 10 }), { after: 300 }) +
    `<w:tbl><w:tblPr><w:bidiVisual/><w:tblW w:w="${usable}" w:type="dxa"/>${NO_BORDERS}<w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>${names.map(() => `<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid><w:tr><w:trPr><w:cantSplit/></w:trPr>` +
    names.map(n => plainCell([run(n, { b: true, sz: 22 }), run(' ', { sz: 22 }), run('الاسم والتوقيع: ....................', { sz: 18 })], w, 'center')).join('') +
    `</w:tr></w:tbl>`
  );
}

const NUM: FieldKey[] = ['idNumber', 'phone', 'dob'];
const label = (k: FieldKey) => FIELDS.find(f => f.key === k)!.label.replace('المشمولون بالرعاية الاجتماعية', 'الرعاية الاجتماعية');
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// افتراضيات المستند: عربي من اليمين إلى اليسار بخط Arial
const STYLES_XML =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
  '<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:eastAsia="Arial" w:cs="Arial"/><w:sz w:val="20"/><w:szCs w:val="20"/><w:lang w:val="en-US" w:eastAsia="en-US" w:bidi="ar-IQ"/></w:rPr></w:rPrDefault>' +
  '<w:pPrDefault><w:pPr><w:bidi/><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>' +
  '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/><w:pPr><w:bidi/></w:pPr><w:rPr><w:rtl/></w:rPr></w:style>' +
  '<w:style w:type="table" w:default="1" w:styleId="TableNormal"><w:name w:val="Normal Table"/><w:tblPr><w:bidiVisual/><w:tblInd w:w="0" w:type="dxa"/><w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="108" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="108" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style>' +
  '</w:styles>';
const SETTINGS_XML =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:settings xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:defaultTabStop w:val="720"/><w:characterSpacingControl w:val="doNotCompress"/><w:themeFontLang w:val="en-US" w:bidi="ar-IQ"/><w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat></w:settings>';

export function rosterDocxBase64(groups: Group[], o0: RosterOptions, school: string): string {
  const margin = 567;
  const all = groups.flatMap(g => g.rows);
  const order = ['n', 'name', ...o0.fields] as string[];
  const FLEX = ['name', 'mother', 'address', 'living'];
  // twips لكل حرف × حجم الخط (نصف نقطة) — تقدير متحفّظ (أعرض من Arial) حتى لا يلتف النص في أي برنامج
  const per = (k: string) => (k === 'n' || NUM.includes(k as FieldKey) ? 6.0 : k === 'name' ? 6.8 : 6.5);
  const textOf = (k: string, r: RosterRow, i: number) => (k === 'n' ? String(i + 1) : k === 'name' ? studentName(r, o0.fourPart) : String(r[k as FieldKey] ?? ''));
  const p90 = (arr: number[]) => {
    const a = [...arr].sort((x2, y) => x2 - y);
    return a.length ? a[Math.min(a.length - 1, Math.floor(a.length * 0.9))] : 3;
  };
  const len: Record<string, number> = {};
  for (const k of order) {
    const l = all.map((r, i) => [...textOf(k, r, i)].length);
    len[k] = Math.max(k === 'n' ? 2 : 3, FLEX.includes(k) ? p90(l) : Math.max(0, ...l));
    // العمود لا يضيق عن أطول كلمة في عنوانه (فلا تنكسر الكلمة في رأس الجدول)
    // أطول كلمة في العنوان (العنوان بخط أصغر 85%) — فلا تنكسر الكلمة في رأس الجدول
    const hw = Math.max(...(k === 'n' ? ['ت'] : k === 'name' ? ['اسم', 'الطالب'] : label(k as FieldKey).split(/\s+/)).map(w => [...w].length));
    len[k] = Math.max(len[k], Math.ceil(hw * 0.85));
  }
  const need = (k: string, size: number) => Math.ceil(len[k] * per(k) * size + 200);
  const total = (size: number) => order.reduce((a, k) => a + need(k, size), 0);
  // (v8.40) أفقي تلقائياً إن لم تتسع الأعمدة عمودياً بخط 7.5pt (بتقدير Word المتحفّظ)، أو إن اختاره المستخدم / احتاجه PDF
  const o = { ...o0, landscape: needsLandscape(groups, o0) || total(15) > 11906 - margin * 2 };
  // عرض الصفحة المتاح بوحدة twips (A4: 11906 × 16838، الهوامش 567 = 1سم)
  const pageW = o.landscape ? 16838 : 11906;
  const pageH = o.landscape ? 11906 : 16838;
  const usable = pageW - margin * 2;
  let sz = 20; // 10pt
  while (sz > 14 && total(sz) > usable) sz -= 1;
  const widths: Record<string, number> = {};
  for (const k of order) widths[k] = need(k, sz);
  const sum = order.reduce((a, k) => a + widths[k], 0);
  if (sum <= usable) {
    const grow = sum - widths.n;
    for (const k of order) if (k !== 'n') widths[k] = Math.floor(widths[k] + ((usable - sum) * widths[k]) / grow);
  } else {
    const flex = order.filter(k => FLEX.includes(k));
    const rigid = order.filter(k => !FLEX.includes(k)).reduce((a, k) => a + widths[k], 0);
    const fneed = flex.reduce((a, k) => a + widths[k], 0);
    const avail = Math.max(flex.length * 900, usable - rigid);
    for (const k of flex) widths[k] = Math.floor((avail * widths[k]) / fneed);
  }
  // حجم كل خلية: أكبر حجم يجعل النص في سطر واحد (لا يقل عن 6pt؛ وإن لم يتسع يلتف بدل أن يُقص)
  const fitCell = (k: string, v: string) => {
    const f = Math.floor((widths[k] - 160) / (Math.max(1, [...v].length) * per(k)));
    return { size: Math.max(12, Math.min(sz, f)), wrap: f < 12 };
  };

  // كل الأسماء بحجم واحد في الملف كله = حجم أطول اسم
  const nameFit = groups
    .flatMap(g => g.rows)
    .reduce((m, r) => {
      const f = fitCell('name', studentName(r, o0.fourPart));
      return f.size < m.size ? f : m;
    }, { size: sz, wrap: false });
  // (v8.50) تصميم رسمي: أبيض وأسود، رأس رمادي
  const GRAY = 'D9D9D9';
  const border = OFFICIAL_BORDERS;
  const body = groups
    .map((g, gi) => {
      const boys = g.rows.filter(r => r.gender === 'm').length;
      const girls = g.rows.filter(r => r.gender === 'f').length;
      const head = officialHeadDocx(
        school,
        `قائمة بأسماء طلبة ${g.stage}${g.room ? ` / الشعبة (${g.room})` : ''}`,
        [`العدد الكلي: ${g.rows.length}`, boys ? `الذكور: ${boys}` : '', girls ? `الإناث: ${girls}` : ''].filter(Boolean).join('     '),
        usable,
        gi > 0,
      );
      const hdr =
        `<w:tr><w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>` +
        ['ت', 'اسم الطالب', ...o.fields.map(label)].map((h, i) => cell(run(h, { b: true, sz: Math.max(14, Math.round(sz * 0.85)) }), widths[order[i]], { fill: GRAY, jc: 'center' })).join('') +
        `</w:tr>`;
      const rows = g.rows
        .map((r, i) => {
          const fill = undefined;
          const cells = [
            cell(run(String(i + 1), { sz }), widths.n, { fill, nowrap: true, jc: 'center' }),
            // كل خلية في سطر واحد: يصغر الخط بقدر الحاجة فقط (لا ينزل حرف ولا رقم)
            (() => {
              const nm = studentName(r, o.fourPart);
              return cell(run(nm, { b: true, sz: nameFit.size }), widths.name, { fill, nowrap: !nameFit.wrap, jc: 'center' });
            })(),
            ...o.fields.map(k => {
              const v = String(r[k] ?? '') || '—';
              const isNum = NUM.includes(k) || k === 'welfare';
              const f = fitCell(k, v);
              return cell(run(v, { sz: f.size }), widths[k], { fill, nowrap: !f.wrap, jc: isNum ? 'center' : 'right' });
            }),
          ];
          return `<w:tr><w:trPr><w:cantSplit/></w:trPr>${cells.join('')}</w:tr>`;
        })
        .join('');
      const table = `<w:tbl><w:tblPr><w:bidiVisual/><w:tblW w:w="${usable}" w:type="dxa"/>${border}<w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="70" w:type="dxa"/><w:right w:w="70" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${order.map(k => `<w:gridCol w:w="${widths[k]}"/>`).join('')}</w:tblGrid>${hdr}${rows}</w:tbl>`;
      const sign = officialSignDocx(['المعلم المسؤول', 'معاون المدير', 'مدير المدرسة'], usable);
      return head + table + sign;
    })
    .join('');
  const sect = `<w:sectPr><w:pgSz w:w="${pageW}" w:h="${pageH}"${o.landscape ? ' w:orient="landscape"' : ''}/><w:pgMar w:top="${margin}" w:right="${margin}" w:bottom="${margin}" w:left="${margin}" w:header="300" w:footer="300" w:gutter="0"/><w:bidi/></w:sectPr>`;
  const document = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}${sect}</w:body></w:document>`;
  return packDocx(document);
}

/** يجمع ملف Word من document.xml */
function packDocx(document: string): string {
  const files = [
    {
      name: '[Content_Types].xml',
      data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/></Types>',
    },
    {
      name: '_rels/.rels',
      data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
    },
    { name: 'word/document.xml', data: document },
    {
      name: 'word/_rels/document.xml.rels',
      data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/></Relationships>',
    },
    { name: 'word/styles.xml', data: STYLES_XML },
    { name: 'word/settings.xml', data: SETTINGS_XML },
  ];
  return base64(zipStored(files));
}

/** (v8.50) إحصاء المدرسة (Word) بالتصميم الرسمي */
export function statsDocxBase64(headers: string[], rows: string[][], school: string): string {
  const margin = 567;
  const pageW = 16838, pageH = 11906; // أفقي: 9 أعمدة
  const usable = pageW - margin * 2;
  const w0 = [2600, 1500];
  const rest = Math.floor((usable - w0[0] - w0[1]) / (headers.length - 2));
  const widths = headers.map((_, i) => (i < 2 ? w0[i] : rest));
  const hdr = `<w:tr><w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>${headers.map((h, i) => cell(run(h, { b: true, sz: 22 }), widths[i], { fill: 'D9D9D9', jc: 'center' })).join('')}</w:tr>`;
  const body = rows
    .map((r, ri) => {
      const last = ri === rows.length - 1;
      return `<w:tr><w:trPr><w:cantSplit/></w:trPr>${r.map((v, i) => cell(run(v, { sz: 22, b: last || i === 0 }), widths[i], { fill: last ? 'EFEFEF' : undefined, jc: 'center', nowrap: true })).join('')}</w:tr>`;
    })
    .join('');
  const table = `<w:tbl><w:tblPr><w:bidiVisual/><w:tblW w:w="${usable}" w:type="dxa"/>${OFFICIAL_BORDERS}<w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>${widths.map(w => `<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>${hdr}${body}</w:tbl>`;
  const content = officialHeadDocx(school, 'إحصائية أعداد الطلبة حسب الصف والشعبة', '', usable, false) + table + officialSignDocx(['معاون المدير', 'مدير المدرسة'], usable);
  const sect = `<w:sectPr><w:pgSz w:w="${pageW}" w:h="${pageH}" w:orient="landscape"/><w:pgMar w:top="${margin}" w:right="${margin}" w:bottom="${margin}" w:left="${margin}" w:header="300" w:footer="300" w:gutter="0"/><w:bidi/></w:sectPr>`;
  return packDocx(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${content}${sect}</w:body></w:document>`);
}
