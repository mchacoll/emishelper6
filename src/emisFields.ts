/* (v8.58) حقول ملف الموظف والطالب كما هي في EMIS، مرتبة بأقسام استمارة EMIS (أولاً … رابعاً) في صفحة واحدة.
   لكل حقل نوع تعديله كما في EMIS: اختيار من قائمة EMIS، أو كتابة، أو تاريخ… */

export type Edit = 'text' | 'num' | 'phone' | 'date' | 'year' | 'bool' | 'ro' | 'classification' | { list: string } | { opts: string[] };
export type FieldSpec = { label: string; get: string[]; ed: Edit; important?: boolean; idTypes?: number[]; labels?: Record<number, string> };
export type Section = { title: string; fields: FieldSpec[] };
export type Opts = Record<string, [string, string][]>;

const f = (label: string, get: string | string[], ed: Edit = 'text', important = false): FieldSpec => ({ label, get: Array.isArray(get) ? get : [get], ed, important });

// قوائم ثابتة في صفحة الموظف في EMIS نفسها
export const EMPLOYMENT_TYPES = ['ملاك دائم', 'عقد', 'محاضر مجاني', 'محاضر بآجر', 'مكلف او منسبي من خارج الوزاراة'];
export const EMPLOYEE_CATEGORIES = ['تدريسي', 'مرشد تربوي', 'إداري', 'فني', 'خدمي'];
export const GRADES = ['الدرجة العاشرة', 'الدرجة التاسعة', 'الدرجة الثامنة', 'الدرجة السابعة', 'الدرجة السادسة', 'الدرجة الخامسة', 'الدرجة الرابعة', 'الدرجة الثالثة', 'الدرجة الثانية', 'الدرجة الأولى'];
export const STATUSES = ['مستمر', 'متقاعد', 'مفصول', 'متوفى', 'استقالة', 'منقول الى وزارة أخرى', 'العزل', 'تفرغ جزئي', 'مكلف او منسب من وزارة التربية الى جهات أخرى', 'في إجازة دراسية', 'في إجازة مرضية ', 'في إجازة اعتيادية اعتيادية ', 'في إجازة أمومة', 'في إجازة الحج', 'في إجازة الزواج', 'في إجازة سنة بدون راتب ', 'في إجازة معين متفرغ ', 'في إجازة مصاحبة ', 'في إجازة لقب علمي ', 'في إجازة خمسة سنوات ', 'في إجازة 51 يوم بعد الوضع', 'في إجازة 21 يوم قبل الوضع', 'في إجازة العدة '];
export const POSITIONS = ['مدير مدرسة', 'معاون', 'معلم', 'مدرس', 'إداري', 'مشرف', 'مرشد', 'معاون مصحح', 'غير ذلك'];
const CLASS_PERM = ['موظف', 'معلم'];
const CLASS_CONTRACT = ['موظف بعقد', 'محاضر بعقد'];

/* (v8.75) حقول وثيقة التعريف حسب نوعها — كما في استمارة EMIS نفسها:
   3 هوية الأحوال المدنية: الرقم + السجل + الصحيفة (+ جهة الإصدار)
   12 البطاقة الوطنية الموحدة: الرقم (12 رقماً)
   22 شهادة ولادة: الرقم + تاريخ الإصدار + السجل + الصحيفة
   16 أخرى: اسم الوثيقة + رقمها */
export const ID_TYPE_PATH = 'identification.idType';
export const ID_SUB_PATHS = ['identification.idNumber', 'identification.nameOfDocument', 'identification.recordNumber', 'identification.pageNumber', 'identification.issuer', 'identification.issuingDate'];
export const ID_REQUIRED: Record<number, string[]> = {
  3: ['identification.idNumber', 'identification.recordNumber', 'identification.pageNumber'],
  12: ['identification.idNumber'],
  22: ['identification.idNumber', 'identification.issuingDate', 'identification.recordNumber', 'identification.pageNumber'],
  16: ['identification.nameOfDocument', 'identification.idNumber'],
};
/** رقم نوع الهوية من القيمة (رقم، أو نص القائمة) — 0 = غير معروف */
export function idTypeOf(v: string): number {
  const n = Number(String(v || '').trim());
  if (n && ID_REQUIRED[n]) return n;
  const t = String(v || '');
  if (/ولاد/.test(t)) return 22;
  if (/موحد/.test(t)) return 12;
  if (/احوال|أحوال/.test(t)) return 3;
  if (/اخر|أخر/.test(t)) return 16;
  return 0;
}
const ID_FIELDS: FieldSpec[] = [
  f('نوع الهوية', ID_TYPE_PATH, { list: 'IdentificationType' }, true),
  f('بلد الإصدار', 'identification.issuingCountry', { list: 'بلد الإصدار' }),
  { ...f('اسم الوثيقة', 'identification.nameOfDocument'), idTypes: [16] },
  {
    ...f('رقم الهوية', 'identification.idNumber', 'text', true),
    labels: { 3: 'رقم هوية الأحوال المدنية', 12: 'رقم البطاقة الوطنية الموحدة', 22: 'رقم شهادة الولادة', 16: 'رقم الوثيقة' },
  },
  { ...f('تاريخ الإصدار', 'identification.issuingDate', 'date'), idTypes: [22] },
  { ...f('السجل', 'identification.recordNumber'), idTypes: [3, 22] },
  { ...f('الصحيفة', 'identification.pageNumber'), idTypes: [3, 22] },
  { ...f('جهة الإصدار', 'identification.issuer'), idTypes: [3] },
];

const names: Section = {
  title: 'أولاً: معلومات الاسم والنسب',
  fields: [
    f('الاسم', 'name', 'text', true),
    f('اسم الأب', 'fatherName', 'text', true),
    f('اسم والد الأب', 'grandFatherName', 'text', true),
    f('اسم جد الأب', 'fathersGrandFatherName', 'text', true),
    f('اللقب', 'surName'),
    f('اسم الأم', 'motherName', 'text', true),
    f('اسم والد الأم', 'mothersFatherName', 'text', true),
    f('اسم جد الأم', 'mothersGrandFatherName'),
    f('تاريخ الولادة', 'dateOfBirth', 'date', true),
  ],
};

const EMPLOYMENT_TYPE_FIELD = f('نوع التوظيف', 'employmentType', { opts: EMPLOYMENT_TYPES }, true);

export const STAFF_SECTIONS: Section[] = [
  names,
  {
    title: 'ثانياً: وثيقة التعريف والبيانات الشخصية',
    fields: [
      ...ID_FIELDS,
      f('الرقم العائلي', 'familyNumber'),
      f('الرقم الوظيفي', 'employeeIdNumber'),
      f('الجنس', 'gender', { list: 'Gender' }, true),
      f('الجنسية', 'nationality', { list: 'بلد الولادة' }, true),
      f('دولة التولد', 'countryOfBirth', { list: 'بلد الولادة' }),
      f('مسقط الرأس', 'homeTown'),
      f('اللغة الأم', 'motherTongue', { list: 'لغة' }),
      f('الحالة الاجتماعية', 'maritalStatus', { list: 'الحالة الاجتماعية' }),
      f('فئة الدم', 'bloodGroup', { list: 'فصيلة الدم' }),
      f('الديانة', 'religion', { list: 'الديانة' }, true),
    ],
  },
  {
    title: 'ثالثاً: المعلومات الوظيفية والتحصيل الدراسي',
    fields: [
      EMPLOYMENT_TYPE_FIELD,
      f('نوع الموظف', 'employeeCategory', { opts: EMPLOYEE_CATEGORIES }, true),
      f('الحالة الوظيفية', '_status', { opts: STATUSES }),
      f('المسمى الوظيفي', 'jobDesignation', 'text', true),
      f('الدرجة الوظيفية', 'employmentGrade', { opts: GRADES }),
      f('التصنيف', 'classification', 'classification'),
      f('العنوان الوظيفي', 'currentEmploymentPosition', { list: 'نوع الوظيفة' }),
      f('المنصب الحالي', 'currentPosition', { opts: POSITIONS }),
      f('تاريخ أول تعيين', 'initiateDate', 'date', true),
      f('التحصيل الدراسي', 'educationLevel', { list: 'تحصیل الدراسي' }, true),
      f('اسم الكلية / المعهد', 'universityName'),
      f('سنة التخرج', 'graduationYear', 'year'),
      f('الاختصاص', 'specialization', { list: 'الإختصاص' }, true),
      f('النصاب الأسبوعي', 'weeklyTeachingQuota', 'num'),
      f('ذوي الاحتياجات الخاصة', 'specialNeedsInformation'),
    ],
  },
  {
    title: 'رابعاً: الطوارئ والسكن والاتصال',
    fields: [
      f('جهة الاتصال للطوارئ', 'emergencyContactName'),
      f('صلة جهة الطوارئ', 'emergencyContactRelationship'),
      f('رقم هاتف الطوارئ', 'emergencyContactPhoneNumber', 'phone'),
      f('المكان (المحافظة / القضاء / الناحية)', 'address.countryStructureId', { list: '_place' }, true),
      f('المدينة / القرية', 'address.town', 'text', true),
      f('الحي', 'address.area', 'text', true),
      f('المحلة', 'address.quarter'),
      f('الزقاق', 'address.street'),
      f('عنوان حالي', 'address.address1'),
      f('أقرب نقطة دالة', 'address.closestLocation', 'text', true),
      f('رقم الهاتف', ['address.mobilePhoneNumber', 'homePhoneNumber'], 'phone', true),
      f('البريد الإلكتروني', 'address.email'),
    ],
  },
];

export const STUDENT_SECTIONS: Section[] = [
  names,
  {
    title: 'ثانياً: وثيقة التعريف والبيانات الشخصية',
    fields: [
      ...ID_FIELDS,
      f('الرقم الإحصائي', 'censusNumber'),
      f('الجنس', 'gender', { list: 'Gender' }, true),
      f('الجنسية', 'nationality', { list: 'بلد الولادة' }, true),
      f('دولة التولد', 'countryOfBirth', { list: 'بلد الولادة' }),
      f('مسقط الرأس', 'homeTown'),
      f('اللغة الأم', 'motherTongue', { list: 'لغة' }),
      f('فئة الدم', 'bloodGroup', { list: 'فصيلة الدم' }),
      f('الديانة', 'religion', { list: 'الديانة' }, true),
      // رقم الهاتف مرة واحدة فقط (كما في استمارة الطالب)
      f('رقم الهاتف', ['homePhoneNumber', 'address.mobilePhoneNumber'], 'phone', true),
    ],
  },
  {
    title: 'ثالثاً: الحالة الاجتماعية والتعليمية والدراسية',
    fields: [
      f('لغة الدرس', ['studyLanguage', 'studentInformation.studyLanguage'], { list: 'لغة' }, true),
      f('الاحتياجات الخاصة', ['specialNeeds', 'studentInformation.specialNeeds'], 'ro'),
      f('المستوى المعيشي', ['economicLevel', 'studentInformation.economicLevel'], { list: 'حالة الاقتصادية' }, true),
      f('مشمول بمنحة الرعاية الاجتماعية', ['isCoveredBySocialWelfare', 'studentInformation.isCoveredBySocialWelfare'], 'bool'),
      f('الصف الدراسي', ['studentInformation.stageName', 'stageName', 'studentStage'], 'ro'),
      f('الشعبة', ['studentInformation.classRoomName', 'classRoomName', 'classRoom'], 'ro'),
    ],
  },
  {
    title: 'رابعاً: معلومات السكن',
    fields: [
      f('المكان (المحافظة / القضاء / الناحية)', 'address.countryStructureId', { list: '_place' }, true),
      f('المدينة / القرية', 'address.town', 'text', true),
      f('الحي', 'address.area', 'text', true),
      f('المحلة', 'address.quarter'),
      f('الزقاق', 'address.street'),
      f('عنوان 1', 'address.address1'),
      f('عنوان 2', 'address.address2'),
      f('أقرب نقطة دالة', 'address.closestLocation', 'text', true),
      f('البريد الإلكتروني', 'address.email'),
    ],
  },
];

const pick = (o: unknown, path: string): unknown => path.split('.').reduce<unknown>((a, k) => (a && typeof a === 'object' ? (a as Record<string, unknown>)[k] : undefined), o);

/** الحالة الوظيفية الحالية (أحدث حالة كما تقرؤها صفحة EMIS) — تُضاف للسجل باسم _status */
export function withStatus(rec: unknown): unknown {
  if (!rec || typeof rec !== 'object') return rec;
  const r = rec as Record<string, unknown>;
  if (r._status != null) return r;
  const list = Array.isArray(r.employmentStatuses) ? (r.employmentStatuses as { statusType?: string; initiateDate?: string }[]) : [];
  if (!list.length) return r;
  const t = (x: { initiateDate?: string }) => (x.initiateDate ? new Date(x.initiateDate).getTime() || 0 : 0);
  const st = [...list].sort((a, b) => t(b) - t(a))[0];
  return { ...r, _status: st.statusType === 'Active' ? 'مستمر' : st.statusType || 'مستمر' };
}

/** المسار الذي يُكتب فيه الحقل عند التعديل: أول مسار فيه قيمة في السجل */
export function editPath(rec: unknown, fs: FieldSpec): string {
  for (const p of fs.get) {
    const v = pick(rec, p);
    if (v != null && v !== '') return p;
  }
  for (const p of fs.get) if (pick(rec, p) !== undefined) return p;
  return fs.get[0];
}

/** القيمة الخام (كما في EMIS) كنص، مع التعديلات غير المحفوظة */
export function rawValue(rec: unknown, fs: FieldSpec, edits?: Record<string, string>): string {
  const p = editPath(rec, fs);
  if (edits && p in edits) return edits[p];
  let v: unknown;
  for (const q of fs.get) {
    v = pick(rec, q);
    if (v == null || v === '') v = pick(rec, 'userDetails.' + q);
    if (v != null && v !== '') break;
  }
  if (v == null) return '';
  if (typeof v === 'object') return String((v as { displayName?: string; name?: string }).displayName || (v as { name?: string }).name || '');
  if (typeof v === 'boolean') return v ? 'true' : 'false';
  const s = String(v).trim();
  if (s === 'null' || s === '-') return '';
  if (fs.ed === 'date' || fs.ed === 'year') {
    const m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (m) return m[1] === '0001' ? '' : fs.ed === 'year' ? m[1] : `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  }
  return s;
}

/** خيارات حقل الاختيار كما في EMIS: [القيمة، النص]. null = حقل كتابة */
export function fieldOptions(rec: unknown, fs: FieldSpec, opts: Opts, edits?: Record<string, string>): [string, string][] | null {
  const ed = fs.ed;
  let list: [string, string][];
  if (ed === 'bool') return [['true', 'نعم'], ['false', 'لا']];
  if (ed === 'classification') {
    const type = rawValue(rec, EMPLOYMENT_TYPE_FIELD, edits);
    const arr = type.startsWith('ملاك') ? CLASS_PERM : type === 'عقد' ? CLASS_CONTRACT : [];
    list = arr.map(x => [x, x]);
  } else if (typeof ed === 'object' && 'opts' in ed) list = ed.opts.map(x => [x, x.trim()]);
  else if (typeof ed === 'object' && 'list' in ed) {
    const l = opts[ed.list];
    if (!l || !l.length) return null; // القائمة لم تُقرأ من EMIS: كتابة
    list = l;
  } else return null;
  // قيمة قديمة غير موجودة في القائمة تبقى ظاهرة (كما يفعل EMIS)
  const cur = rawValue(rec, fs, edits);
  if (cur && !list.some(([k]) => k === cur)) list = [[cur, cur], ...list];
  return list;
}

/** القيمة كنص للعرض، أو '' إن كانت فارغة */
export function fieldText(rec: unknown, fs: FieldSpec, opts: Opts, edits?: Record<string, string>): string {
  const s = rawValue(rec, fs, edits);
  if (fs.ed === 'bool') return s === 'true' ? 'نعم' : 'لا';
  if (!s) return '';
  const l = typeof fs.ed === 'object' && 'list' in fs.ed ? opts[fs.ed.list] : null;
  const hit = l?.find(([k]) => k === s);
  return hit ? hit[1] : s.trim();
}

export const sectionsFor = (kind: 'staff' | 'students') => (kind === 'staff' ? STAFF_SECTIONS : STUDENT_SECTIONS);

/** الحقول المهمة الفارغة */
export function missingFields(rec: unknown, sections: Section[]): string[] {
  const out: string[] = [];
  for (const s of sections) for (const fs of s.fields) if (fs.important && !rawValue(rec, fs)) out.push(fs.label);
  return out;
}

/** فحص قيمة قبل الحفظ: نص الخطأ أو '' */
export function checkValue(fs: FieldSpec, v: string): string {
  const t = v.trim();
  if (!t) return fs.important ? 'حقل مهم — لا يُترك فارغاً' : '';
  if (fs.ed === 'date' && !/^\d{4}-\d{2}-\d{2}$/.test(t)) return 'اكتب التاريخ هكذا: 2014-06-01';
  if (fs.ed === 'year' && !/^\d{4}$/.test(t)) return 'اكتب السنة بأربعة أرقام';
  if (fs.ed === 'num' && !/^\d+$/.test(t)) return 'أرقام فقط';
  if (fs.ed === 'phone' && !/^07\d{9}$/.test(t)) return 'رقم هاتف عراقي: 07xxxxxxxxx';
  return '';
}
