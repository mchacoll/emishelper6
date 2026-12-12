/* (v8.60) الرئيسية بالتصميم «ب»: رأس ملوّن فيه اسم المدرسة والمزامنة، أرقام المدرسة، الأقسام، وتوزيع الطلاب على الصفوف */
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { colors, ROW, themed } from './theme';
import { Icon, type IconName, T } from './ui';

export type HomeCounts = { students?: number; teachers?: number; staff?: number; syncedAt?: number };
export type HomeKey = 'students' | 'teachers' | 'staff' | 'emis' | 'site' | 'tools' | 'settings' | 'archive' | 'services' | 'attendance' | 'stats' | 'cards';
/** (v8.63) ملخص غياب اليوم */
export type TodayAtt = { date: string; loading?: boolean; rooms: { taken?: boolean; absent?: number; error?: boolean }[] };
export type SyncStep = 'wait' | 'run' | 'ok' | 'err';
/** (v8.61) خطوات المزامنة الشاملة — قائمة مفتوحة تُضاف لها خطوات جديدة مستقبلاً */
export type SyncItem = { key: string; label: string; st: SyncStep; note?: string };
export type SyncState = { running: boolean; steps: SyncItem[]; error?: string };

const greet = () => (new Date().getHours() < 12 ? 'صباح الخير' : 'مساء الخير');
const ago = (t?: number) => {
  if (!t) return 'لم تتم المزامنة بعد';
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return 'مزامنة الآن';
  if (m < 60) return `مزامنة قبل ${m} دقيقة`;
  const h = Math.round(m / 60);
  if (h < 24) return `مزامنة قبل ${h} ساعة`;
  return `مزامنة قبل ${Math.round(h / 24)} يوم`;
};

export function HomeScreen(props: {
  school?: string;
  counts: HomeCounts;
  grades: { name: string; n: number }[];
  emisOk: boolean;
  sync: SyncState;
  updateBadge?: boolean;
  onSync: () => void;
  today?: TodayAtt | null;
  onGo: (k: HomeKey) => void;
}) {
  const c = props.counts;
  const n = (v?: number) => (v == null ? '—' : String(v));
  const max = Math.max(1, ...props.grades.map(g => g.n));
  const s = props.sync;
  const step = (it: SyncItem) => (
    <View key={it.key} style={styles.step}>
      {it.st === 'run' ? <ActivityIndicator size="small" color="#fff" /> : <Icon name={it.st === 'ok' ? 'check-circle' : it.st === 'err' ? 'alert-circle' : 'clock-outline'} size={15} color="#fff" />}
      <T style={{ color: '#fff', fontSize: 12 }}>
        {it.label}
        {it.note ? ` ${it.note}` : ''}
      </T>
    </View>
  );
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ paddingBottom: 30 }}>
      <View style={styles.hero}>
        <View style={styles.blob} />
        <View style={{ flexDirection: ROW, alignItems: 'center', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <T style={{ color: 'rgba(255,255,255,0.8)', fontSize: 12.5 }}>{greet()}</T>
            <T bold style={{ color: '#fff', fontSize: 20 }}>
              بوابة EMIS
            </T>
          </View>
          <Pressable onPress={() => props.onGo('settings')} style={styles.hb} accessibilityLabel="الإعدادات">
            <Icon name="cog" size={21} color="#fff" />
            {props.updateBadge ? <View style={styles.dot} /> : null}
          </Pressable>
        </View>
        <View style={{ flexDirection: ROW, alignItems: 'center', gap: 6, marginTop: 14 }}>
          <Icon name="school" size={15} color="rgba(255,255,255,0.85)" />
          <T style={{ color: 'rgba(255,255,255,0.9)', fontSize: 13.5, flexShrink: 1 }} numberOfLines={1}>
            {props.school || 'افتح المدرسة في EMIS ليظهر اسمها'}
          </T>
        </View>
        {s.running ? (
          <View style={{ flexDirection: ROW, gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
            {s.steps.map(step)}
          </View>
        ) : (
          <View style={{ flexDirection: ROW, alignItems: 'center', gap: 8, marginTop: 12 }}>
            <View style={styles.conn}>
              <View style={[styles.connDot, { backgroundColor: props.emisOk ? '#7CF5C4' : '#FFB4A3' }]} />
              <T style={{ color: '#fff', fontSize: 12 }}>{props.emisOk ? 'متصل بـ EMIS' : 'غير متصل'}</T>
            </View>
            <T style={{ color: 'rgba(255,255,255,0.8)', fontSize: 11.5, flex: 1 }} numberOfLines={1}>
              {s.error ? s.error : ago(c.syncedAt)}
            </T>
            <Pressable onPress={props.onSync} style={({ pressed }) => [styles.syncBtn, pressed && { opacity: 0.85 }]}>
              <Icon name="sync" size={17} color="#4F46E5" />
              <T bold style={{ color: '#4F46E5', fontSize: 13.5 }}>
                مزامنة
              </T>
            </Pressable>
          </View>
        )}
      </View>

      <View style={styles.stats}>
        <Count n={n(c.students)} label="طالب" color={colors.navy} />
        <View style={styles.sep} />
        <Count n={n(c.teachers)} label="معلم" color={colors.gold} />
        <View style={styles.sep} />
        <Count n={n(c.staff)} label="موظف" color={colors.green} />
      </View>

      {/* (v8.63) غياب اليوم */}
      {props.today && props.today.rooms.length ? (
        <Pressable onPress={() => props.onGo('attendance')} style={({ pressed }) => [styles.today, pressed && { opacity: 0.9 }]}>
          <View style={{ flexDirection: ROW, alignItems: 'center', gap: 10 }}>
            <View style={[styles.ic, { backgroundColor: colors.redSoft }]}>
              <Icon name="calendar-check" size={21} color={colors.red} />
            </View>
            <View style={{ flex: 1 }}>
              <T bold style={{ fontSize: 14.5, color: colors.text }}>
                غياب اليوم
              </T>
              <T style={{ fontSize: 12, color: colors.muted }}>
                أُخذ في {props.today.rooms.filter(r => r.taken).length} من {props.today.rooms.length} شعبة
              </T>
            </View>
            {props.today.loading ? <ActivityIndicator size="small" color={colors.navy} /> : null}
            <View style={{ alignItems: 'center' }}>
              <T bold style={{ fontSize: 22, color: colors.red }}>
                {props.today.rooms.reduce((a, r) => a + (r.absent || 0), 0)}
              </T>
              <T style={{ fontSize: 10.5, color: colors.muted }}>غائب</T>
            </View>
          </View>
          <View style={styles.tTrack}>
            <View style={[styles.tFill, { width: `${Math.round((props.today.rooms.filter(r => r.taken).length * 100) / props.today.rooms.length)}%` }]} />
          </View>
        </Pressable>
      ) : null}

      {/* (v8.62) كل صفحات EMIS بمكان واحد */}
      <Pressable onPress={() => props.onGo('services')} style={({ pressed }) => [styles.svc, pressed && { opacity: 0.9 }]}>
        <View style={styles.svcIc}>
          <Icon name="view-grid-plus" size={26} color="#fff" />
        </View>
        <View style={{ flex: 1 }}>
          <T bold style={{ color: '#fff', fontSize: 16 }}>
            خدمات EMIS
          </T>
          <T style={{ color: 'rgba(255,255,255,0.85)', fontSize: 12 }} numberOfLines={1}>
            الغيابات · الانتقالات · التقارير · الدرجات · البطاقة المدرسية…
          </T>
        </View>
        <Icon name="chevron-left" size={22} color="#fff" />
      </Pressable>

      <T bold style={styles.secT}>
        الإدارة
      </T>
      <View style={styles.grid}>
        <Tile icon="school" color={colors.navy} soft={colors.indigoSoft} title="الطلاب" sub={props.grades.length ? `${props.grades.length} صفوف` : 'الصفوف والشعب'} onPress={() => props.onGo('students')} />
        <Tile icon="account-tie" color={colors.gold} soft={colors.goldSoft} title="المعلمون" sub={c.teachers != null ? `${c.teachers} معلماً` : 'الكادر التدريسي'} onPress={() => props.onGo('teachers')} />
        <Tile icon="badge-account-horizontal" color={colors.green} soft={colors.greenSoft} title="الموظفون" sub={c.staff != null ? `${c.staff} موظفاً` : 'الإداريون'} onPress={() => props.onGo('staff')} />
        <Tile icon="calendar-check" color={colors.red} soft={colors.redSoft} title="الغياب" sub="إدخال · إنذارات" onPress={() => props.onGo('attendance')} />
        <Tile icon="chart-box" color={colors.purple} soft={colors.purpleSoft} title="الإحصاء" sub="والتغييرات" onPress={() => props.onGo('stats')} />
        <Tile icon="card-account-details" color={colors.blue} soft={colors.blueSoft} title="البطاقات" sub="المدرسية" onPress={() => props.onGo('cards')} />
        <Tile icon="archive-arrow-down" color={colors.orange} soft={colors.orangeSoft} title="الأرشفة" sub="PDF · Word" onPress={() => props.onGo('archive')} />
        <Tile icon="bank" color={colors.navy} soft={colors.indigoSoft} title="EMIS" sub="النظام الرسمي" onPress={() => props.onGo('emis')} />
        <Tile icon="web" color={colors.pink} soft={colors.pinkSoft} title="الموقع" sub="الاستمارات" onPress={() => props.onGo('site')} />
      </View>

      <Pressable onPress={() => props.onGo('tools')} style={({ pressed }) => [styles.list, styles.li, pressed && { opacity: 0.85 }]}>
        <View style={[styles.ic, { backgroundColor: colors.purpleSoft }]}>
          <Icon name="toolbox" size={21} color={colors.purple} />
        </View>
        <View style={{ flex: 1 }}>
          <T bold style={{ fontSize: 14.5, color: colors.text }}>
            الأدوات
          </T>
          <T style={{ fontSize: 12, color: colors.muted }}>السجلات والكشوف والإحصاء</T>
        </View>
        <Icon name="chevron-left" size={20} color={colors.track} />
      </Pressable>

      {props.grades.length ? (
        <>
          <T bold style={styles.secT}>
            الطلاب حسب الصف
          </T>
          <View style={[styles.list, { marginTop: 0, paddingVertical: 8 }]}>
            {props.grades.map(g => (
              <View key={g.name} style={styles.gr}>
                <T style={{ width: 118, fontSize: 13, color: colors.text }} numberOfLines={1}>
                  {g.name}
                </T>
                <View style={styles.track}>
                  <View style={[styles.fill, { width: `${Math.max(4, Math.round((g.n * 100) / max))}%` }]} />
                </View>
                <T bold style={{ width: 36, fontSize: 13, color: colors.text, textAlign: 'left' }}>
                  {g.n}
                </T>
              </View>
            ))}
          </View>
        </>
      ) : null}
    </ScrollView>
  );
}

function Count(props: { n: string; label: string; color: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center' }}>
      <T bold style={{ fontSize: 26, color: props.color }}>
        {props.n}
      </T>
      <T style={{ fontSize: 12.5, color: colors.muted }}>{props.label}</T>
    </View>
  );
}

function Tile(props: { icon: IconName; color: string; soft: string; title: string; sub: string; onPress: () => void }) {
  return (
    <Pressable onPress={props.onPress} style={({ pressed }) => [styles.tile, pressed && { transform: [{ scale: 0.97 }] }]}>
      <View style={[styles.sq, { backgroundColor: props.soft }]}>
        <Icon name={props.icon} size={26} color={props.color} />
      </View>
      <T bold style={{ fontSize: 13.5, color: colors.text }}>
        {props.title}
      </T>
      <T style={{ fontSize: 10.5, color: colors.muted }} numberOfLines={1}>
        {props.sub}
      </T>
    </Pressable>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    today: { marginHorizontal: 16, marginTop: 14, padding: 14, borderRadius: 20, backgroundColor: colors.card, gap: 10, shadowColor: '#1E1B3A', shadowOpacity: 0.05, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
    tTrack: { height: 6, borderRadius: 3, backgroundColor: colors.bg, overflow: 'hidden' },
    tFill: { height: '100%', backgroundColor: colors.green, borderRadius: 3 },
    svc: { flexDirection: ROW, alignItems: 'center', gap: 12, marginHorizontal: 16, marginTop: 16, padding: 14, borderRadius: 20, backgroundColor: colors.gold, shadowColor: colors.gold, shadowOpacity: 0.3, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 5 },
    svcIc: { width: 46, height: 46, borderRadius: 15, backgroundColor: 'rgba(255,255,255,0.22)', alignItems: 'center', justifyContent: 'center' },
    hero: { backgroundColor: colors.header, paddingHorizontal: 18, paddingTop: 8, paddingBottom: 66, borderBottomLeftRadius: 34, borderBottomRightRadius: 34, overflow: 'hidden' },
    blob: { position: 'absolute', width: 230, height: 230, borderRadius: 115, backgroundColor: 'rgba(255,255,255,0.08)', left: -70, top: -60 },
    hb: { width: 42, height: 42, borderRadius: 13, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' },
    dot: { position: 'absolute', top: 8, right: 8, width: 9, height: 9, borderRadius: 5, backgroundColor: '#FF7A59', borderWidth: 1.5, borderColor: '#fff' },
    conn: { flexDirection: ROW, alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.18)', borderRadius: 999, paddingHorizontal: 11, paddingVertical: 5 },
    connDot: { width: 7, height: 7, borderRadius: 4 },
    syncBtn: { flexDirection: ROW, alignItems: 'center', gap: 5, backgroundColor: '#fff', borderRadius: 13, paddingHorizontal: 13, paddingVertical: 8 },
    step: { flexDirection: ROW, alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.18)', borderRadius: 999, paddingHorizontal: 11, paddingVertical: 6 },
    stats: { flexDirection: ROW, marginTop: -50, marginHorizontal: 16, backgroundColor: colors.card, borderRadius: 22, paddingVertical: 16, shadowColor: colors.shadow, shadowOpacity: 0.14, shadowRadius: 18, shadowOffset: { width: 0, height: 10 }, elevation: 8 },
    sep: { width: 1, backgroundColor: colors.border },
    secT: { fontSize: 15, color: colors.text, marginHorizontal: 18, marginTop: 18, marginBottom: 10 },
    grid: { flexDirection: ROW, flexWrap: 'wrap', gap: 10, paddingHorizontal: 16 },
    tile: { width: '30%', flexGrow: 1, alignItems: 'center', backgroundColor: colors.card, borderRadius: 20, paddingTop: 14, paddingBottom: 12, paddingHorizontal: 4, shadowColor: '#1E1B3A', shadowOpacity: 0.05, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
    sq: { width: 52, height: 52, borderRadius: 17, alignItems: 'center', justifyContent: 'center', marginBottom: 9 },
    list: { marginHorizontal: 16, marginTop: 12, backgroundColor: colors.card, borderRadius: 20, shadowColor: '#1E1B3A', shadowOpacity: 0.05, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
    li: { flexDirection: ROW, alignItems: 'center', gap: 12, padding: 13 },
    ic: { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
    gr: { flexDirection: ROW, alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 8 },
    track: { flex: 1, height: 8, borderRadius: 4, backgroundColor: colors.indigoSoft, overflow: 'hidden' },
    fill: { height: 8, borderRadius: 4, backgroundColor: colors.navy },
  }),
);
