/* (v8.47) «سجل الدرجات للمدارس المتوسطة والثانوية»: صفحة لكل طالب
   - الاسم الرباعي والمواليد والصف والشعبة من EMIS
   - رقم القيد من ملفات «القيد» (Word) التي تستوردها المدرسة — تبقى في الهاتف فقط ولا تُرفع إلى أي مكان
   - رقم الصفحة متسلسل في الصف كله: من أول اسم في الشعبة أ إلى آخر اسم في آخر شعبة
   - كشف اختلاف بين أسماء ملف القيد وأسماء EMIS */
import * as XLSX from 'xlsx';

import { base64, utf8, x, zipStored } from './docx';
import { acYearAr } from './official';
import { QEED_LOGO_B64, QEED_LOGO_NAME, QEED_LOGO_REL, QEED_PAGE, QEED_PARTS } from './qeed.generated';
import { QEED3_PAGE, QEED3_PARTS } from './qeed3.generated';
import { arCompare, arKey, lc, type NameMode, type RosterRow, studentName } from './roster';

export type QeedEntry = { name: string; qeed: string; room: string };
export type QeedVariant = 'azadi' | 'generic';

/* ---------- قراءة ملف القيد (Word) ---------- */
function utf8Decode(b: ArrayLike<number>): string {
  let s = '';
  for (let i = 0; i < b.length; ) {
    const c = b[i++];
    let cp = c;
    if (c >= 0xf0) cp = ((c & 7) << 18) | ((b[i++] & 63) << 12) | ((b[i++] & 63) << 6) | (b[i++] & 63);
    else if (c >= 0xe0) cp = ((c & 15) << 12) | ((b[i++] & 63) << 6) | (b[i++] & 63);
    else if (c >= 0xc0) cp = ((c & 31) << 6) | (b[i++] & 63);
    s += String.fromCodePoint(cp);
  }
  return s;
}
const textOf = (xml: string) =>
  (xml.match(/<w:t(?: [^>]*)?>[^<]*<\/w:t>/g) || [])
    .map(t => t.replace(/<[^>]+>/g, ''))
    .join('')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
/** حرف الشعبة: «جـ» ← ج ، «أ» تبقى أ */
const roomLetter = (s: string) => s.replace(/ـ/g, '').trim();

/** يقرأ جدول «ت | اسم الطالب | رقم القيد» (عمودين في الصفحة أو أكثر)، والشعبة من «الفهرست أ» */
export function parseQeedDocx(b64: string, fileName = ''): QeedEntry[] {
  const cfb = XLSX.CFB.read(b64, { type: 'base64' });
  const e = XLSX.CFB.find(cfb, '/word/document.xml') || XLSX.CFB.find(cfb, 'word/document.xml');
  if (!e || !e.content) throw new Error('ليس ملف Word صالحاً');
  const xml = utf8Decode(e.content as ArrayLike<number>);
  const all = textOf(xml);
  const rm = all.match(/الفهرست\s*([^\s\d]{1,3})/) || fileName.match(/_([^\s_.]{1,3})\.docx$/i);
  const room = rm ? roomLetter(rm[1]) : '';
  const out: QeedEntry[] = [];
  for (const tr of xml.match(/<w:tr[ >][\s\S]*?<\/w:tr>/g) || []) {
    const cells = (tr.match(/<w:tc>[\s\S]*?<\/w:tc>/g) || []).map(textOf);
    // كل ثلاث خلايا: ت ، الاسم ، رقم القيد
    for (let i = 0; i + 2 < cells.length; i += 3) {
      const [n, name, q] = [cells[i], cells[i + 1], cells[i + 2]];
      if (!/^\d+$/.test(n.replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))) || !name || !/\d/.test(q)) continue;
      out.push({ name, qeed: q.replace(/\s+/g, ' ').replace(/\s*\/\s*/g, ' / ').trim(), room });
    }
  }
  if (!out.length) throw new Error('لم أجد جدول «اسم الطالب — رقم القيد» في الملف');
  return out;
}

/* ---------- المطابقة وكشف الاختلاف ---------- */
const joinKey = (s: string) => arKey(s).replace(/^ال/, '').replace(/\s+/g, '');
const emis4 = (r: RosterRow) => [r.name, r.father, r.gf, r.ggf].filter(Boolean).join(' ') || r.full || '';
function lev(a: string, b: string, max: number) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      best = Math.min(best, cur[j]);
    }
    if (best > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}

export type QeedMatch = { row: RosterRow; entry?: QeedEntry; nameDiff: boolean; roomDiff: boolean };
export type QeedReport = {
  matches: Map<number, QeedMatch>;
  nameDiffs: { emis: string; file: string; room: string; qeed: string }[];
  roomDiffs: { name: string; fileRoom: string; emisRoom: string; qeed: string }[];
  noQeed: { name: string; room: string }[];
  notInEmis: QeedEntry[];
};

/** rows = طلاب الصف المختار من EMIS ؛ all = كل طلاب المدرسة (حتى لا يُعدّ طالب نُقل لصف آخر «غير موجود») */
export function matchQeed(rows: RosterRow[], all: RosterRow[], entries: QeedEntry[]): QeedReport {
  const pool = all.filter(r => !r.failed);
  const used = new Set<number>();
  const byEntry = new Map<QeedEntry, RosterRow>();
  const tiers: ((e: string, r: string) => boolean)[] = [
    (e, r) => e === r,
    (e, r) => e.length >= 8 && r.length >= 8 && (r.startsWith(e) || e.startsWith(r)),
    (e, r) => lev(e, r, 2) <= 2,
  ];
  const keys = new Map(pool.map(r => [r.id, joinKey(emis4(r))]));
  for (const t of tiers) {
    for (const e of entries) {
      if (byEntry.has(e)) continue;
      const ek = joinKey(e.name);
      const c = pool.filter(r => !used.has(r.id) && t(ek, keys.get(r.id) || ''));
      // عند التشابه: نفضّل الشعبة نفسها، وإلا يجب أن يكون المرشح واحداً فقط
      const same = c.filter(r => arKey(r.room) === arKey(e.room));
      const pick = c.length === 1 ? c[0] : same.length === 1 ? same[0] : undefined;
      if (pick) {
        used.add(pick.id);
        byEntry.set(e, pick);
      }
    }
  }
  const rep: QeedReport = { matches: new Map(), nameDiffs: [], roomDiffs: [], noQeed: [], notInEmis: [] };
  const inSel = new Set(rows.map(r => r.id));
  for (const e of entries) {
    const r = byEntry.get(e);
    if (!r) {
      rep.notInEmis.push(e);
      continue;
    }
    const nameDiff = joinKey(e.name) !== keys.get(r.id);
    const roomDiff = !!e.room && arKey(r.room) !== arKey(e.room);
    if (!inSel.has(r.id)) continue;
    rep.matches.set(r.id, { row: r, entry: e, nameDiff, roomDiff });
    if (nameDiff) rep.nameDiffs.push({ emis: emis4(r), file: e.name, room: r.room, qeed: e.qeed });
    if (roomDiff) rep.roomDiffs.push({ name: emis4(r), fileRoom: e.room, emisRoom: r.room, qeed: e.qeed });
  }
  for (const r of rows) if (!rep.matches.has(r.id)) rep.noQeed.push({ name: emis4(r), room: r.room });
  return rep;
}

/** ترتيب الصف: الشعب (أ، ب، ج…) ثم الأسماء أبجدياً — ومنه رقم الصفحة */
export function orderGrade(rows: RosterRow[]) {
  return rows
    .filter(r => !r.failed)
    .slice()
    .sort((a, b) => lc(a.room, b.room) || arCompare(emis4(a), emis4(b)));
}

export function reportText(rep: QeedReport, title: string) {
  const L: string[] = [`كشف الاختلاف — ${title}`, ''];
  if (rep.nameDiffs.length) {
    L.push(`▪ اختلاف في الاسم (${rep.nameDiffs.length}):`);
    rep.nameDiffs.forEach((d, i) => L.push(`${i + 1}. EMIS: ${d.emis}\n    ملف القيد: ${d.file} — قيد ${d.qeed} — شعبة ${d.room}`));
    L.push('');
  }
  if (rep.roomDiffs.length) {
    L.push(`▪ اختلاف في الشعبة (${rep.roomDiffs.length}):`);
    rep.roomDiffs.forEach((d, i) => L.push(`${i + 1}. ${d.name} — في ملف القيد: ${d.fileRoom} ، في EMIS: ${d.emisRoom}`));
    L.push('');
  }
  if (rep.noQeed.length) {
    L.push(`▪ في EMIS بدون رقم قيد (${rep.noQeed.length}):`);
    rep.noQeed.forEach((d, i) => L.push(`${i + 1}. ${d.name} — شعبة ${d.room}`));
    L.push('');
  }
  if (rep.notInEmis.length) {
    L.push(`▪ في ملف القيد وغير موجود في EMIS (${rep.notInEmis.length}):`);
    rep.notInEmis.forEach((d, i) => L.push(`${i + 1}. ${d.name} — قيد ${d.qeed} — شعبة ${d.room}`));
  }
  if (L.length === 2) L.push('لا يوجد أي اختلاف ✔');
  return L.join('\n');
}

/* ---------- ملف Word ---------- */
// (v8.48) المواليد: السنة فقط
const dobText = (d?: string) => (String(d || '').match(/^(\d{4})/) || [])[1] || '';
function fromB64(s: string): Uint8Array {
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const clean = s.replace(/[^A-Za-z0-9+/]/g, '');
  const out = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let o = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const n = (A.indexOf(clean[i]) << 18) | (A.indexOf(clean[i + 1]) << 12) | ((A.indexOf(clean[i + 2]) & 63) << 6) | (A.indexOf(clean[i + 3]) & 63);
    out[o++] = (n >> 16) & 255;
    if (i + 2 < clean.length) out[o++] = (n >> 8) & 255;
    if (i + 3 < clean.length) out[o++] = n & 255;
  }
  return out.subarray(0, o);
}
const PAGE_BREAK = '<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/><w:rPr><w:sz w:val="2"/></w:rPr></w:pPr><w:r><w:rPr><w:sz w:val="2"/></w:rPr><w:br w:type="page"/></w:r></w:p>';

/**
 * grade = كل طلاب الصف مرتبين (orderGrade) — منه رقم الصفحة
 * pick = الطلاب المطلوب طباعتهم (شعبة واحدة أو الصف كله)
 */
export type QeedStyle = { color: string; bold: boolean };
/** شعار المدرسة المرفوع (اختياري) للنسخة العامة — يوضع في نفس مكان شعار ئازادي */
export type QeedLogo = { b64: string; png?: boolean };
export const QEED_COLORS: { hex: string; label: string }[] = [
  { hex: '000000', label: 'أسود' },
  { hex: '1F3A93', label: 'أزرق' },
  { hex: '0F3B57', label: 'كحلي' },
  { hex: 'C00000', label: 'أحمر' },
  { hex: '1E7B34', label: 'أخضر' },
  { hex: '6A1B9A', label: 'بنفسجي' },
  { hex: '8B5A00', label: 'بني' },
];

/** (v8.90) الثالث المتوسط له قالب Word خاص (سجل مختلف الدروس والأعمدة)؛ الأول والثاني يبقيان على القالب القديم */
export const isThirdMiddle = (stage?: string) => {
  const t = String(stage || '').replace(/[أإآ]/g, 'ا');
  return /الثالث|3/.test(t) && /متوسط/.test(t);
};

/** الشعار المستعمل: ئازادي شعارها المدمج، والعامة شعار المدرسة المرفوع إن وُجد */
export const qeedLogoOf = (variant: QeedVariant, logo?: QeedLogo | null): { b64: string; png: boolean } | null =>
  variant === 'azadi' ? { b64: QEED_LOGO_B64, png: false } : logo && logo.b64 ? { b64: logo.b64, png: !!logo.png } : null;

/** أبعاد الصورة (PNG / JPEG) من رأس الملف، حتى لا يتشوه الشعار */
function imgSize(b64: string, png: boolean): [number, number] {
  try {
    const b = fromB64(b64.slice(0, 120000));
    if (png) return [((b[16] << 24) | (b[17] << 16) | (b[18] << 8) | b[19]) >>> 0, ((b[20] << 24) | (b[21] << 16) | (b[22] << 8) | b[23]) >>> 0];
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) { i++; continue; }
      const m = b[i + 1];
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return [(b[i + 7] << 8) | b[i + 8], (b[i + 5] << 8) | b[i + 6]];
      i += 2 + ((b[i + 2] << 8) | b[i + 3]);
    }
  } catch {}
  return [1, 1];
}

/** بيانات صفحة كل طالب (مشتركة بين Word و PDF والمعاينة) */
export type QeedPage = { page: number; name: string; dob: string; cls: string; qeed: string };
export function qeedPages(grade: RosterRow[], pick: Set<number>, rep: QeedReport, classOf: (r: RosterRow) => string, mode: NameMode = '4'): QeedPage[] {
  const out: QeedPage[] = [];
  grade.forEach((r, i) => {
    if (!pick.has(r.id)) return;
    out.push({ page: i + 1, name: studentName(r, mode), dob: dobText(r.dob), cls: classOf(r), qeed: rep.matches.get(r.id)?.entry?.qeed || '' });
  });
  return out;
}

/** Word الثالث المتوسط: صفحة لكل طالب، والشعار في وسط الرأس (بين المدرسة وبيانات الطالب) */
function qeed3DocxBase64(pages: QeedPage[], school: string, style: QeedStyle, logo: { b64: string; png: boolean } | null): string {
  const B = style.bold ? '<w:b/><w:bCs/>' : '<w:b w:val="false"/><w:bCs w:val="false"/>';
  const C = /^[0-9A-F]{6}$/i.test(style.color) && style.color !== '000000' ? `<w:color w:val="${style.color}"/>` : '';
  const ext = logo ? (logo.png ? 'png' : 'jpg') : '';
  const [iw, ih] = logo ? imgSize(logo.b64, logo.png) : [1, 1];
  const MAXW = 900000; // ≈ 2.5 سم
  const cx = iw >= ih ? MAXW : Math.round((MAXW * iw) / ih);
  const cy = iw >= ih ? Math.round((MAXW * ih) / Math.max(1, iw)) : MAXW;
  const drawing = (id: number) =>
    `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:effectExtent t="0" r="0" b="0" l="0"/><wp:docPr id="${id}" name="logo${id}" descr=""/><wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="0" name="logo.${ext}" descr=""/><pic:cNvPicPr><a:picLocks noChangeAspect="1" noChangeArrowheads="1"/></pic:cNvPicPr></pic:nvPicPr><pic:blipFill><a:blip r:embed="rId90"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr bwMode="auto"><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
  // أحجام الخط: الأطول يُصغَّر حتى يتسع في خانته
  const nameSz = (n: string) => (n.length > 34 ? 18 : n.length > 28 ? 20 : 23);
  const schoolSz = school.length > 34 ? 18 : school.length > 26 ? 20 : 24;
  const body = pages
    .map((p, i) =>
      QEED3_PAGE.replace('{{SCHOOL}}', x(school))
        .replace(/\{\{SSZ\}\}/g, String(schoolSz))
        .replace('{{YEAR}}', acYearAr())
        .replace('{{PAGE}}', String(p.page))
        .replace('{{NAME}}', x(p.name))
        .replace(/\{\{NSZ\}\}/g, String(nameSz(p.name)))
        .replace('{{DOB}}', x(p.dob))
        .replace('{{CLASS}}', x(p.cls))
        .replace('{{QEED}}', x(p.qeed))
        .replace('{{PRINCIPAL}}', '')
        .replace('{{LOGO}}', logo ? drawing(i + 1) : '')
        .split('{{B}}{{C}}')
        .join(B + C),
    )
    .join(PAGE_BREAK);
  const files: { name: string; data: string | Uint8Array }[] = QEED3_PARTS.map(part => {
    let d = part.data;
    if (part.name === 'word/document.xml') d = d.replace('{{PAGES}}', body);
    if (part.name === 'word/_rels/document.xml.rels')
      d = d.replace('{{LOGOREL}}', logo ? `<Relationship Id="rId90" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/logo.${ext}"/>` : '');
    return { name: part.name, data: d };
  });
  if (logo) files.push({ name: `word/media/logo.${ext}`, data: fromB64(logo.b64) });
  return base64(zipStored(files));
}

export function qeedDocxBase64(
  variant: QeedVariant,
  grade: RosterRow[],
  pick: Set<number>,
  rep: QeedReport,
  school: string,
  classOf: (r: RosterRow) => string,
  style: QeedStyle = { color: '000000', bold: true },
  mode: NameMode = '4',
  logo?: QeedLogo | null,
): string {
  // (v8.90) الثالث المتوسط ← القالب الجديد
  if (isThirdMiddle(grade.find(r => pick.has(r.id))?.stage)) {
    return qeed3DocxBase64(qeedPages(grade, pick, rep, classOf, mode), school || (variant === 'azadi' ? 'متوسطة ئازادي للبنين' : ''), style, qeedLogoOf(variant, logo));
  }
  // شعار يُدمج: ئازادي شعارها المدمج، والعامة شعار المدرسة المرفوع إن وُجد
  const useLogo =
    variant === 'azadi'
      ? { b64: QEED_LOGO_B64, name: QEED_LOGO_NAME, rel: QEED_LOGO_REL }
      : logo && logo.b64
        ? (() => {
            const ext = logo.png ? 'png' : 'jpg';
            return { b64: logo.b64, name: QEED_LOGO_NAME.replace(/\.jpg$/, '.' + ext), rel: QEED_LOGO_REL.replace(/\.jpg"/, '.' + ext + '"') };
          })()
        : null;
  const pages: string[] = [];
  const B = style.bold ? '<w:b/><w:bCs/>' : '<w:b w:val="false"/><w:bCs w:val="false"/>';
  const C = /^[0-9A-F]{6}$/i.test(style.color) && style.color !== '000000' ? `<w:color w:val="${style.color}"/>` : '';
  grade.forEach((r, i) => {
    if (!pick.has(r.id)) return;
    const m = rep.matches.get(r.id);
    let p = QEED_PAGE.replace('{{SCHOOL}}', x(school || (variant === 'azadi' ? 'متوسطة ئازادي للبنين' : '')))
      .replace('{{YEAR}}', acYearAr())
      .replace('{{PAGE}}', String(i + 1))
      .replace('{{NAME}}', x(studentName(r, mode)))
      .replace('{{DOB}}', x(dobText(r.dob)))
      .replace('{{CLASS}}', x(classOf(r)))
      .replace('{{QEED}}', x(m?.entry?.qeed || ''))
      .replace('{{PRINCIPAL}}', '') // (v8.49) بدون اسم المدير: «مدير المدرسة» فقط
      .replace('{{DOCPR}}', String(pages.length + 1))
      .split('{{B}}{{C}}')
      .join(B + C);
    // بلا شعار: تُحذف صورة الشعار من الصفحة. مع شعار (مدمج أو مرفوع): تبقى
    if (!useLogo) p = p.replace(/<w:r><w:drawing>[\s\S]*?<\/w:drawing><\/w:r>/, '');
    pages.push(p);
  });
  const cfb = XLSX.CFB.utils.cfb_new();
  for (const part of QEED_PARTS) {
    let d = part.data;
    if (part.name === 'word/document.xml') d = d.replace('{{PAGES}}', pages.join(PAGE_BREAK));
    if (part.name === 'word/_rels/document.xml.rels') {
      if (!useLogo) d = d.replace(QEED_LOGO_REL, '');
      else if (useLogo.rel !== QEED_LOGO_REL) d = d.replace(QEED_LOGO_REL, useLogo.rel);
    }
    XLSX.CFB.utils.cfb_add(cfb, part.name, utf8(d));
  }
  if (useLogo) XLSX.CFB.utils.cfb_add(cfb, useLogo.name, fromB64(useLogo.b64));
  const zip = XLSX.CFB.write(cfb, { fileType: 'zip', type: 'array', compression: true }) as ArrayLike<number>;
  return base64(zip instanceof Uint8Array ? zip : Uint8Array.from(zip));
}
