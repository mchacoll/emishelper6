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
def put(row, ci, ph):
    cells = re.findall(r'<w:tc>.*?</w:tc>', row, re.S)
    c = cells[ci]
    i = c.rindex('</w:p>')
    return row.replace(c, c[:i] + RUN(ph) + c[i:], 1)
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
    nc = c
    if ci not in (1, 6):  # كل الأعمدة في الوسط ما عدا الاسم واسم الأم
        nc = nc.replace('<w:pPr><w:rPr>', '<w:pPr><w:jc w:val="center" /><w:rPr>', 1)
    i = nc.rindex('</w:p>')
    nc = nc[:i] + '{{C%d}}' % ci + nc[i:]
    tpl = tpl.replace(c, nc, 1)
first_empty = t2.index(rows2[1]); last_end = t2.index(rows2[-1]) + len(rows2[-1])
t2n = t2[:first_empty] + '{{ROWS}}' + t2[last_end:]

doc2 = doc[:a] + t1n + doc[b:a2] + t2n + doc[b2:]
parts['word/document.xml'] = doc2
order = [n for n in z.namelist() if not n.endswith('/')]
with open(OUT, 'w', encoding='utf8') as f:
    f.write('// مولَّد من assets/templates/primary6-exam-list.docx بواسطة scripts/build-form6-template.py — لا تعدّله يدوياً\n')
    f.write('export const FORM6_PARTS: { name: string; data: string }[] = ' + json.dumps([{'name': n, 'data': parts[n]} for n in order], ensure_ascii=False) + ';\n')
    f.write('export const FORM6_ROW = ' + json.dumps(tpl, ensure_ascii=False) + ';\n')
print('ok', OUT, len(doc2), 'row tpl', len(tpl))
