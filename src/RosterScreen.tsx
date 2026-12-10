import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { agoText, buildGroups, FIELDS, type FieldKey, gradesOf, type RosterOptions, type RosterRow, type Scope } from './roster';
import { colors, radius, ROW, themed } from './theme';
import { Button, Card, Icon, IconButton, type IconName, SyncButton, T } from './ui';

export type RosterState = { visible: boolean; running: boolean; done?: number; total?: number; rows?: RosterRow[]; failed?: number; error?: string; school?: string; cachedAt?: number; syncing?: boolean };

export function RosterScreen(props: {
  state: RosterState;
  busy: '' | 'excel' | 'pdf' | 'word' | 'form6';
  onClose: () => void;
  onReload: () => void;
  onStop: () => void;
  onExport: (kind: 'excel' | 'pdf' | 'word', o: RosterOptions) => void;
  onForm6: () => void;
}) {
  const s = props.state;
  const rows = s.rows || [];
  const grades = useMemo(() => gradesOf(rows), [rows]);
  const [scope, setScope] = useState<Scope>('room');
  const [gk, setGk] = useState('');
  const [rk, setRk] = useState('');
  const [fields, setFields] = useState<FieldKey[]>(['idNumber', 'phone', 'dob', 'address']);
  const [fourPart, setFourPart] = useState(true);
  const [landscape, setLandscape] = useState(false);

  useEffect(() => {
    if (grades.length && !grades.some(g => g.gk === gk)) {
      setGk(grades[0].gk);
      setRk(grades[0].rooms[0]?.rk || '');
    }
  }, [grades, gk]);
  const rooms = grades.find(g => g.gk === gk)?.rooms || [];
  const opts: RosterOptions = { scope, gk, rk, fields, fourPart, landscape };
  const groups = useMemo(() => (rows.length ? buildGroups(rows, opts) : []), [rows, scope, gk, rk]); // eslint-disable-line react-hooks/exhaustive-deps
  const count = groups.reduce((a, g) => a + g.rows.length, 0);
  const toggle = (k: FieldKey) => setFields(f => (f.includes(k) ? f.filter(x => x !== k) : FIELDS.map(x => x.key).filter(x => x === k || f.includes(x))));

  return (
    <Modal visible={s.visible} animationType="slide" onRequestClose={props.onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.header }} edges={['top', 'bottom']}>
        <View style={styles.head}>
          <IconButton icon="close" onPress={props.onClose} accessibilityLabel="إغلاق" />
          <T bold style={{ color: '#fff', fontSize: 17, flex: 1 }}>
            كشوفات الطلاب
          </T>
          {!s.running && rows.length ? <SyncButton syncing={!!s.syncing} onPress={props.onReload} /> : null}
        </View>
        <View style={{ flex: 1, backgroundColor: colors.bg }}>
          {s.running || s.error ? (
            <View style={styles.center}>
              {s.running ? <ActivityIndicator size="large" color={colors.navy} /> : <Icon name="alert-circle" size={42} color={colors.red} />}
              <T bold style={{ textAlign: 'center', fontSize: 15, color: s.error ? colors.red : colors.text }}>
                {s.error || (s.total ? `قراءة بيانات الطلاب من EMIS... ${s.done} من ${s.total}` : 'قراءة قائمة الطلاب من EMIS...')}
              </T>
              {s.running ? (
                <>
                  <View style={styles.bar}>
                    <View style={[styles.barFill, { width: `${s.total ? Math.round((100 * (s.done || 0)) / s.total) : 3}%` }]} />
                  </View>
                  <Button kind="danger" icon="stop" label="إيقاف" onPress={props.onStop} compact />
                </>
              ) : (
                <Button kind="primary" icon="refresh" label="إعادة المحاولة" onPress={props.onReload} />
              )}
              <T style={{ fontSize: 12, color: colors.muted, textAlign: 'center', lineHeight: 19 }}>
                قراءة فقط من EMIS — لا يُعدَّل شيء. يجب أن تكون «إدارة الطلاب» مفتوحة في EMIS.
              </T>
            </View>
          ) : rows.length ? (
            <ScrollView contentContainerStyle={{ padding: 14, gap: 12, paddingBottom: 30 }}>
              <View style={styles.hero}>
                <Icon name="file-table-box-multiple-outline" size={30} color={colors.gold} />
                <View style={{ flex: 1 }}>
                  <T bold style={{ color: '#fff', fontSize: 16 }}>كشوفات مدرسية جاهزة للطباعة</T>
                  <T style={{ color: 'rgba(255,255,255,0.8)', fontSize: 12 }}>
                    {rows.length} طالباً · ترتيب أبجدي · ورق A4 · من اليمين إلى اليسار
                    {s.failed ? ` · تعذّرت قراءة ${s.failed}` : ''}
                  </T>
                  {s.cachedAt ? (
                    <T style={{ color: colors.gold, fontSize: 11 }}>
                      {s.syncing ? 'جارٍ مزامنة الطلاب الجدد من EMIS…' : `بيانات EMIS محدَّثة ${agoText(s.cachedAt)} · «مزامنة» لجلب الجدد الآن`}
                    </T>
                  ) : null}
                </View>
              </View>

              {rows.some(r => r.gk === '6') ? (
                <Card style={[styles.box, { borderColor: colors.gold }]}>
                  <Title icon="file-document-edit-outline" text="استمارة الامتحانات العامة — السادس الابتدائي" />
                  <T style={{ fontSize: 12, color: colors.muted, lineHeight: 19 }}>
                    الاستمارة الرسمية نفسها (Word) مملوءة من EMIS: الاسم الرباعي، الجنس (1/2)، الديانة (3/4/5)، الجنسية، سنة التولد، اسم الأم الثنائي، وعدد البنين والبنات. ما
                    ليس في EMIS يبقى فارغاً (رمز المدرسة، المدير، مسقط الرأس، الانتساب...).
                  </T>
                  <Button kind="gold" icon="microsoft-word" label="إنشاء الاستمارة (Word)" onPress={props.onForm6} busy={props.busy === 'form6'} disabled={!!props.busy} />
                </Card>
              ) : null}

              <Card style={styles.box}>
                <Title icon="file-tree-outline" text="نطاق التصدير" />
                {(
                  [
                    ['room', 'شعبة واحدة', 'كشف واحد للشعبة المحددة'],
                    ['grade', 'صف دراسي كامل', 'كشف مستقل لكل شعبة في الصف'],
                    ['school', 'المدرسة بالكامل', 'كشف مستقل لكل شعبة في المدرسة'],
                  ] as const
                ).map(([k, t, sub]) => (
                  <Pressable key={k} onPress={() => setScope(k)} style={[styles.opt, scope === k && styles.optOn]}>
                    <Icon name={scope === k ? 'radiobox-marked' : 'radiobox-blank'} size={22} color={scope === k ? colors.navy : colors.muted} />
                    <View style={{ flex: 1 }}>
                      <T bold style={{ fontSize: 14 }}>{t}</T>
                      <T style={{ fontSize: 11, color: colors.muted }}>{sub}</T>
                    </View>
                  </Pressable>
                ))}
                {scope !== 'school' ? (
                  <>
                    <T bold style={styles.label}>الصف الدراسي</T>
                    <View style={styles.chips}>
                      {grades.map(g => (
                        <Chip
                          key={g.gk}
                          on={g.gk === gk}
                          label={g.stage}
                          onPress={() => {
                            setGk(g.gk);
                            setRk(g.rooms[0]?.rk || '');
                          }}
                        />
                      ))}
                    </View>
                  </>
                ) : null}
                {scope === 'room' ? (
                  <>
                    <T bold style={styles.label}>الشعبة</T>
                    <View style={styles.chips}>
                      {rooms.map(r => (
                        <Chip key={r.rk} on={r.rk === rk} label={r.room} onPress={() => setRk(r.rk)} />
                      ))}
                    </View>
                  </>
                ) : null}
                <T style={{ fontSize: 12, color: colors.muted }}>
                  سيُنشأ {groups.length} كشف · {count} طالب
                </T>
              </Card>

              <Card style={styles.box}>
                <Title icon="format-list-checks" text="البيانات المطلوب تضمينها" />
                <T style={{ fontSize: 12, color: colors.muted }}>اسم الطالب إلزامي (للترتيب الأبجدي). اختر الحقول الإضافية.</T>
                {FIELDS.map(f => {
                  const on = fields.includes(f.key);
                  return (
                    <Pressable key={f.key} onPress={() => toggle(f.key)} style={styles.check}>
                      <Icon name={on ? 'checkbox-marked' : 'checkbox-blank-outline'} size={24} color={on ? colors.navy : colors.muted} />
                      <T style={{ flex: 1, fontSize: 14 }}>{f.label}</T>
                      <Icon name={f.icon as IconName} size={20} color={colors.green} />
                    </Pressable>
                  );
                })}
                <View style={[styles.check, { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 10 }]}>
                  <View style={{ flex: 1 }}>
                    <T bold style={{ fontSize: 14 }}>الاسم الرباعي واللقب</T>
                    <T style={{ fontSize: 11, color: colors.muted }}>عند الإيقاف: الاسم الثلاثي واللقب</T>
                  </View>
                  <Switch value={fourPart} onValueChange={setFourPart} trackColor={{ true: colors.navySoft, false: colors.track }} thumbColor={fourPart ? colors.gold : '#fff'} />
                </View>
              </Card>

              <Card style={styles.box}>
                <Title icon="printer-outline" text="إعدادات ورقة A4 (PDF و Word)" />
                <View style={[styles.chips, { flexWrap: 'nowrap' }]}>
                  <Chip on={!landscape} label="عمودي" onPress={() => setLandscape(false)} wide />
                  <Chip on={landscape} label="أفقي" onPress={() => setLandscape(true)} wide />
                </View>
                <T style={{ fontSize: 11, color: colors.muted, lineHeight: 18 }}>
                  الأفقي أنسب عند اختيار حقول كثيرة (العنوان واسم الأم). في PDF تبدأ كل شعبة بصفحة جديدة ويتكرر رأس الجدول في كل صفحة؛ وفي Excel ورقة لكل شعبة.
                </T>
              </Card>

              <Button
                kind="primary"
                icon="microsoft-excel"
                label="إنشاء ومشاركة ملف Excel"
                onPress={() => props.onExport('excel', opts)}
                busy={props.busy === 'excel'}
                disabled={!count || !!props.busy}
              />
              <Button
                kind="soft"
                icon="microsoft-word"
                label="إنشاء ومشاركة ملف Word"
                onPress={() => props.onExport('word', opts)}
                busy={props.busy === 'word'}
                disabled={!count || !!props.busy}
              />
              <Button
                kind="gold"
                icon="file-pdf-box"
                label="إنشاء ومشاركة ملف PDF"
                onPress={() => props.onExport('pdf', opts)}
                busy={props.busy === 'pdf'}
                disabled={!count || !!props.busy}
              />
            </ScrollView>
          ) : null}
        </View>
      </SafeAreaView>
    </Modal>
  );
}

function Title({ icon, text }: { icon: IconName; text: string }) {
  return (
    <View style={{ flexDirection: ROW, alignItems: 'center', gap: 8 }}>
      <Icon name={icon} size={20} color={colors.gold} />
      <T bold style={{ fontSize: 15 }}>{text}</T>
    </View>
  );
}

function Chip({ on, label, onPress, wide }: { on: boolean; label: string; onPress: () => void; wide?: boolean }) {
  return (
    <Pressable onPress={onPress} style={[styles.chip, wide && { flex: 1, alignItems: 'center' }, on && { backgroundColor: colors.navy, borderColor: colors.navy }]}>
      <T bold style={{ fontSize: 13, color: on ? '#fff' : colors.text }}>{label}</T>
    </Pressable>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    head: { flexDirection: ROW, alignItems: 'center', gap: 8, paddingHorizontal: 10, paddingVertical: 10 },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 26, gap: 14 },
    bar: { alignSelf: 'stretch', height: 10, borderRadius: 5, backgroundColor: colors.border, overflow: 'hidden' },
    barFill: { height: 10, borderRadius: 5, backgroundColor: colors.gold },
    hero: {
      flexDirection: ROW,
      alignItems: 'center',
      gap: 12,
      padding: 16,
      borderRadius: radius.lg,
      backgroundColor: colors.header,
      borderBottomWidth: 3,
      borderBottomColor: colors.headerLine,
    },
    box: { padding: 14, gap: 10 },
    label: { fontSize: 13, marginTop: 4 },
    opt: { flexDirection: ROW, alignItems: 'center', gap: 10, padding: 12, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.bg },
    optOn: { borderColor: colors.navy, backgroundColor: colors.blueSoft },
    chips: { flexDirection: ROW, flexWrap: 'wrap', gap: 6 },
    chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.bg },
    check: { flexDirection: ROW, alignItems: 'center', gap: 10, paddingVertical: 6 },
  }),
);
