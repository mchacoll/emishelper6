"""يبني src/form6.generated.ts من assets/templates/primary6-exam-list.docx
(استمارة «قائمة أسماء تلاميذ الصف السادس الابتدائي المشاركين في الامتحانات العامة»)
يضع علامات في مكان البيانات: {{SCHOOL}} {{BOYS}} {{GIRLS}} {{TOTAL}} وصفوف الطلاب {{ROWS}}"""
import json, re, sys, zipfile

SRC = 'assets/templates/primary6-exam-list.docx'
OUT = 'src/form6.generated.ts'
z = zipfile.ZipFile(SRC)
parts = {n: z.read(n).decode('utf8') for n in z.namelist() if not n.endswith('/')}
doc = parts['word/document.xml']

starts = [m.start() for m in re.finditer(r'<w:tbl>', doc)]
assert len(starts) == 2, starts
def tbl(i):
    a = starts[i]; return a, doc.index('</w:tbl>', a) + len('</w:tbl>')

RUN = lambda ph: '<w:r><w:rPr><w:b /><w:bCs /><w:sz w:val="24" /><w:szCs w:val="24" /><w:rtl /><w:lang w:bidi="ar-IQ" /></w:rPr><w:t xml:space="preserve">' + ph + '</w:t></w:r>'

# ---- الجدول الأول: اسم المدرسة + أعداد التلاميذ
a, b = tbl(0); t1 = doc[a:b]
rows = re.findall(r'<w:tr[ >].*?</w:tr>', t1, re.S)
NOWRAP = lambda c: re.sub(r'(<w:tcW [^>]*/>)', r'\1<w:noWrap />', c, count=1)
def put(row, ci, ph):
    cells = re.findall(r'<w:tc>.*?</w:tc>', row, re.S)
    c = cells[ci]
    nc = NOWRAP(c)
    i = nc.rindex('</w:p>')
    return row.replace(c, nc[:i] + ph + nc[i:], 1)
r0 = put(rows[0], 1, '{{SCHOOL}}')
r3 = put(put(put(rows[3], 1, '{{BOYS}}'), 2, '{{GIRLS}}'), 3, '{{TOTAL}}')
t1n = t1.replace(rows[0], r0, 1).replace(rows[3], r3, 1)

# ---- الجدول الثاني: صف قالب + {{ROWS}}
a2, b2 = tbl(1); t2 = doc[a2:b2]
rows2 = re.findall(r'<w:tr[ >].*?</w:tr>', t2, re.S)
assert len(rows2) == 26, len(rows2)
tpl = re.sub(r' w14:(paraId|textId)="[^"]*"', '', rows2[1])
cells = re.findall(r'<w:tc>.*?</w:tc>', tpl, re.S)
assert len(cells) == 9, len(cells)
for ci, c in enumerate(cells):
    nc = NOWRAP(c)
    # كل الأعمدة في الوسط (ومنها اسم التلميذ واسم الأم)
    nc = nc.replace('<w:pPr><w:rPr>', '<w:pPr><w:jc w:val="center" /><w:rPr>', 1)
    if '<w:vAlign' not in nc:
        nc = nc.replace('</w:tcPr>', '<w:vAlign w:val="center" /></w:tcPr>', 1)
    i = nc.rindex('</w:p>')
    nc = nc[:i] + '{{C%d}}' % ci + nc[i:]
    tpl = tpl.replace(c, nc, 1)
# عرض الأعمدة: اسم التلميذ أعرض (من الأعمدة التي تبقى فارغة ومن أعمدة الرموز الضيقة) — نفس الأعمدة والعناوين والترتيب
OLD_W = [532, 2126, 851, 992, 992, 1276, 1418, 1701, 1242]
NEW_W = [532, 3026, 751, 892, 892, 976, 1718, 1301, 1042]
assert sum(OLD_W) == sum(NEW_W)
def rewidth(row):
    cs = re.findall(r'<w:tc>.*?</w:tc>', row, re.S)
    if len(cs) != 9: return row
    for ci, c in enumerate(cs):
        row = row.replace(c, re.sub(r'(<w:tcW w:w=")\d+(")', r'\g<1>%d\2' % NEW_W[ci], c, count=1), 1)
    return row
tpl = rewidth(tpl)
for r_ in rows2[:1]:
    # رأس الجدول: نفس الحجم لكل العناوين (9pt عريض) حتى لا تنكسر الكلمات في الأعمدة الضيقة
    h = re.sub(r'<w:sz w:val="\d+" ?/>', '<w:sz w:val="18" />', rewidth(r_))
    h = re.sub(r'<w:szCs w:val="\d+" ?/>', '<w:szCs w:val="18" />', h)
    t2 = t2.replace(r_, h, 1)
rows2 = re.findall(r'<w:tr[ >].*?</w:tr>', t2, re.S)
grid = re.search(r'<w:tblGrid>.*?</w:tblGrid>', t2, re.S).group(0)
t2 = t2.replace(grid, '<w:tblGrid>' + ''.join('<w:gridCol w:w="%d" />' % w for w in NEW_W) + '</w:tblGrid>', 1)
rows2 = re.findall(r'<w:tr[ >].*?</w:tr>', t2, re.S)
first_empty = t2.index(rows2[1]); last_end = t2.index(rows2[-1]) + len(rows2[-1])
t2n = t2[:first_empty] + '{{ROWS}}' + t2[last_end:]

doc2 = doc[:a] + t1n + doc[b:a2] + t2n + doc[b2:]
# (v8.53) «للعام الدراسي 2026/ 2027» تلقائياً
m = re.search(r'<w:p[ >](?:(?!</w:p>).)*?للعام الدراسي 202</w:t>.*?</w:p>', doc2, re.S)
assert m
ps = m.group(0)
pn = ps.replace('للعام الدراسي 202</w:t>', 'للعام الدراسي {{Y1}}</w:t>', 1)
pn = re.sub(r'(<w:t(?: [^>]*)?>)6(</w:t>)', r'\1\2', pn, count=1)
pn = re.sub(r'(<w:t(?: [^>]*)?>)/ 202(</w:t>)', r'\1/ {{Y2}}\2', pn, count=1)
pn = re.sub(r'(<w:t(?: [^>]*)?>)7(</w:t>)', r'\1\2', pn, count=1)
assert pn.count('{{Y1}}') == 1 and pn.count('{{Y2}}') == 1
doc2 = doc2.replace(ps, pn, 1)
parts['word/document.xml'] = doc2
order = [n for n in z.namelist() if not n.endswith('/')]
with open(OUT, 'w', encoding='utf8') as f:
    f.write('// مولَّد من assets/templates/primary6-exam-list.docx بواسطة scripts/build-form6-template.py — لا تعدّله يدوياً\n')
    f.write('export const FORM6_PARTS: { name: string; data: string }[] = ' + json.dumps([{'name': n, 'data': parts[n]} for n in order], ensure_ascii=False) + ';\n')
    f.write('export const FORM6_ROW = ' + json.dumps(tpl, ensure_ascii=False) + ';\n')
print('ok', OUT, len(doc2), 'row tpl', len(tpl))
