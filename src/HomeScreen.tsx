/* (v8.60) الرئيسية بالتصميم «ب»: رأس ملوّن فيه اسم المدرسة والمزامنة، أرقام المدرسة، الأقسام، وتوزيع الطلاب على الصفوف */
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { colors, ROW, themed } from './theme';
import { Icon, type IconName, T } from './ui';

export type HomeCounts = { students?: number; teachers?: number; staff?: number; syncedAt?: number };
export type HomeKey = 'students' | 'teachers' | 'staff' | 'emis' | 'site' | 'tools' | 'settings' | 'archive' | 'services' | 'attendance' | 'stats' | 'cards' | 'transfersIn' | 'transfersOut';
/** (v8.63) ملخص غياب اليوم */
export type TodayAtt = { date: string; loading?: boolean; rooms: { taken?: boolean; absent?: number; error?: boolean }[] };
export type SyncStep = 'wait' | 'run' | 'ok' | 'err';
/** (v8.61) خطوات المزامنة الشاملة — قائمة مفتوحة تُضاف لها خطوات جديدة مستقبلاً */
export type SyncItem = { key: string; label: string; st: SyncStep; note?: string };
export type SyncState = { running: boolean; quiet?: boolean; steps: SyncItem[]; error?: string };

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
  queue?: { n: number; err: number };
  transfers?: { inS: number; inE: number; outS: number; outE: number };
  onQueue?: () => void;
}) {
  const c = props.counts;
  const n = (v?: number) => (v == null ? '—' : String(v));
  const max = Math.max(1, ...props.grades.map(g => g.n));
  const s = props.sync;
  const tf = props.transfers;
  const tIn = tf ? tf.inS + tf.inE : 0;
  const tOut = tf ? tf.outS + tf.outE : 0;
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
          {/* (v8.67) رأس أقصر: اسم المدرسة في نفس السطر */}
          <View style={{ flex: 1 }}>
            <T style={{ color: 'rgba(255,255,255,0.8)', fontSize: 12 }}>{greet()} · بوابة EMIS</T>
            <T bold style={{ color: '#fff', fontSize: 18 }} numberOfLines={1}>
              {props.school || 'افتح المدرسة في EMIS ليظهر اسمها'}
            </T>
          </View>
          <Pressable onPress={() => props.onGo('settings')} style={styles.hb} accessibilityLabel="الإعدادات">
            <Icon name="cog" size={21} color="#fff" />
            {props.updateBadge ? <View style={styles.dot} /> : null}
          </Pressable>
        </View>
        {s.running && !s.quiet ? (
          <View style={{ flexDirection: ROW, gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
            {s.steps.map(step)}
          </View>
        ) : (
          <View style={{ flexDirection: ROW, alignItems: 'center', gap: 8, marginTop: 10 }}>
            <View style={styles.conn}>
              <View style={[styles.connDot, { backgroundColor: props.emisOk ? '#7CF5C4' : '#FFB4A3' }]} />
              <T style={{ color: '#fff', fontSize: 12 }}>{props.emisOk ? 'متصل بـ EMIS' : 'غير متصل'}</T>
            </View>
            {/* (v8.74) المزامنة التلقائية: مؤشر صغير فقط */}
            {s.running ? <ActivityIndicator size="small" color="#fff" /> : null}
            <T style={{ color: 'rgba(255,255,255,0.8)', fontSize: 11.5, flex: 1 }} numberOfLines={1}>
              {s.running ? 'مزامنة في الخلفية…' : s.error ? s.error : ago(c.syncedAt)}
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

      {/* (v8.77) طابور الإرسال إلى EMIS */}
      {props.queue?.n ? (
        <Pressable onPress={props.onQueue} style={({ pressed }) => [styles.queue, props.queue!.err ? { backgroundColor: colors.redSoft, borderColor: colors.red } : null, pressed && { opacity: 0.85 }]}>
          <Icon name={props.queue.err ? 'alert-circle' : 'cloud-upload-outline'} size={19} color={props.queue.err ? colors.red : colors.navy} />
          <T bold style={{ flex: 1, fontSize: 13.5, color: props.queue.err ? colors.red : colors.navy }}>
            {props.queue.err ? `${props.queue.err} تعديل لم يُرسل إلى EMIS — اضغط للتفاصيل` : `${props.queue.n} تعديل يُرسل إلى EMIS في الخلفية`}
          </T>
          <Icon name="chevron-left" size={18} color={colors.muted} />
        </Pressable>
      ) : null}
      {/* (v8.65) موقع الطلاب و EMIS والأدوات: أيقونات ملونة كبيرة في الأعلى */}
      <View style={[styles.grid, { marginTop: 16 }]}>
        <BigTile icon="web" color={colors.pink} title="موقع الطلاب" sub="الاستمارات" onPress={() => props.onGo('site')} />
        <BigTile icon="bank" color={colors.navy} title="EMIS" sub="النظام الرسمي" onPress={() => props.onGo('emis')} />
        <BigTile icon="toolbox" color={colors.orange} title="الأدوات" sub="السجلات والكشوف" onPress={() => props.onGo('tools')} />
      </View>

      <T bold style={styles.secT}>
        الإدارة
      </T>
      <View style={[styles.grid, { gap: 8 }]}>
        <Tile small icon="archive-arrow-down" color={colors.orange} soft={colors.orangeSoft} title="الأرشفة" sub="PDF · Word" onPress={() => props.onGo('archive')} />
        <Tile small icon="calendar-check" color={colors.red} soft={colors.redSoft} title="الغياب" sub="إدخال · إنذارات" onPress={() => props.onGo('attendance')} />
        <Tile small icon="chart-box" color={colors.purple} soft={colors.purpleSoft} title="الإحصاء" sub="والتغييرات" onPress={() => props.onGo('stats')} />
        <Tile small icon="card-account-details" color={colors.blue} soft={colors.blueSoft} title="البطاقات" sub="المدرسية" onPress={() => props.onGo('cards')} />
      </View>

      {/* (v8.78) الوارد والصادر: نقل الطلاب والمعلمين والموظفين */}
      <T bold style={styles.secT}>
        النقل
      </T>
      <View style={styles.grid}>
        <Tile icon="inbox-arrow-down" color={colors.green} soft={colors.greenSoft} title="الوارد" sub={tIn ? `${tIn} بانتظار قبولك` : 'طلاب ومعلمون'} badge={tIn} onPress={() => props.onGo('transfersIn')} />
        <Tile icon="inbox-arrow-up" color={colors.orange} soft={colors.orangeSoft} title="الصادر" sub={tOut ? `${tOut} بانتظار السحب` : 'طلاب ومعلمون'} badge={tOut} onPress={() => props.onGo('transfersOut')} />
      </View>

      <T bold style={styles.secT}>
        الطلاب والكادر
      </T>
      <View style={styles.grid}>
        <Tile icon="school" color={colors.navy} soft={colors.indigoSoft} title="الطلاب" sub={props.grades.length ? `${props.grades.length} صفوف` : 'الصفوف والشعب'} onPress={() => props.onGo('students')} />
        <Tile icon="account-tie" color={colors.gold} soft={colors.goldSoft} title="المعلمون" sub={c.teachers != null ? `${c.teachers} معلماً` : 'الكادر التدريسي'} onPress={() => props.onGo('teachers')} />
        <Tile icon="badge-account-horizontal" color={colors.green} soft={colors.greenSoft} title="الموظفون" sub={c.staff != null ? `${c.staff} موظفاً` : 'الإداريون'} onPress={() => props.onGo('staff')} />
      </View>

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

function Tile(props: { icon: IconName; color: string; soft: string; title: string; sub?: string; small?: boolean; badge?: number; onPress: () => void }) {
  const sm = props.small;
  return (
    <Pressable onPress={props.onPress} style={({ pressed }) => [styles.tile, sm && styles.tileSm, pressed && { transform: [{ scale: 0.97 }] }]}>
      <View style={[styles.sq, sm && styles.sqSm, { backgroundColor: props.soft }]}>
        <Icon name={props.icon} size={sm ? 22 : 26} color={props.color} />
        {props.badge ? (
          <View style={styles.tBadge}>
            <T bold style={{ color: '#fff', fontSize: 11 }}>
              {props.badge}
            </T>
          </View>
        ) : null}
      </View>
      <T bold style={{ fontSize: sm ? 12.5 : 13.5, color: colors.text }} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
        {props.title}
      </T>
      {!sm && props.sub ? (
        <T style={{ fontSize: 10.5, color: colors.muted }} numberOfLines={1}>
          {props.sub}
        </T>
      ) : null}
    </Pressable>
  );
}

/** (v8.65) أيقونة ملونة من الخارج، وأيقونة بلونها داخل مربع أبيض */
function BigTile(props: { icon: IconName; color: string; title: string; sub: string; onPress: () => void }) {
  return (
    <Pressable onPress={props.onPress} style={({ pressed }) => [styles.big, { backgroundColor: props.color, shadowColor: props.color }, pressed && { transform: [{ scale: 0.97 }] }]}>
      <View style={styles.bigBlob} />
      <View style={styles.bigIc}>
        <Icon name={props.icon} size={27} color={props.color} />
      </View>
      <T bold style={{ fontSize: 13.5, color: '#fff' }} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
        {props.title}
      </T>
      <T style={{ fontSize: 10.5, color: 'rgba(255,255,255,0.85)' }} numberOfLines={1}>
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
    svc: { flexDirection: ROW, alignItems: 'center', gap: 12, marginHorizontal: 16, marginTop: 16, padding: 14, borderRadius: 20, backgroundColor: colors.orange, shadowColor: colors.orange, shadowOpacity: 0.3, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 5 },
    svcIc: { width: 46, height: 46, borderRadius: 15, backgroundColor: 'rgba(255,255,255,0.22)', alignItems: 'center', justifyContent: 'center' },
    hero: { backgroundColor: colors.header, paddingHorizontal: 18, paddingTop: 6, paddingBottom: 40, borderBottomLeftRadius: 34, borderBottomRightRadius: 34, overflow: 'hidden' },
    blob: { position: 'absolute', width: 230, height: 230, borderRadius: 115, backgroundColor: 'rgba(255,255,255,0.08)', left: -70, top: -60 },
    hb: { width: 42, height: 42, borderRadius: 13, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' },
    dot: { position: 'absolute', top: 8, right: 8, width: 9, height: 9, borderRadius: 5, backgroundColor: '#FF7A59', borderWidth: 1.5, borderColor: '#fff' },
    conn: { flexDirection: ROW, alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.18)', borderRadius: 999, paddingHorizontal: 11, paddingVertical: 5 },
    connDot: { width: 7, height: 7, borderRadius: 4 },
    tBadge: { position: 'absolute', top: -6, right: -8, minWidth: 20, height: 20, borderRadius: 10, backgroundColor: colors.red, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5, borderWidth: 2, borderColor: colors.card },
    queue: { flexDirection: ROW, alignItems: 'center', gap: 8, marginHorizontal: 16, marginTop: 12, backgroundColor: colors.card, borderRadius: 14, borderWidth: 1, borderColor: colors.navySoft, paddingHorizontal: 12, paddingVertical: 11, zIndex: 2 },
    syncBtn: { flexDirection: ROW, alignItems: 'center', gap: 5, backgroundColor: '#fff', borderRadius: 13, paddingHorizontal: 13, paddingVertical: 8 },
    step: { flexDirection: ROW, alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.18)', borderRadius: 999, paddingHorizontal: 11, paddingVertical: 6 },
    stats: { flexDirection: ROW, marginTop: -28, marginHorizontal: 16, backgroundColor: colors.card, borderRadius: 22, paddingVertical: 10, shadowColor: colors.shadow, shadowOpacity: 0.14, shadowRadius: 18, shadowOffset: { width: 0, height: 10 }, elevation: 8 },
    sep: { width: 1, backgroundColor: colors.border },
    secT: { fontSize: 15, color: colors.text, marginHorizontal: 18, marginTop: 18, marginBottom: 10 },
    grid: { flexDirection: ROW, flexWrap: 'wrap', gap: 10, paddingHorizontal: 16 },
    tileSm: { width: '22%', paddingTop: 12, paddingBottom: 10, borderRadius: 18 },
    sqSm: { width: 42, height: 42, borderRadius: 14 },
    big: { width: '30%', flexGrow: 1, alignItems: 'center', borderRadius: 22, paddingTop: 14, paddingBottom: 12, paddingHorizontal: 4, overflow: 'hidden', shadowOpacity: 0.3, shadowRadius: 10, shadowOffset: { width: 0, height: 5 }, elevation: 5 },
    bigBlob: { position: 'absolute', width: 90, height: 90, borderRadius: 45, backgroundColor: 'rgba(255,255,255,0.13)', left: -30, top: -30 },
    bigIc: { width: 50, height: 50, borderRadius: 16, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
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
