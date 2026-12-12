"""يبني src/qeed.generated.ts من قالب Word «الدرجات للمدارس المتوسطة والثانوية» (صفحة لكل طالب):
  {{SCHOOL}} {{PAGE}} {{NAME}} {{DOB}} {{CLASS}} {{QEED}} {{PRINCIPAL}} {{DOCPR}}
الصفحة تُكرَّر لكل طالب، والشعار (صورة) يُحذف في النسخة العامة"""
import base64, json, re, zipfile

SRC = 'assets/templates/grades-record-middle.docx'
z = zipfile.ZipFile(SRC)
names = [n for n in z.namelist() if not n.endswith('/')]
logo = [n for n in names if n.startswith('word/media/')]
assert len(logo) == 1, logo
parts = {n: z.read(n).decode('utf8') for n in names if n not in logo}
doc = parts['word/document.xml']
b0 = doc.index('<w:body>') + len('<w:body>')
b1 = doc.index('<w:sectPr>')
page = doc[b0:b1]

def rep(a, b, n=1):
    global page
    assert page.count(a) == n, (a, page.count(a))
    page = page.replace(a, b)

def after(label, ph):
    # النقاط بعد العنوان ← قيمة (الخط عريض، والقيمة في نفس الفقرة)
    global page
    m = re.search(r'(<w:t xml:space="preserve">' + re.escape(label) + r'</w:t></w:r><w:r>.*?<w:t xml:space="preserve">)\s*\.+(</w:t>)', page, re.S)
    assert m, label
    page = page[:m.start()] + m.group(1) + ' ' + ph + m.group(2) + page[m.end():]

rep('متوسطة ئازادي للبنين', '{{SCHOOL}}')
rep('(                )', '( {{PAGE}} )')
after('اسم الطالب : ', '{{NAME}}')
after('المواليد : ', '{{DOB}}')
after('صفه وشعبته : ', '{{CLASS}}')
after('رقم القيد : ', '{{QEED}}')
rep('حسين يحيى محمد', '{{PRINCIPAL}}')
rep('السنة الدراسية ٢٠٢٦ - ٢٠٢٧', 'السنة الدراسية {{YEAR}}')  # (v8.53) تلقائياً
rep('<wp:docPr id="1" ', '<wp:docPr id="{{DOCPR}}" ')
page = re.sub(r' w:rsid\w*="[^"]*"', '', page)
# (v8.49) القيم المكتوبة (الاسم، المواليد، الصف، القيد، رقم الصفحة): عريض أو لا {{B}} ، ولون الكتابة {{C}}
for ph in ['{{NAME}}', '{{DOB}}', '{{CLASS}}', '{{QEED}}', '{{PAGE}}']:
    i = page.index(ph)
    r0 = page.rindex('<w:r>', 0, i)
    run = page[r0:i]
    assert run.count('<w:b w:val="false"/>') == 1, ph
    page = page[:r0] + run.replace('<w:b w:val="false"/>', '{{B}}{{C}}') + page[i:]
parts['word/document.xml'] = doc[:b0] + '{{PAGES}}' + doc[b1:]

rels = parts['word/_rels/document.xml.rels']
m = re.search(r'<Relationship Id="rId7"[^>]*/>', rels)
assert m and logo[0].split('/')[-1] in m.group(0)

out = 'src/qeed.generated.ts'
with open(out, 'w', encoding='utf8') as f:
    f.write('// مولَّد من ' + SRC + ' بواسطة scripts/build-qeed-template.py — لا تعدّله يدوياً\n')
    f.write('export const QEED_PARTS: { name: string; data: string }[] = ' + json.dumps([{'name': n, 'data': parts[n]} for n in names if n not in logo], ensure_ascii=False) + ';\n')
    f.write('export const QEED_PAGE = ' + json.dumps(page, ensure_ascii=False) + ';\n')
    f.write('export const QEED_LOGO_NAME = ' + json.dumps(logo[0]) + ';\n')
    f.write('export const QEED_LOGO_REL = ' + json.dumps(m.group(0)) + ';\n')
    f.write('export const QEED_LOGO_B64 = ' + json.dumps(base64.b64encode(z.read(logo[0])).decode()) + ';\n')
print('ok', out, 'page', len(page))
