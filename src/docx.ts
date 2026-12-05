/* (v8.36) ملف Word (docx) للكشوفات بدون مكتبات: XML + ضغط zip بسيط (بدون ضغط، «stored»)
   من اليمين إلى اليسار، A4 عمودي/أفقي، رأس الجدول يتكرر، والأرقام لا تنكسر */
import { type FieldKey, FIELDS, type Group, type RosterOptions, type RosterRow, studentName } from './roster';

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
function utf8(s: string): Uint8Array {
  const out: number[] = [];
  for (let i = 0; i < s.length; i++) {
    let c = s.charCodeAt(i);
    if (c >= 0xd800 && c <= 0xdbff && i + 1 < s.length) {
      const d = s.charCodeAt(i + 1);
      if (d >= 0xdc00 && d <= 0xdfff) {
        c = 0x10000 + ((c - 0xd800) << 10) + (d - 0xdc00);
        i++;
      }
    }
    if (c < 0x80) out.push(c);
    else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
    else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
  }
  return Uint8Array.from(out);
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
const run = (t: string, o: { b?: boolean; sz?: number; color?: string } = {}) =>
  `<w:r><w:rPr><w:rFonts w:ascii="${FONT}" w:hAnsi="${FONT}" w:cs="${FONT}"/>${o.b ? '<w:b/><w:bCs/>' : ''}${o.color ? `<w:color w:val="${o.color}"/>` : ''}<w:sz w:val="${o.sz ?? 20}"/><w:szCs w:val="${o.sz ?? 20}"/><w:rtl/></w:rPr><w:t xml:space="preserve">${x(t)}</w:t></w:r>`;
const para = (inner: string, o: { jc?: 'center' | 'left' | 'right'; shd?: string; after?: number; before?: number; pageBreak?: boolean } = {}) =>
  `<w:p><w:pPr>${o.pageBreak ? '<w:pageBreakBefore/>' : ''}<w:bidi/>${o.shd ? `<w:shd w:val="clear" w:color="auto" w:fill="${o.shd}"/>` : ''}<w:spacing w:before="${o.before ?? 0}" w:after="${o.after ?? 60}"/><w:jc w:val="${o.jc ?? 'right'}"/></w:pPr>${inner}</w:p>`;
const cell = (inner: string, w: number, o: { fill?: string; nowrap?: boolean; jc?: 'center' | 'right' } = {}) =>
  `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${o.fill ? `<w:shd w:val="clear" w:color="auto" w:fill="${o.fill}"/>` : ''}${o.nowrap ? '<w:noWrap/>' : ''}<w:vAlign w:val="center"/></w:tcPr><w:p><w:pPr><w:bidi/><w:spacing w:before="20" w:after="20"/><w:jc w:val="${o.jc ?? 'right'}"/></w:pPr>${inner}</w:p></w:tc>`;

const NUM: FieldKey[] = ['idNumber', 'phone', 'dob'];
const label = (k: FieldKey) => FIELDS.find(f => f.key === k)!.label.replace('المشمولون بالرعاية الاجتماعية', 'الرعاية الاجتماعية');
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export function rosterDocxBase64(groups: Group[], o: RosterOptions, school: string): string {
  // عرض الصفحة المتاح بوحدة twips (A4: 11906 × 16838، الهوامش 567 = 1سم)
  const pageW = o.landscape ? 16838 : 11906;
  const pageH = o.landscape ? 11906 : 16838;
  const margin = 567;
  const usable = pageW - margin * 2;
  const all = groups.flatMap(g => g.rows);
  const maxLen = (f: (r: RosterRow) => string) => all.reduce((m, r) => Math.max(m, f(r).length), 0);
  // حجم الخط (نصف نقطة): 20 = 10pt، يصغر حتى تتسع الأعمدة الثابتة
  let sz = 20;
  const charTw = (s: number) => s * 6.2; // عرض رقم تقريبي بالـ twips لهذا الحجم
  const fixedChars: Partial<Record<string, number>> = { n: String(all.length).length + 1 };
  for (const k of o.fields) if (NUM.includes(k) || k === 'welfare') fixedChars[k] = Math.max(label(k).length * 0.7, maxLen(r => String(r[k] ?? '')));
  const flex = ['name', ...o.fields.filter(k => !NUM.includes(k) && k !== 'welfare')];
  const flexMin: Record<string, number> = { name: o.fourPart ? 2600 : 2100, address: 2200, mother: 1800, living: 1300 };
  const fixedSum = (s: number) => Object.values(fixedChars).reduce((a: number, c) => a + (c || 0) * charTw(s) + 220, 0);
  const flexSum = flex.reduce((a, k) => a + (flexMin[k] || 1500), 0);
  while (sz > 15 && fixedSum(sz) + flexSum > usable) sz -= 1;
  const widths: Record<string, number> = {};
  for (const [k, c] of Object.entries(fixedChars)) widths[k] = Math.ceil((c || 0) * charTw(sz) + 220);
  const rest = Math.max(usable - Object.values(widths).reduce((a, b) => a + b, 0), flex.length * 900);
  const wt: Record<string, number> = { name: o.fourPart ? 1.5 : 1.2, address: 1.7, mother: 1.2, living: 0.8 };
  const tw = flex.reduce((a, k) => a + (wt[k] || 1), 0);
  for (const k of flex) widths[k] = Math.floor((rest * (wt[k] || 1)) / tw);
  const order = ['n', 'name', ...o.fields] as string[];

  const NAVY = '0F3B57', GOLD = 'C9A24A', ZEBRA = 'F3F6FA', LIGHT = 'EEF3F8';
  const border = `<w:tblBorders>${['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(b => `<w:${b} w:val="single" w:sz="4" w:space="0" w:color="CBD6E2"/>`).join('')}</w:tblBorders>`;
  const body = groups
    .map((g, gi) => {
      const boys = g.rows.filter(r => r.gender === 'm').length;
      const girls = g.rows.filter(r => r.gender === 'f').length;
      const head =
        para(run('كشف بيانات الطلاب', { b: true, sz: 30, color: 'FFFFFF' }), { jc: 'center', shd: NAVY, after: 0, pageBreak: gi > 0 }) +
        para(run(school || 'المدرسة', { b: true, sz: 24, color: 'E9C97A' }), { jc: 'center', shd: NAVY, after: 0 }) +
        para(run(' ', { sz: 6 }), { shd: GOLD, after: 80 }) +
        para(run([g.stage, g.room ? 'الشعبة ' + g.room : 'بدون شعبة'].join(' — '), { b: true, sz: 24, color: NAVY }), { jc: 'center', shd: LIGHT, after: 40 }) +
        para(
          run(
            [`عدد الطلاب: ${g.rows.length}`, boys ? `الذكور: ${boys}` : '', girls ? `الإناث: ${girls}` : '', `تاريخ الكشف: ${today()}`, 'المصدر: EMIS']
              .filter(Boolean)
              .join('   |   '),
            { sz: 18, color: '3A4B5A' },
          ),
          { jc: 'center', shd: LIGHT, after: 120 },
        );
      const hdr =
        `<w:tr><w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>` +
        ['ت', 'اسم الطالب', ...o.fields.map(label)].map((h, i) => cell(run(h, { b: true, sz, color: 'FFFFFF' }), widths[order[i]], { fill: NAVY, jc: 'center' })).join('') +
        `</w:tr>`;
      const rows = g.rows
        .map((r, i) => {
          const fill = i % 2 ? ZEBRA : undefined;
          const cells = [
            cell(run(String(i + 1), { sz, color: '6A7886' }), widths.n, { fill, nowrap: true, jc: 'center' }),
            cell(run(studentName(r, o.fourPart), { b: true, sz }), widths.name, { fill }),
            ...o.fields.map(k => {
              const v = String(r[k] ?? '') || '—';
              const isNum = NUM.includes(k) || k === 'welfare';
              return cell(run(v, { sz: k === 'address' || k === 'mother' ? sz - 1 : sz }), widths[k], { fill, nowrap: isNum, jc: isNum ? 'center' : 'right' });
            }),
          ];
          return `<w:tr><w:trPr><w:cantSplit/></w:trPr>${cells.join('')}</w:tr>`;
        })
        .join('');
      const table = `<w:tbl><w:tblPr><w:bidiVisual/><w:tblW w:w="${usable}" w:type="dxa"/><w:tblLayout w:type="fixed"/>${border}<w:tblCellMar><w:left w:w="70" w:type="dxa"/><w:right w:w="70" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${order.map(k => `<w:gridCol w:w="${widths[k]}"/>`).join('')}</w:tblGrid>${hdr}${rows}</w:tbl>`;
      // خانات التوقيع
      const sw = Math.floor(usable / 4);
      const sign =
        para(run(' ', { sz: 10 }), { after: 200 }) +
        `<w:tbl><w:tblPr><w:bidiVisual/><w:tblW w:w="${usable}" w:type="dxa"/><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>${[0, 1, 2, 3].map(() => `<w:gridCol w:w="${sw}"/>`).join('')}</w:tblGrid><w:tr><w:trPr><w:trHeight w:val="900"/></w:trPr>` +
        ['المعلم المسؤول', 'معاون المدير', 'مدير المدرسة', 'الختم']
          .map(t => cell(run('.....................', { sz: 18, color: 'B9C6D3' }) + run('  ' + t, { b: true, sz: 18, color: t === 'الختم' ? 'A07A20' : '5A6B7A' }), sw, { jc: 'center' }))
          .join('') +
        `</w:tr></w:tbl>`;
      return head + table + sign;
    })
    .join('');
  const sect = `<w:sectPr><w:pgSz w:w="${pageW}" w:h="${pageH}"${o.landscape ? ' w:orient="landscape"' : ''}/><w:pgMar w:top="${margin}" w:right="${margin}" w:bottom="${margin}" w:left="${margin}" w:header="300" w:footer="300" w:gutter="0"/><w:bidi/></w:sectPr>`;
  const document = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}${sect}</w:body></w:document>`;
  const files = [
    {
      name: '[Content_Types].xml',
      data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
    },
    {
      name: '_rels/.rels',
      data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
    },
    { name: 'word/document.xml', data: document },
  ];
  return base64(zipStored(files));
}
