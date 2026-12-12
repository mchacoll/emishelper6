/* (v8.62) «خدمات EMIS»: كل صفحات EMIS المتاحة لحساب المستخدم (حسب صلاحياته) مجمّعة ومرتبة بأيقونات واضحة،
   مع بحث ومفضلة. القائمة تُقرأ من EMIS نفسه، والضغط يفتح الصفحة مباشرة داخل التطبيق */
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { colors, ROW, themed } from './theme';
import { Icon, T, type IconName } from './ui';

export type EmisPage = { path: string; name: string; title: string; icon: string; parent: string; order: number };
export type ServicesState = { visible: boolean; loading: boolean; error?: string; items: EmisPage[]; t?: number };

type Group = { key: string; title: string; icon: IconName; color: string; soft: string; test: RegExp };
// الترتيب مهم: أول قسم يطابق هو قسم الصفحة
const GROUPS: () => Group[] = () => [
  { key: 'att', title: 'الغيابات والإجازات', icon: 'calendar-check', color: colors.orange, soft: colors.orangeSoft, test: /attendance|ghyabat|leave/ },
  { key: 'trans', title: 'الانتقالات', icon: 'swap-horizontal-bold', color: colors.purple, soft: colors.purpleSoft, test: /transfer|trans-|tahriri|section-transfer/ },
  { key: 'rep', title: 'التقارير والشهادات', icon: 'chart-box', color: colors.blue, soft: colors.blueSoft, test: /report|certificat|statistic/ },
  { key: 'sup', title: 'الإشراف والتقييم', icon: 'clipboard-check-multiple', color: colors.gold, soft: colors.goldSoft, test: /supervision|evaluation|visit|critical/ },
  { key: 'exam', title: 'الدرجات والامتحانات', icon: 'pencil-box-multiple', color: colors.pink, soft: colors.pinkSoft, test: /mark|exam|grade|result|subject|past-academic|feeding|stage-skipping/ },
  { key: 'stu', title: 'الطلاب', icon: 'account-school', color: colors.navy, soft: colors.indigoSoft, test: /student|classroom|feeder|enrollment/ },
  { key: 'emp', title: 'المعلمون والموظفون', icon: 'account-tie', color: colors.green, soft: colors.greenSoft, test: /employee|teacher|individuals|evaluation-criteria|administration/ },
  { key: 'bld', title: 'الأبنية والموارد', icon: 'office-building', color: colors.muted, soft: colors.bg, test: /building|land|asset|hosting|infrastructure/ },
  { key: 'help', title: 'الدعم والمساعدة', icon: 'headset', color: colors.red, soft: colors.redSoft, test: /support|ticket/ },
];

/** أيقونة كل صفحة حسب نوعها */
function iconOf(p: EmisPage): IconName {
  const s = `${p.path} ${p.title}`;
  const rules: [RegExp, IconName][] = [
    [/leave-request|طلب الاجازة/, 'calendar-plus'],
    [/daily-attendance|يومي/, 'calendar-today'],
    [/attendance-entry|الحصص/, 'clipboard-check-outline'],
    [/attendance-record|سجل/, 'format-list-checks'],
    [/incoming|الواردة|واردة|request/, 'inbox-arrow-down'],
    [/transfer|صادرة|tahriri|trans-/, 'send-outline'],
    [/certificat|شهادات/, 'certificate-outline'],
    [/data-update|تقدم/, 'progress-check'],
    [/decision-extra|المتجاوزين/, 'star-circle-outline'],
    [/report|تقرير|تقریر/, 'file-chart-outline'],
    [/student-card|البطاقة/, 'card-account-details-outline'],
    [/stage-change|فرع/, 'source-branch'],
    [/stage-skipping|تجاوز/, 'debug-step-over'],
    [/manual|اليدوية/, 'file-edit-outline'],
    [/feeding|ترفيع/, 'arrow-up-bold-circle-outline'],
    [/mark|grade|درجات/, 'pencil-box-outline'],
    [/exam|امتحان/, 'file-document-edit-outline'],
    [/optional-subjects|subjects|المواد/, 'book-open-variant'],
    [/students\/management|الطلاب/, 'account-school-outline'],
    [/teachers\/management|المعلمين/, 'human-male-board'],
    [/employees\/management|الموظفين/, 'account-tie-outline'],
    [/administration|الإدارة/, 'sitemap-outline'],
    [/external-visit|الزيارة/, 'map-marker-check-outline'],
    [/annual|سنوي/, 'calendar-star'],
    [/quality|جودة/, 'medal-outline'],
    [/evaluation|تقييم/, 'clipboard-text-search-outline'],
    [/support|تذاكر|الدعم/, 'headset'],
  ];
  for (const [re, ic] of rules) if (re.test(s)) return ic;
  return 'file-outline';
}

const norm = (t: string) => t.replace(/[أإآ]/g, 'ا').replace(/[ةه]/g, 'ه').replace(/[یى]/g, 'ي').replace(/\s+/g, ' ').trim();
const clean = (t: string) => t.replace(/ی/g, 'ي').replace(/ک/g, 'ك').replace(/أدخال/g, 'إدخال').replace(/\s*\/\s*/g, ' / ');
/** سطر صغير تحت الاسم: القسم في EMIS (للتمييز بين صفحات الطلاب والموظفين) */
const subOf = (p: EmisPage) => (p.parent && !/^(المدرسة|التقاریر|التقارير)$/.test(p.parent) && !clean(p.title).includes(clean(p.parent)) ? clean(p.parent) : '');

export function ServicesScreen(props: {
  state: ServicesState;
  favs: string[];
  onToggleFav: (path: string) => void;
  onBack: () => void;
  onRefresh: () => void;
  onOpen: (p: EmisPage) => void;
}) {
  const s = props.state;
  const [q, setQ] = useState('');
  const groups = useMemo(() => {
    const gs = GROUPS();
    const other: Group = { key: 'other', title: 'خدمات أخرى', icon: 'apps', color: colors.muted, soft: colors.bg, test: /./ };
    const m = new Map<string, EmisPage[]>();
    s.items.forEach(p => {
      const g = gs.find(x => x.test.test(p.path)) || other;
      m.set(g.key, [...(m.get(g.key) || []), p]);
    });
    return [...gs, other].filter(g => m.get(g.key)?.length).map(g => ({ g, items: m.get(g.key)! }));
  }, [s.items]);
  const nq = norm(q);
  const found = nq ? s.items.filter(p => norm(`${p.title} ${p.parent}`).includes(nq)) : [];
  const favItems = props.favs.map(f => s.items.find(p => p.path === f)).filter((x): x is EmisPage => !!x);

  const tile = (p: EmisPage, g?: { color: string; soft: string }) => {
    const fav = props.favs.includes(p.path);
    return (
      <Pressable
        key={p.path}
        onPress={() => props.onOpen(p)}
        onLongPress={() => props.onToggleFav(p.path)}
        delayLongPress={350}
        style={({ pressed }) => [styles.tile, pressed && { transform: [{ scale: 0.97 }], opacity: 0.9 }]}
      >
        <View style={[styles.tIcon, { backgroundColor: g?.soft || colors.indigoSoft }]}>
          <Icon name={iconOf(p)} size={24} color={g?.color || colors.navy} />
        </View>
        <T bold style={styles.tTitle} numberOfLines={2}>
          {clean(p.title)}
        </T>
        {subOf(p) ? (
          <T style={styles.tSub} numberOfLines={1}>
            {subOf(p)}
          </T>
        ) : null}
        {fav ? (
          <View style={styles.star}>
            <Icon name="star" size={13} color={colors.orange} />
          </View>
        ) : null}
      </Pressable>
    );
  };
  const groupOf = (p: EmisPage) => groups.find(x => x.items.includes(p))?.g;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={styles.top}>
        <Pressable onPress={props.onBack} style={styles.back} accessibilityLabel="رجوع" hitSlop={6}>
          <Icon name="arrow-right" size={22} color={colors.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <T bold style={{ fontSize: 18, color: colors.text }}>
            خدمات EMIS
          </T>
          <T style={{ fontSize: 12, color: colors.muted }}>{s.items.length ? `${s.items.length} خدمة متاحة لحسابك` : 'كل ما في EMIS بمكان واحد'}</T>
        </View>
        <Pressable onPress={props.onRefresh} style={styles.round} accessibilityLabel="تحديث القائمة">
          {s.loading ? <ActivityIndicator size="small" color={colors.navy} /> : <Icon name="refresh" size={20} color={colors.navy} />}
        </Pressable>
      </View>
      <View style={{ paddingHorizontal: 16, paddingBottom: 6 }}>
        <View style={styles.search}>
          <Icon name="magnify" size={20} color={colors.muted} />
          <TextInput value={q} onChangeText={setQ} placeholder="ابحث عن خدمة… (غيابات، انتقال، تقرير)" placeholderTextColor={colors.muted} style={styles.input} />
          {q ? (
            <Pressable onPress={() => setQ('')} hitSlop={10}>
              <Icon name="close-circle" size={18} color={colors.muted} />
            </Pressable>
          ) : null}
        </View>
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        {s.error ? (
          <View style={[styles.card, { padding: 14, marginTop: 8, flexDirection: ROW, gap: 10, alignItems: 'center' }]}>
            <Icon name="alert-circle-outline" size={22} color={colors.red} />
            <T style={{ flex: 1, color: colors.text, fontSize: 13.5 }}>{s.error}</T>
          </View>
        ) : null}
        {!s.items.length && s.loading ? (
          <View style={{ padding: 40, alignItems: 'center', gap: 10 }}>
            <ActivityIndicator color={colors.navy} />
            <T style={{ color: colors.muted, fontSize: 13 }}>جارٍ قراءة خدمات حسابك من EMIS…</T>
          </View>
        ) : null}
        {nq ? (
          <>
            <T style={styles.h}>نتائج البحث ({found.length})</T>
            <View style={styles.grid}>{found.map(p => tile(p, groupOf(p)))}</View>
          </>
        ) : (
          <>
            {favItems.length ? (
              <>
                <T style={styles.h}>المفضلة</T>
                <View style={styles.grid}>{favItems.map(p => tile(p, groupOf(p)))}</View>
              </>
            ) : s.items.length ? (
              <View style={styles.hint}>
                <Icon name="star-outline" size={16} color={colors.orange} />
                <T style={{ fontSize: 12, color: colors.muted, flex: 1 }}>اضغط مطولاً على أي خدمة لإضافتها إلى المفضلة</T>
              </View>
            ) : null}
            {groups.map(({ g, items }) => (
              <View key={g.key}>
                <View style={styles.gHead}>
                  <View style={[styles.gIcon, { backgroundColor: g.soft }]}>
                    <Icon name={g.icon} size={16} color={g.color} />
                  </View>
                  <T bold style={{ fontSize: 15, color: colors.text, flex: 1 }}>
                    {g.title}
                  </T>
                  <T style={{ fontSize: 12, color: colors.muted }}>{items.length}</T>
                </View>
                <View style={styles.grid}>{items.map(p => tile(p, g))}</View>
              </View>
            ))}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const shadowS = { shadowColor: '#1E1B3A', shadowOpacity: 0.05, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 2 };
const styles = themed(() =>
  StyleSheet.create({
    top: { flexDirection: ROW, alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 12 },
    back: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', ...shadowS },
    round: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.indigoSoft, alignItems: 'center', justifyContent: 'center' },
    search: { flexDirection: ROW, alignItems: 'center', gap: 8, backgroundColor: colors.card, borderRadius: 16, paddingHorizontal: 14, ...shadowS },
    input: { flex: 1, paddingVertical: 11, fontSize: 14, color: colors.text, textAlign: 'right' },
    card: { backgroundColor: colors.card, borderRadius: 18, ...shadowS },
    h: { fontSize: 15, fontWeight: '700', color: colors.text, marginTop: 16, marginBottom: 10 },
    hint: { flexDirection: ROW, alignItems: 'center', gap: 8, marginTop: 12, paddingHorizontal: 4 },
    gHead: { flexDirection: ROW, alignItems: 'center', gap: 8, marginTop: 20, marginBottom: 10 },
    gIcon: { width: 28, height: 28, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
    grid: { flexDirection: ROW, flexWrap: 'wrap', gap: 10 },
    tile: { width: '31.3%', minHeight: 108, backgroundColor: colors.card, borderRadius: 18, padding: 10, alignItems: 'center', gap: 8, ...shadowS },
    tIcon: { width: 46, height: 46, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
    tTitle: { fontSize: 12, lineHeight: 17, color: colors.text, textAlign: 'center' },
    tSub: { fontSize: 10, color: colors.muted, textAlign: 'center', marginTop: -5 },
    star: { position: 'absolute', top: 7, left: 7 },
  }),
);
