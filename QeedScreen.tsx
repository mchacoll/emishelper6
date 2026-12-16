/* (v8.47) شاشة «سجل الدرجات — المتوسطة والثانوية»: ملفات رقم القيد + اختيار الصف والشعبة + كشف الاختلاف */
import { ActivityIndicator, Image, Modal, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { QEED_COLORS, type QeedEntry, type QeedStyle, type QeedVariant } from './qeed';
import { NameModePicker } from './NameModePicker';
import { QeedPicker, type QeedPickState } from './QeedPicker';
import { gradesOf, type NameMode, type RosterRow } from './roster';
import { colors, radius, ROW, themed } from './theme';
import { Button, Card, Icon, IconButton, SectionTitle, T } from './ui';

export type QeedState = {
  visible: boolean;
  variant: QeedVariant;
  loading: boolean;
  error?: string;
  rows: RosterRow[];
  entries: QeedEntry[];
  busy: boolean;
  style: QeedStyle;
  logo?: { b64: string; png?: boolean };
  logoBusy?: boolean;
  pick?: QeedPickState; // (v8.90) شاشة اختيار الطلاب قبل الإنشاء
  report?: { title: string; text: string; counts: { name: number; room: number; noQeed: number; notInEmis: number } };
};

export function QeedScreen(props: {
  state: QeedState;
  onClose: () => void;
  onImport: () => void;
  onClear: () => void;
  onMake: (gk: string, rk: string | null) => void; // يفتح شاشة اختيار الطلاب
  previewHtml: string;
  onPickToggle: (id: number) => void;
  onPickAll: () => void;
  onPickNone: () => void;
  onPickClose: () => void;
  onPickMake: (fmt: 'word' | 'pdf') => void;
  onShareReport: () => void;
  onPickLogo: () => void;
  onFetchLogo: () => void;
  onClearLogo: () => void;
  onPreview: () => void;
  onStyle: (s: QeedStyle) => void;
  nameMode: NameMode;
  onNameMode: (m: NameMode) => void;
}) {
  const s = props.state;
  const rows = s.rows.filter(r => !r.failed);
  const grades = gradesOf(rows);
  const byRoom = new Map<string, number>();
  s.entries.forEach(e => byRoom.set(e.room || '—', (byRoom.get(e.room || '—') || 0) + 1));
  const title = s.variant === 'azadi' ? 'سجل الدرجات — متوسطة ئازادي' : 'سجل الدرجات — المتوسطة والثانوية';
  const c = s.report?.counts;
  return (
    <Modal visible={s.visible} animationType="slide" onRequestClose={props.onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.header }} edges={['top', 'bottom']}>
        <View style={styles.head}>
          <IconButton icon="close" onPress={props.onClose} accessibilityLabel="إغلاق" />
          <T bold style={{ color: '#fff', fontSize: 16, flex: 1 }} numberOfLines={1}>
            {title}
          </T>
          <Icon name="book-account-outline" size={24} color={colors.gold} />
        </View>
        <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ padding: 14, gap: 8, paddingBottom: 30 }}>
          <T style={{ fontSize: 12, color: colors.muted, lineHeight: 19 }}>
            صفحة لكل طالب: الاسم الرباعي والمواليد والصف والشعبة من EMIS، ورقم القيد من ملفات القيد. رقم الصفحة متسلسل في الصف كله من أول اسم في الشعبة أ إلى آخر شعبة.
          </T>

          <SectionTitle>ملفات رقم القيد</SectionTitle>
          <Card style={{ padding: 12, gap: 8 }}>
            {s.entries.length ? (
              <T bold style={{ fontSize: 13 }}>
                محمّل: {s.entries.length} طالباً ({[...byRoom.entries()].map(([r, n]) => `${r} ${n}`).join(' ، ')})
              </T>
            ) : (
              <T style={{ fontSize: 13, color: colors.red }}>لم تُستورد ملفات القيد بعد — اختر ملفات Word (ملف لكل شعبة، يمكن اختيارها معاً).</T>
            )}
            <T style={{ fontSize: 11, color: colors.muted }}>الملفات تبقى في هاتفك فقط ولا تُرفع إلى أي مكان. استيراد ملف شعبة جديد يستبدل نفس الشعبة فقط.</T>
            <View style={{ flexDirection: ROW, gap: 8 }}>
              <Button kind="primary" icon="file-word-outline" label="استيراد ملفات القيد" onPress={props.onImport} disabled={s.busy} style={{ flex: 1 }} compact />
              {s.entries.length ? <Button kind="soft" icon="delete-outline" label="حذف" onPress={props.onClear} disabled={s.busy} compact /> : null}
            </View>
          </Card>

          {s.variant === 'generic' ? (
            <>
              <SectionTitle>شعار المدرسة (اختياري)</SectionTitle>
              <Card style={{ padding: 12, gap: 8 }}>
                <View style={{ flexDirection: ROW, alignItems: 'center', gap: 12 }}>
                  {s.logo?.b64 ? (
                    <Image source={{ uri: `data:image/${s.logo.png ? 'png' : 'jpeg'};base64,${s.logo.b64}` }} style={styles.logo} resizeMode="contain" />
                  ) : (
                    <View style={[styles.logo, styles.logoEmpty]}>
                      <Icon name="image-plus" size={26} color={colors.muted} />
                    </View>
                  )}
                  <View style={{ flex: 1, gap: 6 }}>
                    <T style={{ fontSize: 12, color: colors.muted, lineHeight: 18 }}>
                      {s.logo?.b64 ? 'يظهر الشعار في أعلى وسط كل صفحة (نفس مكان شعار ئازادي).' : 'اجلب شعار مدرستك من EMIS مباشرة، أو ارفعه يدوياً. يظهر في أعلى وسط كل صفحة ويبقى في هاتفك فقط.'}
                    </T>
                    <View style={{ flexDirection: ROW, gap: 8 }}>
                      <Button kind="primary" icon="cloud-download" label={s.logoBusy ? 'جارٍ الجلب…' : 'جلب من EMIS'} onPress={props.onFetchLogo} disabled={s.busy || s.logoBusy} compact style={{ flex: 1 }} />
                      <Button kind="soft" icon="upload" label="رفع يدوي" onPress={props.onPickLogo} disabled={s.busy || s.logoBusy} compact />
                    </View>
                    {s.logo?.b64 ? <Button kind="soft" icon="delete-outline" label="إزالة الشعار" onPress={props.onClearLogo} disabled={s.busy || s.logoBusy} compact /> : null}
                  </View>
                </View>
              </Card>
            </>
          ) : null}

          <SectionTitle>شكل الكتابة</SectionTitle>
          <Card style={{ padding: 12, gap: 10 }}>
            <NameModePicker value={props.nameMode} onChange={props.onNameMode} />
            <T style={{ fontSize: 12, color: colors.muted }}>لون الاسم والمواليد والصف ورقم القيد ورقم الصفحة:</T>
            <View style={styles.chips}>
              {QEED_COLORS.map(c => {
                const on = s.style.color === c.hex;
                return (
                  <Pressable key={c.hex} onPress={() => props.onStyle({ ...s.style, color: c.hex })} style={[styles.colorChip, on && { borderColor: colors.navy, borderWidth: 2 }]}>
                    <View style={[styles.dot, { backgroundColor: '#' + c.hex }]}>{on ? <Icon name="check" size={14} color="#fff" /> : null}</View>
                    <T bold={on} style={{ fontSize: 12.5, color: '#' + c.hex }}>{c.label}</T>
                  </Pressable>
                );
              })}
            </View>
            <View style={{ flexDirection: ROW, alignItems: 'center', gap: 8 }}>
              <T bold style={{ flex: 1, fontSize: 13 }}>خط عريض (Bold)</T>
              <Switch value={s.style.bold} onValueChange={v => props.onStyle({ ...s.style, bold: v })} trackColor={{ true: colors.navy, false: colors.border }} />
            </View>
            <View style={styles.preview}>
              <T style={{ fontSize: 14, color: '#' + s.style.color, fontWeight: s.style.bold ? '800' : '400' }}>اسم الطالب : احمد محمد علي حسين</T>
            </View>
          </Card>

          <Button kind="soft" icon="file-eye-outline" label="معاينة صفحة (أول طالب) قبل الحفظ" onPress={props.onPreview} disabled={s.busy || s.loading || !rows.length} />

          <SectionTitle>اختر الصف والشعبة (من EMIS) ثم حدّد الطلاب</SectionTitle>
          {s.loading ? (
            <Card style={{ padding: 20, alignItems: 'center', gap: 8 }}>
              <ActivityIndicator color={colors.navy} />
              <T style={{ fontSize: 12, color: colors.muted }}>جارٍ قراءة EMIS…</T>
            </Card>
          ) : s.error ? (
            <Card style={{ padding: 14 }}>
              <T style={{ color: colors.red }}>{s.error}</T>
            </Card>
          ) : (
            grades.map(g => {
              const n = rows.filter(r => r.gk === g.gk).length;
              return (
                <Card key={g.gk} style={{ padding: 12, gap: 8 }}>
                  <T bold style={{ fontSize: 14 }}>
                    {g.stage} <T style={{ fontSize: 12, color: colors.muted }}>({n} طالباً)</T>
                  </T>
                  <View style={styles.chips}>
                    <Chip gold label="كل الشعب" disabled={s.busy} onPress={() => props.onMake(g.gk, null)} />
                    {g.rooms.map(rm => (
                      <Chip key={rm.rk} label={`الشعبة ${rm.room}`} disabled={s.busy} onPress={() => props.onMake(g.gk, rm.rk)} />
                    ))}
                  </View>
                </Card>
              );
            })
          )}

          {s.busy ? (
            <View style={{ flexDirection: ROW, alignItems: 'center', gap: 8, padding: 8 }}>
              <ActivityIndicator color={colors.navy} />
              <T style={{ fontSize: 13 }}>جارٍ إنشاء الملف…</T>
            </View>
          ) : null}

          {s.report && c ? (
            <>
              <SectionTitle>كشف الاختلاف — {s.report.title}</SectionTitle>
              <Card style={{ padding: 12, gap: 6 }}>
                <Count label="اختلاف في الاسم" n={c.name} />
                <Count label="اختلاف في الشعبة" n={c.room} />
                <Count label="في EMIS بدون رقم قيد" n={c.noQeed} />
                <Count label="في ملف القيد وغير موجود في EMIS" n={c.notInEmis} />
                <View style={styles.reportBox}>
                  <T style={{ fontSize: 12, lineHeight: 20 }}>{s.report.text}</T>
                </View>
                <Button kind="soft" icon="share-variant" label="مشاركة كشف الاختلاف" onPress={props.onShareReport} compact />
              </Card>
            </>
          ) : null}
        </ScrollView>
      </SafeAreaView>
      <QeedPicker
        pick={s.pick}
        previewHtml={props.previewHtml}
        busy={s.busy}
        onToggle={props.onPickToggle}
        onAll={props.onPickAll}
        onNone={props.onPickNone}
        onClose={props.onPickClose}
        onMake={props.onPickMake}
      />
    </Modal>
  );
}

function Chip({ label, onPress, gold, disabled }: { label: string; onPress: () => void; gold?: boolean; disabled?: boolean }) {
  return (
    <Pressable disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.chip, gold && styles.chipGold, (pressed || disabled) && { opacity: 0.6 }]}>
      <T bold style={{ fontSize: 13, color: gold ? '#0F2A3D' : colors.navy }}>{label}</T>
    </Pressable>
  );
}

function Count({ label, n }: { label: string; n: number }) {
  return (
    <View style={{ flexDirection: ROW, alignItems: 'center', gap: 8 }}>
      <Icon name={n ? 'alert-circle-outline' : 'check-circle-outline'} size={18} color={n ? colors.red : colors.green} />
      <T style={{ flex: 1, fontSize: 13 }}>{label}</T>
      <T bold style={{ fontSize: 13, color: n ? colors.red : colors.green }}>{n}</T>
    </View>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    head: { flexDirection: ROW, alignItems: 'center', gap: 8, paddingHorizontal: 10, paddingVertical: 10 },
    chips: { flexDirection: ROW, flexWrap: 'wrap', gap: 8 },
    chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.bg },
    chipGold: { backgroundColor: colors.gold, borderColor: colors.gold },
    colorChip: { flexDirection: ROW, alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.bg },
    dot: { width: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
    preview: { padding: 10, borderRadius: radius.md, backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border },
    reportBox: { marginTop: 4, padding: 10, borderRadius: radius.md, backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.border },
    logo: { width: 64, height: 64, borderRadius: 12, backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border },
    logoEmpty: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg },
  }),
);
