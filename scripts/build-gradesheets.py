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

with open('src/gradesheets.generated.ts', 'w', encoding='utf8') as f:
    f.write('// مولَّد بواسطة scripts/build-gradesheets.py من assets/templates — لا تعدّله يدوياً\n')
    f.write('export type SheetTpl = { parts: { name: string; data: string }[]; row: string; capacity: number };\n')
    f.write('export const SHEET_56: SheetTpl = ' + json.dumps(f56, ensure_ascii=False) + ';\n')
    f.write('export const SHEET_14: SheetTpl = ' + json.dumps(f14, ensure_ascii=False) + ';\n')
    f.write('export const SHEET_WJ: SheetTpl = ' + json.dumps(fwj, ensure_ascii=False) + ';\n')
print('ok', 'f56 capacity', f56['capacity'], 'f14 capacity', f14['capacity'], 'wj capacity', fwj['capacity'])
