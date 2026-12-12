/* (v8.56) حقول ملف الموظف والطالب كما هي في EMIS: الأسماء العربية من ترجمة موقع EMIS نفسه،
   والتبويبات بنفس ترتيبه. كل حقل يُقرأ من سجل EMIS (getemployee / getstudent) */

export type Fmt = 'date' | 'year' | 'bool' | { opt: string };
export type FieldSpec = { label: string; get: string[]; fmt?: Fmt; important?: boolean };
export type TabSpec = { title: string; groups: { title: string; fields: FieldSpec[] }[] };

const f = (label: string, get: string | string[], fmt?: Fmt, important = false): FieldSpec => ({ label, get: Array.isArray(get) ? get : [get], fmt, important });

// المعلومات الرئيسية والشخصية (مشتركة بين الموظف والطالب في EMIS)
const personal = (who: 'staff' | 'student'): TabSpec => ({
  title: 'المعلومات الرئيسية والشخصية',
  groups: [
    {
      title: 'الاسم',
      fields: [
        f('الإسم', 'name', undefined, true),
        f('إسم الأب', 'fatherName', undefined, true),
        f('اسم الجد', 'grandFatherName', undefined, true),
        f('اسم جد الأب', 'fathersGrandFatherName', undefined, true),
        f('اللقب', 'surName'),
        f('إسم الأم', 'motherName', undefined, true),
        f('اسم والد الأم', 'mothersFatherName', undefined, true),
        f('اسم جد الأم', 'mothersGrandFatherName'),
      ],
    },
    {
      title: 'الهوية',
      fields: [
        f('نوع الهوية', 'identification.idType', { opt: 'IdentificationType' }, true),
        f('رقم الهوية', 'identification.idNumber', undefined, true),
        f('بلد الإصدار', 'identification.issuingCountry'),
        f('جهة الإصدار', 'identification.issuer'),
        f('تاريخ الإصدار', 'identification.issuingDate', 'date'),
        f('رقم السجل', 'identification.recordNumber'),
        f('رقم الصحیفة', 'identification.pageNumber'),
        f('الرقم العائلي', 'familyNumber'),
      ],
    },
    {
      title: 'المعلومات الشخصية',
      fields: [
        f('تاريخ التولّد', 'dateOfBirth', 'date', true),
        f('محل الولادة', 'countryOfBirth'),
        f('الجنس', 'gender', { opt: 'Gender' }, true),
        f('الجنسية', 'nationality', { opt: 'بلد الولادة' }, true),
        f('مسقط الرأس', 'homeTown'),
        f('اللغة الأم', 'motherTongue'),
        ...(who === 'staff' ? [f('الحالة الاجتماعية', 'maritalStatus')] : []),
        f('فئة الدم', 'bloodGroup'),
        f('الديانة', 'religion', { opt: 'الديانة' }, true),
        f('رقم الهاتف', ['homePhoneNumber', 'address.mobilePhoneNumber'], undefined, true),
        f('ملاحظات', 'notes'),
      ],
    },
  ],
});

const address = (phoneLabel: string): { title: string; fields: FieldSpec[] } => ({
  title: 'العنوان',
  fields: [
    f('المدينة/القرية', 'address.town', undefined, true),
    f('الحي', 'address.area', undefined, true),
    f('المحلة', 'address.quarter'),
    f('زقاق', 'address.street'),
    f('أقرب نقطة دالة', 'address.closestLocation', undefined, true),
    f(phoneLabel, 'address.mobilePhoneNumber'),
    f('البريد الإلكتروني', 'address.email'),
  ],
});

export const STAFF_TABS: TabSpec[] = [
  personal('staff'),
  {
    title: 'بيانات الموظف والعنوان',
    groups: [
      {
        title: 'البيانات الوظيفية',
        fields: [
          f('نوع التوظيف', 'employmentType', undefined, true),
          f('نوع الموظف', 'employeeCategory'),
          f('المسمى الوظيفي', 'jobDesignation', undefined, true),
          f('الدرجة الوظيفية', 'employmentGrade'),
          f('النصاب الأسبوعي', 'weeklyTeachingQuota'),
          f('التصنيف', 'classification', undefined, true),
          f('العنوان الوظيفي', 'currentEmploymentPosition'),
          f('المنصب الحالي', 'currentPosition'),
          f('تاريخ اول تعيين للموظف', 'initiateDate', 'date', true),
        ],
      },
      {
        title: 'التحصيل الدراسي',
        fields: [
          f('اخر التحصيل الدراسي المحتسب', 'educationLevel', undefined, true),
          f('إسم الكلية / المعهد', 'universityName'),
          f('تصنيف الكلية / المعهد', 'universityCategory'),
          f('سنة التخرج', 'graduationYear', 'year'),
          f('الإختصاص', 'specialization', undefined, true),
        ],
      },
      {
        title: 'الحالات الطارئة',
        fields: [
          f('معلومات ذوي الاحتياجات الخاصة إن وجدت', 'specialNeedsInformation'),
          f('اسم جهة الاتصال في الحالات الطارئة', 'emergencyContactName'),
          f('صلة جهة الاتصال', 'emergencyContactRelationship'),
          f('رقم هاتف جهة الاتصال في الحالات الطارئة', 'emergencyContactPhoneNumber'),
        ],
      },
      address('رقم هاتف المعلم'),
    ],
  },
];

export const STUDENT_TABS: TabSpec[] = [
  personal('student'),
  {
    title: 'معلومات الطالب والعنوان',
    groups: [
      {
        title: 'المعلومات الدراسية',
        fields: [
          f('إسم المدرسة', ['studentInformation.schoolName', 'schoolName']),
          f('الصف الدراسي', ['studentInformation.stageName', 'stageName', 'studentStage'], undefined, true),
          f('الشعبة', ['studentInformation.classRoomName', 'classRoomName', 'classRoom'], undefined, true),
          f('لغة الدراسة', ['studentInformation.studyLanguage', 'studyLanguage'], undefined, true),
          f('المستوى المعيشي', ['studentInformation.economicLevel', 'economicLevel'], { opt: 'حالة الاقتصادية' }, true),
          f('مشمول بمنحة الرعاية الاجتماعية؟', ['studentInformation.isCoveredBySocialWelfare', 'isCoveredBySocialWelfare'], 'bool', true),
          f('الإحتياجات الخاصة، إن وجدت', ['studentInformation.specialNeeds', 'specialNeeds']),
        ],
      },
      address('رقم الهاتف'),
    ],
  },
];

const pick = (o: unknown, path: string): unknown => path.split('.').reduce<unknown>((a, k) => (a && typeof a === 'object' ? (a as Record<string, unknown>)[k] : undefined), o);

/** قيمة الحقل كنص للعرض، أو '' إن كان فارغاً في EMIS */
export function fieldText(rec: unknown, fs: FieldSpec, opts: Record<string, [string, string][]>): string {
  let v: unknown;
  for (const p of fs.get) {
    // بعض السجلات تضع المعلومات الشخصية داخل userDetails
    v = pick(rec, p);
    if (v == null || v === '') v = pick(rec, 'userDetails.' + p);
    if (v != null && v !== '') break;
  }
  if (v == null) return '';
  if (typeof v === 'object') v = (v as { name?: string; displayName?: string }).displayName || (v as { name?: string }).name || '';
  let s = String(v).trim();
  if (!s || s === 'null' || s === '-') return '';
  if (fs.fmt === 'bool') return v === true || s === 'true' ? 'نعم' : 'لا';
  if (fs.fmt === 'date' || fs.fmt === 'year') {
    const m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (m) return fs.fmt === 'year' ? m[1] : `${m[1]} / ${m[2].padStart(2, '0')} / ${m[3].padStart(2, '0')}`;
    return s;
  }
  if (fs.fmt && typeof fs.fmt === 'object') {
    const hit = (opts[fs.fmt.opt] || []).find(([k]) => k === s);
    if (hit) s = hit[1];
  }
  return s;
}

/** عدد الحقول المهمة الفارغة */
export function missingCount(rec: unknown, tabs: TabSpec[], opts: Record<string, [string, string][]>): number {
  let n = 0;
  for (const t of tabs) for (const g of t.groups) for (const fs of g.fields) if (fs.important && !fieldText(rec, fs, opts)) n++;
  return n;
}
