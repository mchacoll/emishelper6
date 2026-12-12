/* (v8.58) الصفحة الرئيسية: ترحيب واسم المدرسة من EMIS، أرقام المدرسة، والأقسام الرئيسية */
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { colors, radius, ROW, themed } from './theme';
import { Icon, type IconName, T } from './ui';

export type HomeCounts = { students?: number; teachers?: number; staff?: number };
export type HomeKey = 'students' | 'staff' | 'emis' | 'site' | 'tools' | 'settings' | 'archive';

const today = () => {
  try {
    return new Date().toLocaleDateString('ar-IQ', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  } catch {
    return '';
  }
};

export function HomeScreen(props: { school?: string; counts: HomeCounts; emisOk: boolean; updateBadge?: boolean; onGo: (k: HomeKey) => void }) {
  const c = props.counts;
  const n = (v?: number) => (v == null ? '—' : String(v));
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: 14, gap: 12, paddingBottom: 30 }}>
      <View style={styles.welcome}>
        <View style={{ flex: 1, gap: 2 }}>
          <T style={{ fontSize: 12, color: colors.muted }}>{today()}</T>
          <T bold style={{ fontSize: 19, color: colors.text }}>
            أهلاً بك
          </T>
          <View style={styles.school}>
            <Icon name="school-outline" size={15} color={colors.navy} />
            <T style={{ fontSize: 12.5, color: colors.navy, flexShrink: 1 }} numberOfLines={1}>
              {props.school || 'افتح المدرسة في EMIS ليظهر اسمها'}
            </T>
          </View>
        </View>
        <Pressable onPress={() => props.onGo('settings')} style={styles.gear} accessibilityLabel="الإعدادات">
          <Icon name="cog-outline" size={22} color={colors.text} />
          {props.updateBadge ? <View style={styles.dot} /> : null}
        </Pressable>
      </View>

      <View style={styles.stats}>
        <Count n={n(c.students)} label="الطلاب" />
        <View style={styles.sep} />
        <Count n={n(c.teachers)} label="المعلمون" />
        <View style={styles.sep} />
        <Count n={n(c.staff)} label="الموظفون" />
      </View>
      <View style={{ flexDirection: ROW, alignItems: 'center', gap: 6, paddingHorizontal: 2 }}>
        <View style={[styles.state, { backgroundColor: props.emisOk ? colors.green : colors.track }]} />
        <T style={{ fontSize: 11.5, color: colors.muted }}>{props.emisOk ? 'متصل بـ EMIS — الأرقام من آخر مزامنة' : 'غير متصل بـ EMIS — سجّل الدخول من صفحة EMIS'}</T>
      </View>

      <View style={styles.grid}>
        <Tile icon="account-school-outline" tone={colors.blue} soft={colors.blueSoft} title="إدارة الطلاب" desc="ملفات الطلاب وتعديلها" onPress={() => props.onGo('students')} />
        <Tile icon="badge-account-horizontal-outline" tone={colors.green} soft={colors.greenSoft} title="إدارة الموظفين" desc="المعلمون والإداريون" onPress={() => props.onGo('staff')} />
        <Tile icon="bank-outline" tone={colors.navy} soft={colors.goldSoft} title="EMIS" desc="النظام الرسمي" onPress={() => props.onGo('emis')} />
        <Tile icon="web" tone={colors.orange} soft={colors.orangeSoft} title="موقع الطلاب" desc="استمارات التسجيل" onPress={() => props.onGo('site')} />
      </View>

      <Pressable onPress={() => props.onGo('archive')} style={({ pressed }) => [styles.wide, pressed && { opacity: 0.8 }]}>
        <View style={[styles.ic, { backgroundColor: colors.goldSoft }]}>
          <Icon name="archive-arrow-down-outline" size={22} color={colors.gold} />
        </View>
        <View style={{ flex: 1 }}>
          <T bold style={{ fontSize: 14.5, color: colors.text }}>
            أرشفة الاستمارات
          </T>
          <T style={{ fontSize: 12, color: colors.muted }}>استمارات EMIS للطلاب والموظفين — PDF و Word</T>
        </View>
        <Icon name="chevron-left" size={20} color={colors.track} />
      </Pressable>

      <Pressable onPress={() => props.onGo('tools')} style={({ pressed }) => [styles.wide, pressed && { opacity: 0.8 }]}>
        <View style={[styles.ic, { backgroundColor: colors.purpleSoft }]}>
          <Icon name="toolbox-outline" size={22} color={colors.purple} />
        </View>
        <View style={{ flex: 1 }}>
          <T bold style={{ fontSize: 14.5, color: colors.text }}>
            الأدوات
          </T>
          <T style={{ fontSize: 12, color: colors.muted }}>السجلات والكشوفات والإحصاء</T>
        </View>
        <Icon name="chevron-left" size={20} color={colors.track} />
      </Pressable>
    </ScrollView>
  );
}

function Count(props: { n: string; label: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center' }}>
      <T bold style={{ fontSize: 24, color: colors.text }}>
        {props.n}
      </T>
      <T style={{ fontSize: 12, color: colors.muted }}>{props.label}</T>
    </View>
  );
}

function Tile(props: { icon: IconName; tone: string; soft: string; title: string; desc: string; onPress: () => void }) {
  return (
    <Pressable onPress={props.onPress} style={({ pressed }) => [styles.tile, pressed && { opacity: 0.8 }]}>
      <View style={[styles.ic, { backgroundColor: props.soft }]}>
        <Icon name={props.icon} size={24} color={props.tone} />
      </View>
      <View style={{ gap: 1 }}>
        <T bold style={{ fontSize: 15, color: colors.text }}>
          {props.title}
        </T>
        <T style={{ fontSize: 11.5, color: colors.muted }} numberOfLines={1}>
          {props.desc}
        </T>
      </View>
    </Pressable>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    welcome: { flexDirection: ROW, alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, padding: 14 },
    school: { flexDirection: ROW, alignItems: 'center', gap: 5, alignSelf: 'flex-start', marginTop: 6, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 7, backgroundColor: colors.bg, maxWidth: '100%' },
    gear: { width: 44, height: 44, borderRadius: 12, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
    dot: { position: 'absolute', top: 8, right: 8, width: 9, height: 9, borderRadius: 5, backgroundColor: colors.red },
    stats: { flexDirection: ROW, alignItems: 'center', backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, paddingVertical: 14 },
    sep: { width: 1, alignSelf: 'stretch', backgroundColor: colors.border },
    state: { width: 8, height: 8, borderRadius: 4 },
    grid: { flexDirection: ROW, flexWrap: 'wrap', gap: 10 },
    tile: { width: '46%', flexGrow: 1, gap: 14, backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, padding: 14, minHeight: 128, justifyContent: 'space-between' },
    ic: { width: 46, height: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
    wide: { flexDirection: ROW, alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, padding: 12 },
  }),
);
