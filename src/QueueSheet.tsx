/* (v8.77) طابور الإرسال إلى EMIS: التعديلات تُحفظ في الهاتف فوراً وتُرسل في الخلفية شخصاً شخصاً.
   هنا تظهر الحالة: بانتظار الإرسال / يُرسل الآن / لم يُرسل (مع السبب) — مع «إعادة المحاولة» و«حذف» */
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { colors, ROW } from './theme';
import { Icon, T } from './ui';

export type QueueItem = {
  qid: string;
  kind: 'staff' | 'student';
  id: number;
  name: string;
  changes: Record<string, string | boolean>;
  lines: { label: string; from: string; to: string }[];
  image?: string;
  t: number;
  tries: number;
  st: 'wait' | 'send' | 'err';
  error?: string;
};

export function QueueSheet(props: { visible: boolean; items: QueueItem[]; onClose: () => void; onRetry: (qid?: string) => void; onRemove: (qid: string) => void }) {
  const errs = props.items.filter(x => x.st === 'err').length;
  return (
    <Modal visible={props.visible} transparent animationType="slide" onRequestClose={props.onClose}>
      <Pressable style={st.dim} onPress={props.onClose} />
      <View style={st.sheet}>
        <View style={st.handle} />
        <View style={{ flexDirection: ROW, alignItems: 'center', gap: 8, marginBottom: 4 }}>
          <T bold style={{ fontSize: 18, color: colors.text, flex: 1 }}>
            طابور الإرسال إلى EMIS
          </T>
          {errs ? (
            <Pressable onPress={() => props.onRetry()} style={st.retryAll}>
              <T bold style={{ color: '#fff', fontSize: 13 }}>
                إعادة الكل
              </T>
            </Pressable>
          ) : null}
        </View>
        <T style={{ color: colors.muted, fontSize: 12.5, marginBottom: 10 }}>تُرسل التعديلات واحداً واحداً في الخلفية — يمكنك متابعة عملك</T>
        <ScrollView style={{ maxHeight: 460 }} contentContainerStyle={{ gap: 8, paddingBottom: 10 }}>
          {!props.items.length ? (
            <T style={{ color: colors.muted, textAlign: 'center', padding: 20 }}>✓ كل التعديلات أُرسلت</T>
          ) : (
            props.items.map(x => (
              <View key={x.qid} style={[st.item, x.st === 'err' && { borderColor: colors.red, backgroundColor: colors.redSoft }]}>
                <View style={{ flexDirection: ROW, alignItems: 'center', gap: 8 }}>
                  {x.st === 'send' ? <ActivityIndicator size="small" color={colors.navy} /> : <Icon name={x.st === 'err' ? 'alert-circle' : 'clock-outline'} size={18} color={x.st === 'err' ? colors.red : colors.muted} />}
                  <T bold style={{ flex: 1, fontSize: 14.5, color: colors.text }} numberOfLines={1}>
                    {x.name}
                  </T>
                  <T style={{ fontSize: 11.5, color: x.st === 'err' ? colors.red : colors.muted }}>{x.st === 'send' ? 'يُرسل الآن…' : x.st === 'err' ? 'لم يُرسل' : 'بانتظار الإرسال'}</T>
                </View>
                {x.lines.slice(0, 4).map((l, i) => (
                  <T key={i} style={{ fontSize: 12, color: colors.muted }} numberOfLines={1}>
                    {l.label}: {l.from} ← {l.to}
                  </T>
                ))}
                {x.lines.length > 4 ? <T style={{ fontSize: 12, color: colors.muted }}>+{x.lines.length - 4} أخرى</T> : null}
                {x.image ? <T style={{ fontSize: 12, color: colors.muted }}>+ صورة جديدة</T> : null}
                {x.st === 'err' ? (
                  <>
                    <T style={{ fontSize: 12.5, color: colors.red }}>{x.error || 'فشل الإرسال'}</T>
                    <View style={{ flexDirection: ROW, gap: 16, marginTop: 4 }}>
                      <Pressable onPress={() => props.onRetry(x.qid)} hitSlop={8}>
                        <T bold style={{ color: colors.navy, fontSize: 13.5 }}>
                          إعادة المحاولة
                        </T>
                      </Pressable>
                      <Pressable onPress={() => props.onRemove(x.qid)} hitSlop={8}>
                        <T bold style={{ color: colors.red, fontSize: 13.5 }}>
                          حذف التعديل
                        </T>
                      </Pressable>
                    </View>
                  </>
                ) : null}
              </View>
            ))
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}

const st = StyleSheet.create({
  dim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' },
  sheet: { backgroundColor: colors.bg, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 18, paddingBottom: 28 },
  handle: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: colors.border, marginBottom: 12 },
  item: { backgroundColor: colors.card, borderRadius: 14, padding: 12, gap: 4, borderWidth: 1, borderColor: colors.border },
  retryAll: { backgroundColor: colors.navy, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 7 },
});
