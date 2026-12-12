"""يبني src/gradesheets.generated.ts من قالبَي Word:
  grades56-monthly.docx  «قوائم درجات الامتحانات الشهرية» (الخامس والسادس الابتدائي)
  grades14-record.docx   «سجل درجات الصفوف الأولية» (الأول إلى الرابع)
في كل صف طالب: خلية الاسم ← {{N}} (بالترتيب)، وبعد آخر صف {{EXTRA}} لصفوف إضافية،
وفي الرأس/التذييل: {{SCHOOL}} {{CLASS}} {{COUNT}}"""
import json, re, zipfile

def strip_ids(x): return re.sub(r' w14:(paraId|textId)="[^"]*"', '', x)

def center_p(p):
    # محاذاة الفقرة في الوسط (نحذف أي jc موجود ونضع center في مكانه الصحيح قبل rPr)
    p = re.sub(r'<w:jc w:val="[^"]*" ?/>', '', p)
    if '<w:pPr>' in p:
        if '<w:rPr>' in p.split('</w:pPr>')[0]:
            return p.replace('<w:rPr>', '<w:jc w:val="center" /><w:rPr>', 1)
        return p.replace('</w:pPr>', '<w:jc w:val="center" /></w:pPr>', 1)
    return re.sub(r'(<w:p[ >][^>]*>|<w:p>)', r'\1<w:pPr><w:jc w:val="center" /></w:pPr>', p, count=1)

def name_cell(cell):
    # يفرغ فقرة الخلية من أي نص، ويضع {{N}} قبل نهايتها، والاسم في وسط الخانة
    p = re.search(r'<w:p[ >].*?</w:p>', cell, re.S).group(0)
    np_ = re.sub(r'<w:r[ >].*?</w:r>', '', p, flags=re.S)
    np_ = center_p(np_)
    np_ = np_[:np_.rindex('</w:p>')] + '{{N}}</w:p>'
    out = cell.replace(p, np_, 1)
    if '<w:vAlign' not in out:
        out = out.replace('</w:tcPr>', '<w:vAlign w:val="center" /></w:tcPr>', 1)
    return out

def build(src, name_col, first_row, header_fix, footer_fix=None):
    z = zipfile.ZipFile(src)
    parts = {n: z.read(n).decode('utf8') for n in z.namelist() if not n.endswith('/')}
    doc = parts['word/document.xml']
    tables = re.findall(r'<w:tbl>.*?</w:tbl>', doc, re.S)
    row_tpl = None
    total = 0
    for ti, tb in enumerate(tables):
        rows = re.findall(r'<w:tr[ >].*?</w:tr>', tb, re.S)
        nt = tb
        for r in rows[first_row:]:
            cells = re.findall(r'<w:tc>.*?</w:tc>', r, re.S)
            c = cells[name_col]
            nr = r.replace(c, name_cell(c), 1)
            nt = nt.replace(r, nr, 1)
            row_tpl = strip_ids(nr)
            total += 1
        if ti == len(tables) - 1:
            last = re.findall(r'<w:tr[ >].*?</w:tr>', nt, re.S)[-1]
            i = nt.rindex(last) + len(last)
            nt = nt[:i] + '{{EXTRA}}' + nt[i:]
        doc = doc.replace(tb, nt, 1)
    parts['word/document.xml'] = doc
    for name, fn in header_fix.items():
        parts[name] = fn(parts[name])
    if footer_fix:
        for name, fn in footer_fix.items():
            parts[name] = fn(parts[name])
    order = [n for n in z.namelist() if not n.endswith('/')]
    # معرّفات المراجعة في Word (rsid) و w14:paraId اختيارية ولا تؤثر في الشكل — حذفها يصغّر حجم التطبيق
    slim = lambda x: re.sub(r' w14:(paraId|textId)="[^"]*"', '', re.sub(r' w:rsid\w*="[^"]*"', '', x))
    return {'parts': [{'name': n, 'data': slim(parts[n])} for n in order], 'row': slim(row_tpl), 'capacity': total}

def sub_text(xml, old, new, count=1):
    """يستبدل نص عنصر <w:t> كاملاً يساوي old"""
    pat = re.compile(r'(<w:t(?: [^>]*)?>)' + re.escape(old) + r'(</w:t>)')
    out, n = pat.subn(lambda m: m.group(1) + new + m.group(2), xml, count=count)
    assert n == count, (old, n)
    return out

# ---- الخامس والسادس: الرأس فيه اسم المدرسة «ميثم التمار الابتدائية» والصف «السادس أ»
def h56(x):
    x = sub_text(x, 'ميثم التمار الابتدائية                              ', '{{SCHOOL}}')
    # (v8.53) السنة الدراسية تلقائياً
    x = sub_text(x, '      للعام الدراسي  2026 ', '      للعام الدراسي  {{Y1}} ')
    x = sub_text(x, '2027   ', '{{Y2}}   ')
    x = sub_text(x, 'السادس أ', '{{CLASS}}')
    return x
f56 = build('assets/templates/grades56-monthly.docx', 1, 1, {'word/header1.xml': h56})

# ---- الصفوف الأولية: النقاط تحت «إدارة مدرسة» و«الصف والشعبة»، و«المشتركون:» في التذييل
def h14(x):
    x = sub_text(x, '......', '{{SCHOOL}}')
    # (v8.53) «للسنة الدراسية / 20.. / 20..» تلقائياً
    assert len(re.findall(r'<w:t(?: [^>]*)?>20</w:t>', x)) == 2
    x = sub_text(x, '20', '{{Y1}}')
    x = sub_text(x, '20', '{{Y2}}')
    x = sub_text(x, '.', '')
    x = sub_text(x, '..........         ', '         ')
    x = sub_text(x, '     ......................              ', '     {{CLASS}}              ')
    return x
def f14f(x):
    return x.replace('المشتركون:                    ', 'المشتركون: {{COUNT}}                ', 1)
f14 = build('assets/templates/grades14-record.docx', 2, 2, {'word/header2.xml': h14}, {'word/footer2.xml': f14f})
assert '{{COUNT}}' in [p for p in f14['parts'] if p['name'] == 'word/footer2.xml'][0]['data']

# ---- (v8.52) سجل الصفوف الأولية الخاص بمدرسة الوجدان (45 تلميذاً في صفحتين، والنص في مربعات نص)
def hwj(x):
    x = sub_text(x, 'مدرسة حُنين الابتدائية للبنات', 'مدرسة الوجدان الابتدائية', 4)
    x = sub_text(x, 'والشعبة :', 'والشعبة : {{CLASS}}', 3)
    x = sub_text(x, 'الصف والشعبة :', 'الصف والشعبة : {{CLASS}}', 1)
    x = sub_text(x, 'المشتركون:   ', 'المشتركون: {{COUNT}}  ', 1)
    # (v8.53) السنة الدراسية تلقائياً
    x = sub_text(x, ' 202 -202    ', ' {{Y1}} - {{Y2}}    ', 1)
    x = sub_text(x, ' السنة 202 - 202', ' السنة {{Y1}} - {{Y2}}', 1)
    return x
fwj = build('assets/templates/grades14-wijdan.docx', 2, 2, {'word/document.xml': hwj})
# الصفوف الإضافية (أكثر من 45): رقم التسلسل يُكتب من التطبيق
c0 = re.search(r'<w:tc>.*?</w:tc>', fwj['row'], re.S).group(0)
ts = iter(range(1000))
c0n = re.sub(r'(<w:t(?: [^>]*)?>)[^<]*(</w:t>)', lambda m: m.group(1) + ('{{RN}}' if next(ts) == 0 else '') + m.group(2), c0)
assert '{{RN}}' in c0n
fwj['row'] = fwj['row'].replace(c0, c0n, 1)
assert '{{COUNT}}' in [p for p in fwj['parts'] if p['name'] == 'word/document.xml'][0]['data']

# ---- (v8.54) سجل الصفوف الأولية العام لكل المدارس الابتدائية: صفحة واحدة (24 تلميذاً) تتكرر لكل صفحة
def build_gen(src):
    z = zipfile.ZipFile(src)
    slim = lambda x: re.sub(r' w14:(paraId|textId)="[^"]*"', '', re.sub(r' w:rsid\w*="[^"]*"', '', x))
    parts = {n: slim(z.read(n).decode('utf8')) for n in z.namelist() if not n.endswith('/')}
    doc = parts['word/document.xml']
    b0 = doc.index('<w:body>') + 8
    b1 = doc.index('<w:sectPr', b0)
    body = doc[b0:b1]
    t0, t1 = body.index('<w:tbl>'), body.index('</w:tbl>') + 8
    pre, tbl, post = body[:t0], body[t0:t1], body[t1:]
    rows = re.findall(r'<w:tr[ >].*?</w:tr>', tbl, re.S)
    assert len(rows) == 26, len(rows)

    def student_row(r):
        cells = re.findall(r'<w:tc>.*?</w:tc>', r, re.S)
        # ت: رقم عادي بدل الترقيم التلقائي «1.» (بدون نقطة أو شرطة)
        c0 = cells[0]
        n0 = re.sub(r'<w:numPr>.*?</w:numPr>', '', c0, flags=re.S)
        n0 = re.sub(r'<w:pStyle w:val="[^"]*" />', '', n0)  # نمط «فقرة قائمة» يضيف إزاحة تكسر الرقم على سطرين
        n0 = n0.replace('</w:p>', '<w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman" /><w:b /><w:bCs /><w:sz w:val="28" /><w:szCs w:val="28" /></w:rPr><w:t>{{RN}}</w:t></w:r></w:p>', 1)
        r = r.replace(c0, n0, 1)
        return r.replace(cells[2], name_cell(cells[2]), 1)
    row, last = student_row(rows[2]), student_row(rows[25])
    table = tbl[:tbl.index(rows[2])] + '{{ROWS}}' + tbl[tbl.index(rows[25]) + len(rows[25]):]
    assert '{{RN}}' in row and '{{N}}' in row and '{{N}}' in last

    # الرأس: ثلاث فقرات مرتبة بالمسافات ← جدول بلا حدود بثلاثة أعمدة (يتسع لأي اسم مدرسة)
    heads = re.findall(r'<w:p[ >].*?</w:p>', pre, re.S)
    first_p = heads[0]
    font = '<w:rFonts w:ascii="Times New Roman" w:eastAsia="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman" />'
    def run(t, color=None, b=False):
        return ('<w:r><w:rPr>' + font + ('<w:b /><w:bCs />' if b else '') + (f'<w:color w:val="{color}" />' if color else '')
                + f'<w:sz w:val="32" /><w:szCs w:val="32" /><w:rtl /></w:rPr><w:t xml:space="preserve">{t}</w:t></w:r>')
    def para(runs, jc):
        return f'<w:p><w:pPr><w:bidi /><w:spacing w:after="0" w:line="240" w:lineRule="auto" /><w:jc w:val="{jc}" /></w:pPr>{runs}</w:p>'
    def cell(w, ps):
        return f'<w:tc><w:tcPr><w:tcW w:w="{w}" w:type="dxa" /><w:tcBorders>{nob4}</w:tcBorders><w:vAlign w:val="top" /></w:tcPr>{ps}</w:tc>'
    nob4 = ''.join(f'<w:{s} w:val="nil" />' for s in ('top', 'left', 'bottom', 'right'))
    nob = ''.join(f'<w:{s} w:val="nil" />' for s in ('top', 'left', 'bottom', 'right', 'insideH', 'insideV'))
    head = ('<w:tbl><w:tblPr><w:bidiVisual /><w:tblW w:w="11250" w:type="dxa" /><w:tblInd w:w="108" w:type="dxa" />'
            f'<w:tblBorders>{nob}</w:tblBorders><w:tblLayout w:type="fixed" /><w:tblCellMar><w:left w:w="57" w:type="dxa" /><w:right w:w="57" w:type="dxa" /></w:tblCellMar></w:tblPr>'
            '<w:tblGrid><w:gridCol w:w="4250" /><w:gridCol w:w="3900" /><w:gridCol w:w="3100" /></w:tblGrid><w:tr>'
            + cell(4250, para(run('إدارة'), 'right') + para(run('مدرسة', 'FF0000'), 'right') + para('{{SCHOOLRUN}}', 'right'))
            + cell(3900, para(run('سجل درجات الصفوف الاولية', '7030A0'), 'center') + para(run('لامتحانات            السنة', '0070C0'), 'center')
                   + para(run('للعام الدراسي {{Y1}} – {{Y2}}', 'FF0000'), 'center'))
            + cell(3100, para(run('الصف: ') + run('{{GRADE}}', b=True), 'right') + para(run('الشعبة: ') + run('{{SECTION}}', b=True), 'right'))
            + '</w:tr></w:tbl>')

    # بعد الجدول: سطر الإحصاء والتواقيع فقط (بدون الفقرات الفارغة الأخيرة)
    foot_ps = re.findall(r'<w:p[ >].*?</w:p>', post, re.S)
    sig_i = next(i for i, p in enumerate(foot_ps) if 'مرشدة الصف' in p)
    foot = ''.join(foot_ps[:sig_i + 1])
    foot = sub_text(foot, '(     ) ', '( {{COUNT}} ) ', 1)
    parts['word/document.xml'] = doc[:b0] + '{{BODY}}' + doc[b1:]
    order = [n for n in z.namelist() if not n.endswith('/')]
    return {'parts': [{'name': n, 'data': parts[n]} for n in order], 'first': first_p, 'head': head, 'table': table,
            'row': row, 'last': last, 'foot': foot, 'perPage': 24}
fgen = build_gen('assets/templates/grades14-general.docx')

with open('src/gradesheets.generated.ts', 'w', encoding='utf8') as f:
    f.write('// مولَّد بواسطة scripts/build-gradesheets.py من assets/templates — لا تعدّله يدوياً\n')
    f.write('export type SheetTpl = { parts: { name: string; data: string }[]; row: string; capacity: number };\n')
    f.write('export const SHEET_56: SheetTpl = ' + json.dumps(f56, ensure_ascii=False) + ';\n')
    f.write('export const SHEET_14: SheetTpl = ' + json.dumps(f14, ensure_ascii=False) + ';\n')
    f.write('export const SHEET_WJ: SheetTpl = ' + json.dumps(fwj, ensure_ascii=False) + ';\n')
    f.write('export type PagedTpl = { parts: { name: string; data: string }[]; first: string; head: string; table: string; row: string; last: string; foot: string; perPage: number };\n')
    f.write('export const SHEET_GEN: PagedTpl = ' + json.dumps(fgen, ensure_ascii=False) + ';\n')
print('ok', 'f56 capacity', f56['capacity'], 'f14 capacity', f14['capacity'], 'wj capacity', fwj['capacity'])
