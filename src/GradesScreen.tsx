/* (v8.84) إدخال الدرجات الجماعي — أسهل وأمتع من EMIS:
   تختار الصف والشعبة والمادة والامتحان (حسب EMIS)، ثم تُدخل الدرجات بلوحة مفاتيح كبيرة
   مع انتقال تلقائي للطالب التالي وتلوين فوري. وضعان: «كل الطلاب» أو «طالب واحد».
   غ = غائب · م = مؤجّل (كما في EMIS). الإرسال يحفظ المتغيّر فقط في EMIS مع تأكيد مسبق. */
import { type ReactNode, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { colors, ROW, themed } from './theme';
import { Icon, T } from './ui';

export type GStage = { id: number; name: string };
export type GSubject = { id: number; name: string };
export type GRoom = { id: number; name: string };
export type GExam = { id: number; name: string; max: number; calc: boolean };
export type GRow = { id: number; name: string; grade: string };
export type GradesState = {
  visible: boolean;
  mode: 'all' | 'one';
  stages: GStage[];
  stageId?: number;
  subjects: GSubject[];
  subjId?: number;
  rooms: GRoom[];
  roomId?: number;
  exams: GExam[];
  examId?: number;
  loadingStages?: boolean;
  loadingSubjects?: boolean;
  loadingMeta?: boolean;
  loadingStudents?: boolean;
  saving?: boolean;
  error?: string;
  rows: GRow[];
  orig: Record<number, string>;
  savedAt?: number;
  focus?: number;
};

export const ABSENT = 'غ';
export const DEFERRED = 'م';
const norm = (t: string) => t.replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/[یى]/g, 'ي').replace(/\s+/g, ' ').trim();
export const gradeChanges = (s: GradesState) => s.rows.filter(r => (s.orig[r.id] ?? '') !== (r.grade ?? ''));

const isLetter = (v: string) => v === ABSENT || v === DEFERRED;
const examById = (s: GradesState) => s.exams.find(e => e.id === s.examId);

export function GradesScreen(props: {
  state: GradesState;
  school?: string;
  onBack: () => void;
  onChange: (p: Partial<GradesState>) => void;
  onReloadStages: () => void;
  onPickStage: (id: number) => void;
  onPickSubject: (id: number) => void;
  onPickRoom: (id: number) => void;
  onPickExam: (id: number) => void;
  onSetGrade: (id: number, grade: string) => void;
  onFocus: (id?: number) => void;
  onSave: () => void;
}) {
  const s = props.state;
  const [q, setQ] = useState('');
  const exam = examById(s);
  const max = exam?.max ?? 100;
  const pass = Math.ceil(max / 2);
  const stage = s.stages.find(x => x.id === s.stageId);
  const subj = s.subjects.find(x => x.id === s.subjId);
  const room = s.rooms.find(x => x.id === s.roomId);
  const ready = !!(s.stageId && s.subjId && s.roomId && s.examId);

  const nq = norm(q);
  const rows = nq ? s.rows.filter(r => norm(r.name).includes(nq)) : s.rows;

  const stats = useMemo(() => {
    let done = 0, ok = 0, bad = 0, gh = 0, mj = 0;
    for (const r of s.rows) {
      const v = (r.grade ?? '').trim();
      if (!v) continue;
      done++;
      if (v === ABSENT) gh++;
      else if (v === DEFERRED) mj++;
      else { const n = Number(v); if (isFinite(n)) (n >= pass ? ok++ : bad++); }
    }
    return { done, ok, bad, gh, mj, total: s.rows.length, left: s.rows.length - done };
  }, [s.rows, pass]);

  const changes = gradeChanges(s);

  /* لون الخانة حسب القيمة */
  const cellStyle = (v: string): { bg: string; fg: string } => {
    if (!v) return { bg: colors.bg, fg: colors.muted };
    if (v === ABSENT) return { bg: colors.redSoft, fg: colors.red };
    if (v === DEFERRED) return { bg: colors.goldSoft, fg: colors.gold };
    const n = Number(v);
    if (!isFinite(n)) return { bg: colors.bg, fg: colors.muted };
    return n >= pass ? { bg: colors.greenSoft, fg: colors.green } : { bg: colors.redSoft, fg: colors.red };
  };

  const focusRow = s.focus ? s.rows.find(r => r.id === s.focus) : undefined;

  /* منطق لوحة المفاتيح */
  const key = (k: string) => {
    if (!focusRow) return;
    const cur = (focusRow.grade ?? '').trim();
    let next = cur;
    if (k === 'back') next = isLetter(cur) ? '' : cur.slice(0, -1);
    else if (k === ABSENT || k === DEFERRED) next = cur === k ? '' : k;
    else {
      // رقم
      const base = isLetter(cur) ? '' : cur;
      const cand = base + k;
      const n = Number(cand);
      if (cand.length > 4) return;
      if (isFinite(n) && n <= max) next = cand;
      else if (base === '' && Number(k) <= max) next = k;
      else return;
    }
    props.onSetGrade(focusRow.id, next);
  };
  const goNext = () => {
    const idx = s.rows.findIndex(r => r.id === s.focus);
    const nextRow = s.rows.slice(idx + 1).find(() => true);
    if (nextRow) props.onFocus(nextRow.id);
    else props.onFocus(undefined);
  };

  const chip = (label: string, on: boolean, onPress: () => void, dim?: boolean, locked?: boolean) => (
    <Pressable
      key={label + (on ? '1' : '0')}
      onPress={locked ? undefined : onPress}
      style={[st.chip, on && st.chipOn, dim && { opacity: 0.4 }]}
    >
      {locked ? <Icon name="lock" size={12} color={colors.muted} /> : null}
      <T bold style={{ fontSize: 13, color: on ? '#fff' : colors.text }}>{label}</T>
    </Pressable>
  );

  const scroller = (children: ReactNode) => (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, flexDirection: ROW, paddingHorizontal: 10 }} style={{ marginHorizontal: -16 }}>
      {children}
    </ScrollView>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      {/* الرأس */}
      <View style={st.appbar}>
        <Pressable onPress={props.onBack} style={st.back} accessibilityLabel="رجوع" hitSlop={6}>
          <Icon name="arrow-right" size={22} color={colors.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <T bold style={{ fontSize: 17, color: colors.text }}>إدخال الدرجات</T>
          <T style={{ fontSize: 12, color: colors.muted }} numberOfLines={1}>
            {ready ? `${stage?.name.split(' ')[0] || ''} / ${room?.name || ''} · ${subj?.name || ''}` : props.school || 'اختر الصف والمادة'}
          </T>
        </View>
        {/* مفتاح الوضع */}
        <View style={st.seg}>
          {(['all', 'one'] as const).map(m => (
            <Pressable key={m} onPress={() => props.onChange({ mode: m, focus: undefined })} style={[st.segBtn, s.mode === m && st.segOn]}>
              <T bold style={{ fontSize: 11.5, color: s.mode === m ? '#fff' : colors.muted }}>{m === 'all' ? 'كل الطلاب' : 'طالب واحد'}</T>
            </Pressable>
          ))}
        </View>
      </View>

      {/* المحدِّدات المتتالية */}
      <View style={{ gap: 6, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.border }}>
        {s.loadingStages && !s.stages.length ? (
          <ActivityIndicator color={colors.navy} style={{ padding: 8 }} />
        ) : !s.stages.length ? (
          <Pressable onPress={props.onReloadStages} style={[st.card, { marginHorizontal: 16 }]}>
            <T style={{ color: colors.red, fontSize: 13 }}>{s.error || 'تعذّرت قراءة الصفوف — اضغط لإعادة المحاولة'}</T>
          </Pressable>
        ) : (
          scroller(s.stages.map(x => chip(x.name, s.stageId === x.id, () => props.onPickStage(x.id))))
        )}

        {s.stageId ? (
          s.loadingSubjects ? <ActivityIndicator color={colors.navy} style={{ padding: 4 }} /> : scroller(s.subjects.map(x => chip(x.name, s.subjId === x.id, () => props.onPickSubject(x.id))))
        ) : null}

        {s.subjId && !s.loadingMeta ? scroller(s.rooms.map(x => chip(x.name, s.roomId === x.id, () => props.onPickRoom(x.id)))) : null}
        {s.subjId && s.loadingMeta ? <ActivityIndicator color={colors.navy} style={{ padding: 4 }} /> : null}

        {s.subjId && !s.loadingMeta && s.exams.length ? scroller(s.exams.map(x => chip(x.name, s.examId === x.id, () => props.onPickExam(x.id), x.calc, x.calc))) : null}
      </View>

      {/* سطر المعلومات */}
      {ready ? (
        <View style={st.meta}>
          <T bold style={{ fontSize: 13, color: colors.text }}>{exam?.name}</T>
          <View style={{ flex: 1 }} />
          <T style={{ fontSize: 11.5, color: colors.muted }}>العظمى {max} · النجاح {pass}</T>
          <T bold style={{ fontSize: 11.5, color: colors.red }}>غ غائب</T>
          <T bold style={{ fontSize: 11.5, color: colors.gold }}>م مؤجّل</T>
        </View>
      ) : null}

      {/* شريط البحث في وضع «طالب واحد»، أو عند الحاجة */}
      {ready && (s.mode === 'one' || s.rows.length > 12) ? (
        <View style={st.search}>
          <Icon name="magnify" size={18} color={colors.muted} />
          <TextInput value={q} onChangeText={setQ} placeholder={s.mode === 'one' ? 'ابحث عن الطالب…' : 'ابحث…'} placeholderTextColor={colors.muted} style={st.input} />
          {q ? <Pressable onPress={() => setQ('')} hitSlop={8}><Icon name="close" size={16} color={colors.muted} /></Pressable> : null}
        </View>
      ) : null}

      {/* القائمة */}
      {!ready ? (
        <View style={st.empty}>
          <Icon name="playlist-edit" size={46} color={colors.border} />
          <T style={{ color: colors.muted, textAlign: 'center', fontSize: 13.5, marginTop: 10 }}>
            اختر الصف ثم المادة ثم الشعبة ثم الامتحان لعرض الطلاب
          </T>
        </View>
      ) : s.loadingStudents ? (
        <View style={st.empty}><ActivityIndicator color={colors.navy} size="large" /></View>
      ) : !s.rows.length ? (
        <View style={st.empty}><T style={{ color: colors.muted }}>لا يوجد طلاب لهذا الاختيار</T></View>
      ) : (
        <FlatList
          data={rows}
          keyExtractor={r => String(r.id)}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: 12, paddingBottom: focusRow ? 320 : 100 }}
          renderItem={({ item, index }) => {
            const cs = cellStyle((item.grade ?? '').trim());
            const changed = (s.orig[item.id] ?? '') !== (item.grade ?? '');
            const on = s.focus === item.id;
            return (
              <Pressable onPress={() => props.onFocus(item.id)} style={[st.row, on && st.rowOn, changed && st.rowChg]}>
                <T style={{ fontSize: 12.5, color: colors.muted, minWidth: 22 }}>{index + 1}</T>
                <T bold style={{ flex: 1, fontSize: 14, color: colors.text }} numberOfLines={1}>{item.name}</T>
                <View style={[st.cell, { backgroundColor: cs.bg, borderColor: on ? colors.navy : cs.fg === colors.muted ? colors.border : cs.bg }]}>
                  <T bold style={{ fontSize: 16, color: cs.fg }}>{(item.grade ?? '').trim() || '—'}</T>
                </View>
              </Pressable>
            );
          }}
        />
      )}

      {/* عدّادات + زر الإرسال */}
      {ready && s.rows.length ? (
        <View style={st.footer}>
          {!focusRow ? (
            <View style={st.counts}>
              <T style={{ fontSize: 12, color: colors.muted }}>
                أُدخلت <T bold style={{ color: colors.text }}>{stats.done}</T> من {stats.total}
              </T>
              <View style={{ flex: 1 }} />
              {stats.ok ? <T bold style={{ fontSize: 12, color: colors.green }}>ناجح {stats.ok}</T> : null}
              {stats.bad ? <T bold style={{ fontSize: 12, color: colors.red }}>راسب {stats.bad}</T> : null}
              {stats.gh ? <T bold style={{ fontSize: 12, color: colors.red }}>غ {stats.gh}</T> : null}
              {stats.mj ? <T bold style={{ fontSize: 12, color: colors.gold }}>م {stats.mj}</T> : null}
            </View>
          ) : null}

          {focusRow ? (
            <KeyPad
              name={focusRow.name}
              value={(focusRow.grade ?? '').trim()}
              fg={cellStyle((focusRow.grade ?? '').trim()).fg}
              onKey={key}
              onNext={s.mode === 'all' ? goNext : undefined}
              onDone={() => props.onFocus(undefined)}
            />
          ) : (
            <Pressable
              disabled={s.saving || !changes.length}
              onPress={props.onSave}
              style={[st.send, (!changes.length || s.saving) && { opacity: 0.45 }]}
            >
              {s.saving ? <ActivityIndicator color="#fff" /> : <Icon name="cloud-upload" size={18} color="#fff" />}
              <T bold style={{ color: '#fff', fontSize: 15 }}>
                {s.saving ? 'جارٍ الإرسال إلى EMIS…' : changes.length ? `إرسال ${changes.length} درجة إلى EMIS` : 'لا تغييرات للإرسال'}
              </T>
            </Pressable>
          )}
        </View>
      ) : null}
    </View>
  );
}

/* لوحة مفاتيح كبيرة وممتعة */
function KeyPad(props: { name: string; value: string; fg: string; onKey: (k: string) => void; onNext?: () => void; onDone: () => void }) {
  const Btn = ({ k, label, flex, tone }: { k: string; label?: string; flex?: number; tone?: 'red' | 'gold' | 'navy' }) => (
    <Pressable
      onPress={() => props.onKey(k)}
      style={({ pressed }) => [
        st.kbtn,
        { flex: flex || 1 },
        tone === 'red' && { backgroundColor: colors.redSoft, borderColor: colors.red },
        tone === 'gold' && { backgroundColor: colors.goldSoft, borderColor: colors.gold },
        pressed && { opacity: 0.6, transform: [{ scale: 0.97 }] },
      ]}
    >
      <T bold style={{ fontSize: 20, color: tone === 'red' ? colors.red : tone === 'gold' ? colors.gold : colors.text }}>{label ?? k}</T>
    </Pressable>
  );
  return (
    <View style={{ gap: 7 }}>
      <View style={st.khead}>
        <T bold style={{ flex: 1, fontSize: 14, color: colors.text }} numberOfLines={1}>{props.name}</T>
        <View style={[st.kval, { borderColor: props.value ? props.fg : colors.border }]}>
          <T bold style={{ fontSize: 18, color: props.value ? props.fg : colors.muted }}>{props.value || '—'}</T>
        </View>
      </View>
      <View style={st.krow}><Btn k="7" /><Btn k="8" /><Btn k="9" /></View>
      <View style={st.krow}><Btn k="4" /><Btn k="5" /><Btn k="6" /></View>
      <View style={st.krow}><Btn k="1" /><Btn k="2" /><Btn k="3" /></View>
      <View style={st.krow}>
        <Btn k="غ" label="غ غائب" tone="red" />
        <Btn k="0" />
        <Btn k="back" label="⌫" />
      </View>
      <View style={st.krow}>
        <Btn k="م" label="م مؤجّل" tone="gold" flex={1} />
        {props.onNext ? (
          <Pressable onPress={props.onNext} style={({ pressed }) => [st.knext, pressed && { opacity: 0.8 }]}>
            <T bold style={{ color: '#fff', fontSize: 15 }}>التالي ›</T>
          </Pressable>
        ) : (
          <Pressable onPress={props.onDone} style={({ pressed }) => [st.knext, pressed && { opacity: 0.8 }]}>
            <T bold style={{ color: '#fff', fontSize: 15 }}>تم</T>
          </Pressable>
        )}
      </View>
      <Pressable onPress={props.onDone} style={{ alignSelf: 'center', paddingVertical: 4 }} hitSlop={8}>
        <T style={{ color: colors.muted, fontSize: 12.5 }}>إغلاق لوحة المفاتيح</T>
      </Pressable>
    </View>
  );
}

const st = themed(() => StyleSheet.create({
  appbar: { flexDirection: ROW, alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingTop: 10, paddingBottom: 8 },
  back: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.card },
  seg: { flexDirection: ROW, backgroundColor: colors.bg, borderRadius: 10, padding: 2, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  segBtn: { paddingHorizontal: 9, paddingVertical: 6, borderRadius: 8 },
  segOn: { backgroundColor: colors.navy },
  chip: { flexDirection: ROW, alignItems: 'center', gap: 4, paddingHorizontal: 13, paddingVertical: 8, borderRadius: 11, backgroundColor: colors.card, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  chipOn: { backgroundColor: colors.navy, borderColor: colors.navy },
  card: { padding: 13, borderRadius: 12, backgroundColor: colors.card, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  meta: { flexDirection: ROW, alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 8 },
  search: { flexDirection: ROW, alignItems: 'center', gap: 8, marginHorizontal: 12, marginBottom: 2, paddingHorizontal: 12, height: 42, borderRadius: 12, backgroundColor: colors.card, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  input: { flex: 1, fontSize: 14, color: colors.text, textAlign: 'right', paddingVertical: 0 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 30 },
  row: { flexDirection: ROW, alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 11, marginBottom: 7, borderRadius: 13, backgroundColor: colors.card, borderWidth: 1, borderColor: 'transparent' },
  rowOn: { borderColor: colors.navy },
  rowChg: { borderColor: colors.green },
  cell: { minWidth: 56, height: 40, paddingHorizontal: 8, borderRadius: 11, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 12, gap: 10, backgroundColor: colors.card, borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  counts: { flexDirection: ROW, alignItems: 'center', gap: 10 },
  send: { flexDirection: ROW, alignItems: 'center', justifyContent: 'center', gap: 9, height: 52, borderRadius: 15, backgroundColor: colors.navy },
  khead: { flexDirection: ROW, alignItems: 'center', gap: 10 },
  kval: { minWidth: 64, height: 44, paddingHorizontal: 10, borderRadius: 12, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  krow: { flexDirection: ROW, gap: 7 },
  kbtn: { height: 50, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  knext: { flex: 1, height: 50, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.navy },
}));
