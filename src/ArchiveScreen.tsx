/* (v8.59) أرشفة استمارات EMIS: الطلاب (شعبة / صف / المدرسة) والمعلمون والموظفون، PDF أو Word، صفحة لكل شخص */
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { FORM_THEMES, type FormStyle } from './emisForms';
import { colors, radius, ROW, themed } from './theme';
import { Icon, IconButton, type IconName, T } from './ui';

export type ArchKind = 'students' | 'staff';
export type ArchScope = 'room' | 'stage' | 'school' | 'all' | 'teachers' | 'admins';
export type ArchPerson = { id: number; name: string; stage?: string; room?: string; teacher?: boolean };
export type ArchiveState = {
  visible: boolean;
  kind: ArchKind;
  scope: ArchScope;
  stage: string;
  room: string;
  style: FormStyle;
  /** (v8.63) للطلاب: استمارات EMIS أو البطاقة المدرسية */
  doc?: 'forms' | 'cards';
  listLoading?: boolean;
  listError?: string;
  students: ArchPerson[];
  staff: ArchPerson[];
  running?: boolean;
  busy?: '' | 'pdf' | 'word';
  done?: number;
  total?: number;
  error?: string;
};

/** الأشخاص المختارون حسب النطاق */
export function archSelection(s: ArchiveState): ArchPerson[] {
  if (s.kind === 'staff') return s.staff.filter(p => (s.scope === 'teachers' ? p.teacher : s.scope === 'admins' ? !p.teacher : true));
  if (s.scope === 'school') return s.students;
  if (s.scope === 'stage') return s.students.filter(p => p.stage === s.stage);
  return s.students.filter(p => p.stage === s.stage && p.room === s.room);
}
export const PHOTO_LIMIT = 60;

export function ArchiveScreen(props: {
  state: ArchiveState;
  school?: string;
  onBack: () => void;
  onChange: (p: Partial<ArchiveState>) => void;
  onReload: () => void;
  onMake: (fmt: 'pdf' | 'word') => void;
  onStop: () => void;
}) {
  const s = props.state;
  const st = s.kind === 'students';
  const cards = st && s.doc === 'cards';
  const stages = [...new Set(s.students.map(p => p.stage || ''))];
  const rooms = [...new Set(s.students.filter(p => p.stage === s.stage).map(p => p.room || ''))];
  const sel = archSelection(s);
  const theme = FORM_THEMES.find(t => t.key === s.style.theme) || FORM_THEMES[0];
  const count = (f: (p: ArchPerson) => boolean, list: ArchPerson[]) => list.filter(f).length;
  const scopes: { k: ArchScope; title: string; desc: string; n: number }[] = st
    ? [
        { k: 'room', title: 'شعبة واحدة', desc: 'طلاب الشعبة المختارة فقط', n: count(p => p.stage === s.stage && p.room === s.room, s.students) },
        { k: 'stage', title: 'صف دراسي كامل', desc: 'كل شعب الصف المختار', n: count(p => p.stage === s.stage, s.students) },
        { k: 'school', title: 'المدرسة بالكامل', desc: 'كل الطلاب، مرتبين حسب الصف ثم الشعبة', n: s.students.length },
      ]
    : [
        { k: 'all', title: 'الكل', desc: 'المعلمون والإداريون', n: s.staff.length },
        { k: 'teachers', title: 'المعلمون', desc: 'الكادر التدريسي فقط', n: count(p => !!p.teacher, s.staff) },
        { k: 'admins', title: 'الإداريون والموظفون', desc: 'غير التدريسيين', n: count(p => !p.teacher, s.staff) },
      ];
  const list = st ? s.students : s.staff;
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={styles.top}>
        <IconButton icon="arrow-right" onPress={props.onBack} accessibilityLabel="رجوع" color={colors.text} bg={colors.card} />
        <View style={{ flex: 1 }}>
          <T bold style={{ fontSize: 18, color: colors.text }}>
            {cards ? 'البطاقات المدرسية' : 'أرشفة الاستمارات'}
          </T>
          <T style={{ fontSize: 12, color: colors.muted }} numberOfLines={1}>
            {props.school || 'من EMIS'}
          </T>
        </View>
        <IconButton icon="refresh" onPress={props.onReload} accessibilityLabel="تحديث القائمة" color={colors.text} bg={colors.card} />
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 14, paddingBottom: 30, gap: 12 }}>
        <View style={styles.seg}>
          {(['students', 'staff'] as ArchKind[]).map(k => (
            <Pressable key={k} onPress={() => props.onChange({ kind: k, scope: k === 'staff' ? 'all' : 'room' })} style={[styles.segBtn, s.kind === k && { backgroundColor: colors.navy }]}>
              <Icon name={k === 'students' ? 'account-school-outline' : 'badge-account-horizontal-outline'} size={18} color={s.kind === k ? '#fff' : colors.muted} />
              <T bold style={{ color: s.kind === k ? '#fff' : colors.muted, fontSize: 13.5 }}>
                {k === 'students' ? 'الطلاب' : 'المعلمون والموظفون'}
              </T>
            </Pressable>
          ))}
        </View>

        {st ? (
          <View style={{ flexDirection: ROW, gap: 8 }}>
            {(
              [
                ['forms', 'استمارات EMIS', 'file-document-outline'],
                ['cards', 'البطاقة المدرسية', 'card-account-details-outline'],
              ] as const
            ).map(([k, t, ic]) => {
              const on = (s.doc || 'forms') === k;
              return (
                <Pressable key={k} onPress={() => props.onChange({ doc: k })} style={[styles.docBtn, on && { borderColor: colors.gold, backgroundColor: colors.goldSoft }]}>
                  <Icon name={ic} size={22} color={on ? colors.gold : colors.muted} />
                  <T bold style={{ fontSize: 13, color: on ? colors.gold : colors.muted }}>
                    {t}
                  </T>
                </Pressable>
              );
            })}
          </View>
        ) : null}

        <Box icon="file-tree-outline" title="النطاق">
          {s.listLoading && !list.length ? (
            <View style={{ flexDirection: ROW, gap: 8, alignItems: 'center', padding: 6 }}>
              <ActivityIndicator color={colors.navy} />
              <T style={{ color: colors.muted, fontSize: 12.5 }}>قراءة القائمة من EMIS…</T>
            </View>
          ) : s.listError && !list.length ? (
            <T style={{ color: colors.red, fontSize: 12.5 }}>{s.listError}</T>
          ) : null}
          {scopes.map(o => (
            <Pressable key={o.k} onPress={() => props.onChange({ scope: o.k })} style={[styles.opt, s.scope === o.k && styles.optOn]}>
              <View style={[styles.radio, s.scope === o.k && { borderColor: colors.navy }]}>{s.scope === o.k ? <View style={styles.radioIn} /> : null}</View>
              <View style={{ flex: 1 }}>
                <T bold style={{ fontSize: 14, color: colors.text }}>
                  {o.title}
                </T>
                <T style={{ fontSize: 11.5, color: colors.muted }}>{o.desc}</T>
              </View>
              <T bold style={{ fontSize: 13, color: s.scope === o.k ? colors.navy : colors.muted }}>
                {o.n}
              </T>
            </Pressable>
          ))}
          {st && s.scope !== 'school' ? (
            <>
              <T style={styles.lbl}>الصف الدراسي</T>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, flexDirection: ROW }}>
                {stages.map(g => (
                  <Chip key={g} label={g || 'بدون صف'} on={s.stage === g} onPress={() => props.onChange({ stage: g, room: s.students.find(p => p.stage === g)?.room || '' })} />
                ))}
              </ScrollView>
              {s.scope === 'room' ? (
                <>
                  <T style={styles.lbl}>الشعبة</T>
                  <View style={{ flexDirection: ROW, gap: 6, flexWrap: 'wrap' }}>
                    {rooms.map(r => (
                      <Chip key={r} label={r || 'بدون شعبة'} on={s.room === r} onPress={() => props.onChange({ room: r })} />
                    ))}
                  </View>
                </>
              ) : null}
            </>
          ) : null}
        </Box>

        <Box icon="palette-outline" title="ألوان الاستمارة">
          <T style={styles.lbl}>لون التصميم</T>
          <View style={{ flexDirection: ROW, gap: 8, flexWrap: 'wrap' }}>
            {FORM_THEMES.map(t => (
              <Pressable key={t.key} onPress={() => props.onChange({ style: { ...s.style, theme: t.key } })} style={[styles.sw, s.style.theme === t.key && { borderColor: t.main }]}>
                <View style={[styles.dot, { backgroundColor: t.main }]} />
                <T style={{ fontSize: 12.5, color: colors.text }}>{t.name}</T>
              </Pressable>
            ))}
          </View>
          <T style={{ fontSize: 11.5, color: colors.muted }}>الكتابة في الاستمارة باللون الأسود دائماً.</T>
          {/* معاينة صغيرة */}
          <View style={[styles.prev, { borderColor: theme.main }]}>
            <View style={[styles.prevBar, { backgroundColor: theme.soft, borderRightColor: theme.main }]}>
              <T bold style={{ color: theme.main, fontSize: 12 }}>
                أولاً: معلومات الاسم والنسب
              </T>
            </View>
            <View style={{ flexDirection: ROW, gap: 12, padding: 8 }}>
              {['الاسم', 'اسم الأب', 'اللقب'].map((l, i) => (
                <View key={l} style={{ flex: 1, borderBottomWidth: 1, borderStyle: 'dotted', borderColor: '#aaa' }}>
                  <T style={{ fontSize: 9.5, color: '#777' }}>{l}</T>
                  <T bold style={{ fontSize: 12, color: '#111' }}>
                    {['علي', 'حسن', 'العبيدي'][i]}
                  </T>
                </View>
              ))}
            </View>
          </View>
        </Box>

        <Box icon="clipboard-check-outline" title="ملخص الأرشفة">
          <Line k="المدرسة" v={props.school || '—'} />
          <Line k={cards ? 'عدد البطاقات' : 'عدد الاستمارات'} v={cards ? `${sel.length} (${Math.ceil(sel.length / 10)} صفحة)` : String(sel.length)} />
          <Line k="الصور" v={sel.length <= PHOTO_LIMIT ? 'تُضمّن صورة كل شخص من EMIS' : `بدون صور (أكثر من ${PHOTO_LIMIT} استمارة)`} />
          <T style={{ fontSize: 11.5, color: colors.muted }}>{cards ? '10 بطاقات في كل صفحة A4، جاهزة للقص والتغليف.' : 'ملف واحد متعدد الصفحات، استمارة مستقلة لكل شخص، بحجم A4.'}</T>
        </Box>

        {s.running ? (
          <View style={styles.prog}>
            <View style={{ flexDirection: ROW, alignItems: 'center', gap: 8 }}>
              <ActivityIndicator color={colors.navy} />
              <T style={{ flex: 1, color: colors.text, fontSize: 13 }}>
                {s.total ? `قراءة الملفات من EMIS: ${s.done || 0} / ${s.total}` : 'جارٍ التحضير…'}
              </T>
              <Pressable onPress={props.onStop}>
                <T bold style={{ color: colors.red }}>إيقاف</T>
              </Pressable>
            </View>
            <View style={styles.track}>
              <View style={[styles.fillBar, { width: `${s.total ? Math.round(((s.done || 0) * 100) / s.total) : 3}%` }]} />
            </View>
          </View>
        ) : null}
        {s.error ? <T style={{ color: colors.red, fontSize: 13 }}>{s.error}</T> : null}
        <View style={{ flexDirection: ROW, gap: 8 }}>
          <MakeBtn icon="file-pdf-box" label="PDF" busy={s.busy === 'pdf'} disabled={!sel.length || !!s.running || !!s.busy} bg={colors.navy} onPress={() => props.onMake('pdf')} />
          {cards ? null : <MakeBtn icon="file-word-outline" label="Word" busy={s.busy === 'word'} disabled={!sel.length || !!s.running || !!s.busy} bg={colors.blue} onPress={() => props.onMake('word')} />}
        </View>
      </ScrollView>
    </View>
  );
}

function Box(props: { icon: IconName; title: string; children: React.ReactNode }) {
  return (
    <View style={styles.box}>
      <View style={{ flexDirection: ROW, alignItems: 'center', gap: 8 }}>
        <Icon name={props.icon} size={20} color={colors.navy} />
        <T bold style={{ fontSize: 14.5, color: colors.text }}>
          {props.title}
        </T>
      </View>
      {props.children}
    </View>
  );
}
function Line(props: { k: string; v: string }) {
  return (
    <View style={{ flexDirection: ROW, justifyContent: 'space-between', gap: 10 }}>
      <T style={{ color: colors.muted, fontSize: 13 }}>{props.k}</T>
      <T bold style={{ color: colors.text, fontSize: 13, flexShrink: 1 }}>
        {props.v}
      </T>
    </View>
  );
}
function Chip(props: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={props.onPress} style={[styles.chip, props.on && { backgroundColor: colors.navy, borderColor: colors.navy }]}>
      <T bold={props.on} style={{ fontSize: 12.5, color: props.on ? '#fff' : colors.text }}>
        {props.label}
      </T>
    </Pressable>
  );
}
function MakeBtn(props: { icon: IconName; label: string; busy: boolean; disabled: boolean; bg: string; onPress: () => void }) {
  return (
    <Pressable disabled={props.disabled} onPress={props.onPress} style={[styles.make, { backgroundColor: props.disabled && !props.busy ? colors.track : props.bg }]}>
      {props.busy ? <ActivityIndicator color="#fff" size="small" /> : <Icon name={props.icon} size={20} color="#fff" />}
      <T bold style={{ color: '#fff', fontSize: 14 }}>
        {props.label}
      </T>
    </Pressable>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    docBtn: { flex: 1, alignItems: 'center', gap: 4, paddingVertical: 12, borderRadius: 16, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.card },
    top: { flexDirection: ROW, alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 10 },
    seg: { flexDirection: ROW, backgroundColor: colors.card, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border, padding: 4, gap: 4 },
    segBtn: { flex: 1, flexDirection: ROW, alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 9, borderRadius: 8 },
    box: { backgroundColor: colors.card, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border, padding: 14, gap: 10 },
    opt: { flexDirection: ROW, alignItems: 'center', gap: 12, padding: 11, borderRadius: 10, borderWidth: 1, borderColor: colors.border },
    optOn: { borderColor: colors.navy, backgroundColor: colors.bg },
    radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: colors.track, alignItems: 'center', justifyContent: 'center' },
    radioIn: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.navy },
    lbl: { fontSize: 12, color: colors.muted, marginTop: 2 },
    chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 8, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
    sw: { flexDirection: ROW, alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 8, borderWidth: 2, borderColor: colors.border },
    dot: { width: 14, height: 14, borderRadius: 7 },
    prev: { borderWidth: 1, borderRadius: 6, overflow: 'hidden', backgroundColor: '#fff' },
    prevBar: { paddingHorizontal: 8, paddingVertical: 5, borderRightWidth: 4 },
    prog: { backgroundColor: colors.card, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border, padding: 12, gap: 8 },
    track: { height: 6, borderRadius: 3, backgroundColor: colors.border, overflow: 'hidden' },
    fillBar: { height: 6, backgroundColor: colors.navy },
    make: { flex: 1, flexDirection: ROW, alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14, borderRadius: 10 },
  }),
);
