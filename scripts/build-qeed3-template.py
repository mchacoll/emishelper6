"""يبني src/qeed3.generated.ts من قالب Word «سجل درجات الثالث المتوسط» (صفحة لكل طالب):
  {{SCHOOL}} {{SSZ}} {{PAGE}} {{NAME}} {{NSZ}} {{CLASS}} {{QEED}} {{YEAR}} {{PRINCIPAL}} {{LOGO}}
الرأس يصير ثلاثة أعمدة: المدرسة | الشعار (وسط) | بيانات الطالب. الصفحة تُكرَّر لكل طالب"""
import json, re, zipfile

SRC = 'assets/templates/grades-third-middle.docx'
z = zipfile.ZipFile(SRC)
names = [n for n in z.namelist() if not n.endswith('/')]
parts = {n: z.read(n).decode('utf8') for n in names}
doc = parts['word/document.xml']
b0 = doc.index('<w:body>') + len('<w:body>')
b1 = doc.index('<w:sectPr>')
page = doc[b0:b1]

def rep(a, b, n=1):
    global page
    assert page.count(a) == n, (a, page.count(a))
    page = page.replace(a, b)

# ---- الرأس: جدول من عمودين ← ثلاثة (المدرسة | الشعار | الطالب)
t0 = page.index('<w:tbl>')
t1 = page.index('</w:tbl>') + len('</w:tbl>')
tbl = page[t0:t1]
cells = re.findall(r'<w:tc>.*?</w:tc>', tbl, re.S)
assert len(cells) == 2
c_school, c_student = cells
def width(c, w): return c.replace('w:w="4000"', f'w:w="{w}"').replace('w:w="5600"', f'w:w="{w}"')
c_school = width(c_school, 4050)
c_student = width(c_student, 4050)
c_logo = re.sub(r'<w:p>.*</w:p>', '<w:p><w:pPr><w:bidi/><w:spacing w:after="0" w:before="0"/><w:jc w:val="center"/></w:pPr>{{LOGO}}</w:p>', width(c_school, 1500), flags=re.S)
ntbl = tbl.replace('<w:gridCol w:w="4000"/><w:gridCol w:w="5600"/>', '<w:gridCol w:w="4050"/><w:gridCol w:w="1500"/><w:gridCol w:w="4050"/>')
ntbl = ntbl.replace(cells[0], c_school + c_logo, 1).replace(cells[1], c_student, 1)
page = page[:t0] + ntbl + page[t1:]

# ---- سطر المواليد (السنة من EMIS) بعد سطر الاسم: نسخة من سطر القيد
cs = re.findall(r'<w:p>.*?</w:p>', c_student, re.S)
qp = [q for q in cs if 'رقم القيد' in q][0]
dp = qp.replace('رقم القيد : ', 'المواليد : ').replace('....................', '{{DOB}}').replace('<w:spacing w:after="0" w:before="0"/>', '<w:spacing w:after="60" w:before="0"/>')
np_ = [q for q in cs if 'اسم الطالب' in q][0]
page = page.replace(np_, np_ + dp, 1)

# ---- المتغيرات
rep('للعام الدراسي ٢٠٢٥-٢٠٢٦', 'للعام الدراسي {{YEAR}}')
rep('متوسطة ئازادي للبنين', '{{SCHOOL}}')
rep('(       )', '( {{PAGE}} )')
rep('.....................................', '{{NAME}}')
rep('الثالث متوسط  /  ........', '{{CLASS}}')
rep('....................', '{{QEED}}')
rep('حسين يحيى محمد', '{{PRINCIPAL}}')

def run_of(ph):
    i = page.index(ph)
    r0 = page.rindex('<w:r>', 0, i)
    r1 = page.index('</w:r>', i) + 6
    return r0, r1
# حجم خط المدرسة والاسم يتغير حسب الطول
for ph, key in (('{{SCHOOL}}', 'SSZ'), ('{{NAME}}', 'NSZ')):
    r0, r1 = run_of(ph)
    run = re.sub(r'<w:sz w:val="\d+"/><w:szCs w:val="\d+"/>', '<w:sz w:val="{{%s}}"/><w:szCs w:val="{{%s}}"/>' % (key, key), page[r0:r1])
    page = page[:r0] + run + page[r1:]
# عريض/لون للقيم المكتوبة (الاسم، الصف، القيد، رقم الصفحة)
for ph in ['{{NAME}}', '{{DOB}}', '{{CLASS}}', '{{QEED}}', '( {{PAGE}} )']:
    r0, r1 = run_of(ph)
    run = page[r0:r1]
    run2 = run.replace('<w:b w:val="false"/>', '{{B}}{{C}}') if '<w:b w:val="false"/>' in run else run.replace('<w:b/><w:bCs/>', '{{B}}{{C}}')
    assert run2 != run, ph
    page = page[:r0] + run2 + page[r1:]
page = re.sub(r' w:rsid\w*="[^"]*"', '', page)

# ---- أحجام الخط مثل سجل الأول والثاني (Simplified Arabic، العناوين 17، السنة 13، البيانات 11.5، الدروس 11)
SIZES = {'(( سجل درجات المدارس المتوسطة والثانوية ))': 34, 'للعام الدراسي {{YEAR}}': 26, 'إدارة': 24, '{{SCHOOL}}': 24,
         'رقم الصفحة :  ': 23, '( {{PAGE}} )': 23, 'اسم الطالب : ': 23, '{{NAME}}': 23, 'المواليد : ': 23, '{{DOB}}': 23,
         'الصف والشعبة : ': 23, '{{CLASS}}': 23, 'رقم القيد : ': 23, '{{QEED}}': 23,
         'المواد': 24, 'الفصل': 22, 'الاول': 22, 'نصف': 22, 'السنة': 22, 'الثاني': 22, 'السعي': 22, 'السنوي': 22, 'الملاحظات': 24,
         'النتيجة': 24, 'مدير المدرسة': 26, '{{PRINCIPAL}}': 26}
for t in ['التربية الاسلامية', 'اللغة العربية', 'اللغة الانكليزية', 'الاجتماعيات', 'الرياضيات', 'الفيزياء', 'الكيمياء', 'الاحياء', 'التربية الرياضية', 'التربية الفنية']:
    SIZES[t] = 22
def resize(m):
    run = m.group(0)
    t = ''.join(re.findall(r'<w:t[^>]*>([^<]*)</w:t>', run))
    if t in SIZES:
        v = '{{%s}}' % ('SSZ' if t == '{{SCHOOL}}' else 'NSZ' if t == '{{NAME}}' else '') if t in ('{{SCHOOL}}', '{{NAME}}') else str(SIZES[t])
        run = re.sub(r'<w:sz w:val="[^"]*"/><w:szCs w:val="[^"]*"/>', '<w:sz w:val="%s"/><w:szCs w:val="%s"/>' % (v, v), run)
    return run
page = re.sub(r'<w:r>.*?</w:r>', resize, page, flags=re.S)

rels = parts['word/_rels/document.xml.rels']
parts['word/document.xml'] = doc[:b0] + '{{PAGES}}' + doc[b1:]
parts['word/_rels/document.xml.rels'] = rels.replace('</Relationships>', '{{LOGOREL}}</Relationships>')
parts['word/document.xml'] = parts['word/document.xml'].replace('<w:document ', '<w:document ', 1)

out = 'src/qeed3.generated.ts'
with open(out, 'w', encoding='utf8') as f:
    f.write('// مولَّد من ' + SRC + ' بواسطة scripts/build-qeed3-template.py — لا تعدّله يدوياً\n')
    f.write('export const QEED3_PARTS: { name: string; data: string }[] = ' + json.dumps([{'name': n, 'data': parts[n]} for n in names], ensure_ascii=False) + ';\n')
    f.write('export const QEED3_PAGE = ' + json.dumps(page, ensure_ascii=False) + ';\n')
print('ok', out, 'page', len(page))
