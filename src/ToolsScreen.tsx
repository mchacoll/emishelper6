import { type MutableRefObject, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { IS_PUBLIC } from './edition';
import { NameModePicker } from './NameModePicker';
import type { NameMode } from './roster';
import { colors, fonts, radius, ROW, themed } from './theme';
import { Icon, IconButton, type IconName, SectionTitle, T } from './ui';

export type ToolKey =
  | 'daftar'
  | 'form6'
  | 'sheet56'
  | 'sheet14'
  | 'sheetGen'
  | 'emisRec'
  | 'staff'
  | 'studentFiles'
  | 'archive'
  | 'sheetWj'
  | 'roster'
  | 'stats'
  | 'auditSite'
  | 'auditEmis'
  | 'compare'
  | 'transfer'
  | 'placeFix'
  | 'ops'
  | 'qeedAzadi'
  | 'qeedGeneric';

type ToolDef = { k: ToolKey; icon: IconName; title: string; sub: string; tone: 'gold' | 'blue' | 'green' | 'purple' };
type Tone = ToolDef['tone'];
type Group = { id: string; title: string; desc: string; icon: IconName; tone: Tone; items: ToolDef[] };

/** (v8.51) صفحة «الأدوات»: بطاقات مرتبة في مجموعات، مع بحث */
export function ToolsScreen(props: {
  visible: boolean;
  onClose: () => void;
  onTool: (k: ToolKey) => void;
  opsCount: number;
  inline?: boolean;
  recOn?: boolean;
  /** (v8.57) زر الرجوع في الهاتف: يغلق القسم المفتوح أولاً */
  backRef?: MutableRefObject<(() => boolean) | null>;
}) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  if (props.backRef) props.backRef.current = () => (open ? (setOpen(null), true) : false);
  const groups: Group[] = [
    {
      id: 'primary',
      title: 'الابتدائية',
      desc: 'استمارة السادس، الدرجات الشهرية، سجلات الأولية',
      icon: 'school-outline',
      tone: 'gold',
      items: [
        { k: 'form6', icon: 'file-document-edit-outline', title: 'استمارة السادس', sub: 'الامتحانات العامة', tone: 'gold' },
        { k: 'sheet56', icon: 'table-edit', title: 'الدرجات الشهرية', sub: 'الخامس والسادس', tone: 'gold' },
        { k: 'sheet14', icon: 'notebook-edit-outline', title: 'سجل الأولية', sub: 'الأول – الرابع', tone: 'gold' },
        { k: 'sheetGen', icon: 'notebook-multiple', title: 'سجل الأولية العام', sub: 'لكل المدارس الابتدائية — الاسم من EMIS', tone: 'gold' },
        { k: 'sheetWj', icon: 'notebook-heart-outline', title: 'سجل درجات الوجدان', sub: 'الصفوف الأولية — مدرسة الوجدان', tone: 'gold' },
      ],
    },
    {
      id: 'secondary',
      title: 'المتوسطة والثانوية',
      desc: 'سجل الدرجات مع رقم القيد',
      icon: 'book-education-outline',
      tone: 'purple',
      items: [
        { k: 'qeedAzadi', icon: 'book-account-outline', title: 'سجل ئازادي', sub: 'صفحة لكل طالب بالشعار', tone: 'purple' },
        { k: 'qeedGeneric', icon: 'book-open-page-variant-outline', title: 'سجل الدرجات', sub: 'لأي مدرسة، بدون شعار', tone: 'purple' },
        { k: 'daftar', icon: 'notebook-edit-outline', title: 'الدفتر الإلكتروني', sub: 'الثالث المتوسط والسادس الإعدادي — من EMIS', tone: 'purple' },
      ],
    },
    {
      id: 'files',
      title: 'ملفات EMIS',
      desc: 'الموظفون وملفات الطلاب والأرشفة',
      icon: 'card-account-details-outline',
      tone: 'purple',
      items: [
        { k: 'staff', icon: 'account-tie', title: 'الموظفون', sub: 'معلومات كل موظف من EMIS', tone: 'purple' },
        { k: 'studentFiles', icon: 'account-school', title: 'ملفات الطلاب', sub: 'معلومات كل طالب من EMIS', tone: 'purple' },
        { k: 'archive', icon: 'archive-arrow-down-outline', title: 'أرشفة الاستمارات', sub: 'استمارات EMIS للطلاب والموظفين PDF و Word', tone: 'purple' },
      ],
    },
    {
      id: 'reports',
      title: 'الكشوف والتقارير',
      desc: 'كشف الأسماء، الإحصاء، فحص الهاتف والبطاقة',
      icon: 'file-chart-outline',
      tone: 'blue',
      items: [
        { k: 'roster', icon: 'file-table-box-multiple-outline', title: 'كشف الأسماء', sub: 'Word و PDF', tone: 'blue' },
        { k: 'stats', icon: 'chart-box-outline', title: 'إحصاء المدرسة', sub: 'ذكور وإناث — Word و PDF', tone: 'blue' },
        { k: 'auditEmis', icon: 'card-account-phone-outline', title: 'الهاتف والبطاقة', sub: 'فحص EMIS', tone: 'blue' },
        { k: 'auditSite', icon: 'card-account-phone-outline', title: 'الهاتف والبطاقة', sub: 'فحص موقع الطلاب', tone: 'blue' },
      ],
    },
    {
      id: 'emis',
      title: 'أدوات EMIS',
      desc: 'المقارنة، النقل، تصحيح المكان، سجل العمليات',
      icon: 'web',
      tone: 'green',
      items: [
        { k: 'compare', icon: 'scale-balance', title: 'المقارنة', sub: 'من لم يُسجَّل بعد', tone: 'green' },
        { k: 'transfer', icon: 'swap-horizontal', title: 'نقل طالب', sub: 'صف أو شعبة', tone: 'green' },
        { k: 'placeFix', icon: 'map-marker-check', title: 'تصحيح المكان', sub: 'مدارس «حسب الاستمارة»', tone: 'green' },
        { k: 'ops', icon: 'history', title: 'سجل العمليات', sub: `${props.opsCount} عملية`, tone: 'green' },
        {
          k: 'emisRec',
          icon: props.recOn ? 'record-circle' : 'database-search-outline',
          title: props.recOn ? 'إنهاء السحب ⏺' : 'سحب حقول EMIS',
          sub: props.recOn ? 'اضغط هنا بعد فتح الصفحات' : 'حقول وقوائم الطلاب والموظفين',
          tone: 'green',
        },
      ],
    },
  ];
  const norm = (t: string) => t.replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').toLowerCase();
  const nq = norm(q.trim());
  // النسخة العامة: إخفاء الأدوات الخاصة بمدرسة بعينها أو بموقع الطلاب
  const hidePublic: Set<ToolKey> = new Set(['qeedAzadi', 'sheetWj', 'auditSite', 'compare', 'placeFix']);
  const shown = groups
    .map(g => ({ ...g, items: g.items.filter(it => !(IS_PUBLIC && hidePublic.has(it.k)) && (!nq || norm(`${it.title} ${it.sub} ${g.title}`).includes(nq))) }))
    .filter(g => g.items.length);
  const TONE = {
    gold: { bg: colors.goldSoft, fg: '#B98A2E' },
    blue: { bg: colors.blueSoft, fg: colors.blue },
    green: { bg: colors.greenSoft, fg: colors.green },
    purple: { bg: colors.purpleSoft, fg: colors.purple },
  };

  const cur = open ? groups.find(g => g.id === open) : undefined;
  const grid = (items: ToolDef[]) => (
    <View style={styles.grid}>
      {items.map(it => (
        <Pressable key={it.k} onPress={() => props.onTool(it.k)} style={({ pressed }) => [styles.tile, pressed && { opacity: 0.7, transform: [{ scale: 0.98 }] }]}>
          <View style={[styles.tileIcon, { backgroundColor: TONE[it.tone].bg }]}>
            <Icon name={it.icon} size={21} color={TONE[it.tone].fg} />
          </View>
          <T bold style={{ fontSize: 13.5 }} numberOfLines={1}>
            {it.title}
          </T>
          <T style={{ fontSize: 11, color: colors.muted }} numberOfLines={2}>
            {it.sub}
          </T>
        </Pressable>
      ))}
    </View>
  );

  const content = (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={styles.head}>
        <View style={{ flexDirection: ROW, alignItems: 'center', gap: 8 }}>
          <IconButton icon={props.inline ? 'arrow-right' : 'close'} onPress={props.onClose} accessibilityLabel={props.inline ? 'رجوع' : 'إغلاق'} />
          <T bold style={{ color: '#fff', fontSize: 17, flex: 1 }}>
            الأدوات
          </T>
        </View>
        <View style={styles.search}>
          <Icon name="magnify" size={18} color="rgba(255,255,255,0.6)" />
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder="ابحث عن أداة…"
            placeholderTextColor="rgba(255,255,255,0.55)"
            style={styles.searchInput}
          />
          {q ? (
            <Pressable onPress={() => setQ('')} hitSlop={10}>
              <Icon name="close-circle" size={18} color="rgba(255,255,255,0.6)" />
            </Pressable>
          ) : null}
        </View>
      </View>
      <ScrollView contentContainerStyle={{ padding: 12, gap: 10, paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
        {nq ? (
          // البحث: كل الأدوات المطابقة من كل الأقسام
          shown.map(g => (
            <View key={g.id} style={{ gap: 8 }}>
              <SectionTitle>{g.title}</SectionTitle>
              {grid(g.items)}
            </View>
          ))
        ) : cur ? (
          <View style={{ gap: 10 }}>
            <Pressable onPress={() => setOpen(null)} style={({ pressed }) => [styles.crumb, pressed && { opacity: 0.7 }]}>
              <Icon name="arrow-right" size={20} color={colors.navy} />
              <T bold style={{ color: colors.navy, fontSize: 13 }}>
                كل الأقسام
              </T>
            </Pressable>
            <View style={[styles.curHead, { backgroundColor: TONE[cur.tone].bg }]}>
              <View style={[styles.catIcon, { backgroundColor: colors.card }]}>
                <Icon name={cur.icon} size={26} color={TONE[cur.tone].fg} />
              </View>
              <View style={{ flex: 1 }}>
                <T bold style={{ fontSize: 17 }}>
                  {cur.title}
                </T>
                <T style={{ fontSize: 12, color: colors.muted }}>{cur.items.length} أدوات</T>
              </View>
            </View>
            {grid(cur.items)}
          </View>
        ) : (
          groups.map(g => (
            <Pressable key={g.id} onPress={() => setOpen(g.id)} style={({ pressed }) => [styles.cat, pressed && { opacity: 0.75, transform: [{ scale: 0.99 }] }]}>
              <View style={[styles.catIcon, { backgroundColor: TONE[g.tone].bg }]}>
                <Icon name={g.icon} size={26} color={TONE[g.tone].fg} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <T bold style={{ fontSize: 15.5 }}>
                  {g.title}
                </T>
                <T style={{ fontSize: 11.5, color: colors.muted }} numberOfLines={1}>
                  {g.desc}
                </T>
              </View>
              <View style={[styles.count, { backgroundColor: TONE[g.tone].bg }]}>
                <T bold style={{ fontSize: 12, color: TONE[g.tone].fg }}>
                  {g.items.length}
                </T>
              </View>
              <Icon name="chevron-left" size={22} color={colors.track} />
            </Pressable>
          ))
        )}
        {nq && !shown.length ? <T style={{ textAlign: 'center', color: colors.muted, marginTop: 30 }}>لا توجد أداة بهذا الاسم</T> : null}
      </ScrollView>
    </View>
  );
  if (props.inline) return content;
  return (
    <Modal visible={props.visible} animationType="slide" onRequestClose={props.onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.header }} edges={['top', 'bottom']}>
        {content}
      </SafeAreaView>
    </Modal>
  );
}

/** اختيار الصف والشعبة لقوائم الدرجات */
export function SheetPicker(props: {
  visible: boolean;
  title: string;
  options: { key: string; label: string; count: number }[];
  busy: boolean;
  onPick: (key: string) => void;
  onClose: () => void;
  nameMode: NameMode;
  onNameMode: (m: NameMode) => void;
}) {
  return (
    <Modal visible={props.visible} transparent animationType="fade" onRequestClose={props.onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <T bold style={{ fontSize: 16 }}>{props.title}</T>
          <NameModePicker value={props.nameMode} onChange={props.onNameMode} note={false} />
          <T style={{ fontSize: 12, color: colors.muted }}>اختر الصف والشعبة (من EMIS):</T>
          <ScrollView style={{ maxHeight: 380 }} contentContainerStyle={{ gap: 6 }}>
            {props.options.length ? (
              props.options.map(o => (
                <Pressable key={o.key} disabled={props.busy} onPress={() => props.onPick(o.key)} style={({ pressed }) => [styles.opt, pressed && { opacity: 0.7 }]}>
                  <Icon name="google-classroom" size={20} color={colors.navy} />
                  <T bold style={{ flex: 1, fontSize: 14 }}>{o.label}</T>
                  <T style={{ fontSize: 12, color: colors.muted }}>{o.count} تلميذ</T>
                </Pressable>
              ))
            ) : (
              <T style={{ color: colors.red, fontSize: 13 }}>لا توجد صفوف مناسبة في EMIS لهذه المدرسة.</T>
            )}
          </ScrollView>
          <Pressable onPress={props.onClose} style={styles.cancel}>
            <T bold style={{ color: colors.navy }}>{props.busy ? 'جارٍ الإنشاء…' : 'إلغاء'}</T>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    head: { backgroundColor: colors.header, paddingHorizontal: 14, paddingTop: 10, paddingBottom: 14, gap: 10 },
    search: { flexDirection: ROW, alignItems: 'center', gap: 8, height: 40, borderRadius: 12, paddingHorizontal: 12, backgroundColor: 'rgba(255,255,255,0.1)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)' },
    searchInput: { flex: 1, color: '#fff', fontFamily: fonts.regular, fontSize: 13.5, paddingVertical: 0, textAlign: 'right' },
    grid: { flexDirection: ROW, flexWrap: 'wrap', gap: 8 },
    tile: { width: '48.6%', backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.border, padding: 12, gap: 4, shadowColor: colors.shadow, shadowOpacity: 0.05, shadowRadius: 4, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
    tileIcon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
    cat: { flexDirection: ROW, alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: 14 },
    catIcon: { width: 50, height: 50, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
    count: { minWidth: 28, height: 24, borderRadius: 12, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' },
    crumb: { flexDirection: ROW, alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingVertical: 4, paddingHorizontal: 2 },
    curHead: { flexDirection: ROW, alignItems: 'center', gap: 12, borderRadius: radius.lg, padding: 14 },
    backdrop: { flex: 1, backgroundColor: 'rgba(10,44,66,0.55)', justifyContent: 'center', padding: 22 },
    sheet: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 16, gap: 10 },
    opt: { flexDirection: ROW, alignItems: 'center', gap: 10, padding: 12, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.bg },
    cancel: { alignSelf: 'center', paddingHorizontal: 20, paddingVertical: 8 },
  }),
);
