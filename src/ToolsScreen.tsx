import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, radius, ROW, themed } from './theme';
import { Card, Icon, IconButton, type IconName, SectionTitle, T } from './ui';

export type ToolKey =
  | 'form6'
  | 'sheet56'
  | 'sheet14'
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

/** (v8.43) شاشة «الأدوات»: كل الأدوات في مكان واحد، مجمّعة */
export function ToolsScreen(props: { visible: boolean; onClose: () => void; onTool: (k: ToolKey) => void; opsCount: number }) {
  const Item = ({ k, icon, title, sub, gold }: { k: ToolKey; icon: IconName; title: string; sub: string; gold?: boolean }) => (
    <Pressable onPress={() => props.onTool(k)} style={({ pressed }) => [styles.item, gold && styles.itemGold, pressed && { opacity: 0.75 }]}>
      <View style={[styles.icon, gold && { backgroundColor: colors.goldSoft }]}>
        <Icon name={icon} size={22} color={gold ? colors.gold : colors.navy} />
      </View>
      <View style={{ flex: 1, gap: 1 }}>
        <T bold style={{ fontSize: 14 }}>{title}</T>
        <T style={{ fontSize: 11.5, color: colors.muted, lineHeight: 17 }}>{sub}</T>
      </View>
      <Icon name="chevron-left" size={20} color={colors.muted} />
    </Pressable>
  );
  return (
    <Modal visible={props.visible} animationType="slide" onRequestClose={props.onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.header }} edges={['top', 'bottom']}>
        <View style={styles.head}>
          <IconButton icon="close" onPress={props.onClose} accessibilityLabel="إغلاق" />
          <T bold style={{ color: '#fff', fontSize: 17, flex: 1 }}>
            الأدوات
          </T>
          <Icon name="toolbox-outline" size={24} color={colors.gold} />
        </View>
        <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ padding: 14, gap: 8, paddingBottom: 30 }}>
          <SectionTitle>الاستمارات الرسمية (Word)</SectionTitle>
          <Card>
            <Item k="form6" gold icon="file-document-edit-outline" title="استمارة السادس الابتدائي — الامتحانات العامة" sub="قائمة التلاميذ المشاركين: الاسم الرباعي، الجنس، الديانة، الجنسية، التولد، اسم الأم" />
            <Item k="sheet56" gold icon="table-edit" title="قوائم درجات الامتحانات الشهرية" sub="الخامس والسادس الابتدائي — لكل شعبة: الأسماء الثلاثية والدرجات فارغة" />
            <Item k="sheet14" gold icon="notebook-edit-outline" title="سجل درجات الصفوف الأولية" sub="الأول إلى الرابع الابتدائي — لكل شعبة: الأسماء الثلاثية وعدد المشتركين" />
          </Card>

          <SectionTitle>المتوسطة والثانوية (Word)</SectionTitle>
          <Card>
            <Item k="qeedAzadi" gold icon="book-account-outline" title="سجل الدرجات — متوسطة ئازادي" sub="صفحة لكل طالب بالشعار: الاسم الرباعي والمواليد من EMIS، ورقم القيد، ورقم الصفحة، مع كشف الاختلاف" />
            <Item k="qeedGeneric" icon="book-open-page-variant-outline" title="سجل الدرجات — المتوسطة والثانوية" sub="نفس السجل لأي متوسطة أو ثانوية، بدون شعار" />
          </Card>

          <SectionTitle>الكشوف والتقارير</SectionTitle>
          <Card>
            <Item k="roster" icon="file-table-box-multiple-outline" title="كشوفات الطلاب" sub="Excel و Word و PDF جاهزة للطباعة" />
            <Item k="stats" icon="chart-box-outline" title="إحصاء المدرسة" sub="لكل صف وشعبة: ذكور وإناث، في الموقع و EMIS" />
            <Item k="auditEmis" icon="card-account-phone-outline" title="كشف الهاتف والبطاقة — EMIS" sub="هاتف أقل من 11 رقماً، بطاقة موحدة أقل من 12، مع التصحيح" />
            <Item k="auditSite" icon="card-account-phone-outline" title="كشف الهاتف والبطاقة — موقع الطلاب" sub="نفس الفحص على استمارات الموقع" />
          </Card>

          <SectionTitle>EMIS</SectionTitle>
          <Card>
            <Item k="compare" icon="scale-balance" title="مقارنة موقع الطلاب مع EMIS" sub="من سُجّل ومن لم يُسجَّل بعد" />
            <Item k="transfer" icon="swap-horizontal" title="نقل طالب إلى صف أو شعبة" sub="يتغيّر في EMIS وفي موقع الطلاب معاً" />
            <Item k="placeFix" icon="map-marker-check" title="تصحيح المكان والمدينة في EMIS" sub="لمدارس «حسب الاستمارة»: التوحيد، الوجدان، ابن بطوطة، ميثم التمار، عطر الورد" />
          </Card>

          <SectionTitle>السجل</SectionTitle>
          <Card>
            <Item k="ops" icon="history" title={`سجل العمليات (${props.opsCount})`} sub="كل إرسال وتعديل وتصحيح ونقل" />
          </Card>
        </ScrollView>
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
}) {
  return (
    <Modal visible={props.visible} transparent animationType="fade" onRequestClose={props.onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <T bold style={{ fontSize: 16 }}>{props.title}</T>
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
    head: { flexDirection: ROW, alignItems: 'center', gap: 8, paddingHorizontal: 10, paddingVertical: 10 },
    item: { flexDirection: ROW, alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border },
    itemGold: {},
    icon: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.blueSoft, alignItems: 'center', justifyContent: 'center' },
    backdrop: { flex: 1, backgroundColor: 'rgba(10,44,66,0.55)', justifyContent: 'center', padding: 22 },
    sheet: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 16, gap: 10 },
    opt: { flexDirection: ROW, alignItems: 'center', gap: 10, padding: 12, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.bg },
    cancel: { alignSelf: 'center', paddingHorizontal: 20, paddingVertical: 8 },
  }),
);
