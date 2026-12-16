/* (v8.90) اختيار طلاب سجل الدرجات قبل الإنشاء: نموذج الصفحة (معاينة) + تحديد الكل/إلغاء الكل + إلغاء أي طالب فلا يظهر في الملف، ثم Word أو PDF */
import { ActivityIndicator, FlatList, Modal, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import WebView from 'react-native-webview';

import { colors, radius, ROW, themed } from './theme';
import { Button, Icon, IconButton, T } from './ui';

export type QeedPickItem = { id: number; name: string; room: string; page: number };
export type QeedPickState = { gk: string; rk: string | null; title: string; list: QeedPickItem[]; sel: number[] };

export function QeedPicker(props: {
  pick?: QeedPickState;
  previewHtml: string;
  busy: boolean;
  onToggle: (id: number) => void;
  onAll: () => void;
  onNone: () => void;
  onClose: () => void;
  onMake: (fmt: 'word' | 'pdf') => void;
}) {
  const p = props.pick;
  const sel = new Set(p?.sel || []);
  const n = sel.size;
  const total = p?.list.length || 0;
  return (
    <Modal visible={!!p} animationType="slide" onRequestClose={props.onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.header }} edges={['top', 'bottom']}>
        <View style={styles.head}>
          <IconButton icon="close" onPress={props.onClose} accessibilityLabel="إغلاق" />
          <T bold style={{ color: '#fff', fontSize: 16, flex: 1 }} numberOfLines={1}>
            {p?.title || ''}
          </T>
          <Icon name="account-check-outline" size={24} color={colors.gold} />
        </View>
        <View style={{ flex: 1, backgroundColor: colors.bg }}>
          <View style={styles.sample}>
            {props.previewHtml ? (
              <WebView originWhitelist={['*']} source={{ html: props.previewHtml }} style={{ flex: 1, backgroundColor: '#8a8f98' }} scalesPageToFit={false} />
            ) : (
              <View style={styles.sampleEmpty}>
                <T style={{ color: colors.muted, fontSize: 13 }}>حدّد طالباً واحداً على الأقل ليظهر النموذج</T>
              </View>
            )}
          </View>
          <T style={styles.hint}>النموذج: صفحة أول طالب محدد بالشكل الذي ستخرج به</T>

          <View style={styles.bar}>
            <T bold style={{ flex: 1, fontSize: 13 }}>
              المحدد: {n} من {total}
            </T>
            <Button kind="soft" icon="checkbox-multiple-marked-outline" label="تحديد الكل" onPress={props.onAll} compact disabled={props.busy || n === total} />
            <Button kind="soft" icon="checkbox-multiple-blank-outline" label="إلغاء الكل" onPress={props.onNone} compact disabled={props.busy || !n} />
          </View>

          <FlatList
            data={p?.list || []}
            keyExtractor={i => String(i.id)}
            extraData={p?.sel}
            style={{ flex: 1 }}
            contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 12 }}
            initialNumToRender={20}
            renderItem={({ item, index }) => {
              const on = sel.has(item.id);
              return (
                <Pressable onPress={() => props.onToggle(item.id)} disabled={props.busy} style={[styles.row, !on && { opacity: 0.5 }]}>
                  <Icon name={on ? 'checkbox-marked' : 'checkbox-blank-outline'} size={24} color={on ? colors.navy : colors.muted} />
                  <T style={{ width: 26, fontSize: 12, color: colors.muted }}>{index + 1}</T>
                  <T bold={on} style={[{ flex: 1, fontSize: 13.5 }, !on && { textDecorationLine: 'line-through' }]} numberOfLines={1}>
                    {item.name}
                  </T>
                  <T style={{ fontSize: 12, color: colors.muted }}>{item.room}</T>
                </Pressable>
              );
            }}
          />

          <View style={styles.foot}>
            {props.busy ? (
              <View style={{ flexDirection: ROW, alignItems: 'center', gap: 8, justifyContent: 'center', padding: 6 }}>
                <ActivityIndicator color={colors.navy} />
                <T style={{ fontSize: 13 }}>جارٍ إنشاء الملف…</T>
              </View>
            ) : (
              <View style={{ flexDirection: ROW, gap: 8 }}>
                <Button kind="primary" icon="file-word-outline" label={`Word (${n})`} onPress={() => props.onMake('word')} disabled={!n} style={{ flex: 1 }} />
                <Button kind="gold" icon="file-pdf-box" label={`PDF (${n})`} onPress={() => props.onMake('pdf')} disabled={!n} style={{ flex: 1 }} />
              </View>
            )}
          </View>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    head: { flexDirection: ROW, alignItems: 'center', gap: 8, paddingHorizontal: 10, paddingVertical: 10 },
    sample: { height: 300, backgroundColor: '#8a8f98', borderBottomWidth: 1, borderBottomColor: colors.border },
    sampleEmpty: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    hint: { fontSize: 11, color: colors.muted, paddingHorizontal: 14, paddingTop: 4 },
    bar: { flexDirection: ROW, alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8 },
    row: {
      flexDirection: ROW,
      alignItems: 'center',
      gap: 8,
      paddingVertical: 9,
      paddingHorizontal: 10,
      marginBottom: 6,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.card,
    },
    foot: { padding: 12, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.card },
  }),
);
