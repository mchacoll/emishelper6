/* (v8.71) شبكة أمان: أي خطأ في شاشة لا يُغلق التطبيق.
   - خطأ أثناء رسم شاشة ← رسالة «حدث خطأ» مع «متابعة» (يُعاد رسم التطبيق) و«نسخ التفاصيل»
   - خطأ في زر أو رسالة من EMIS ← تنبيه بدل الخروج
   التفاصيل تُحفظ في الهاتف فقط (رسالة الخطأ ومكانه في الكود، بدون بيانات طلاب) */
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Clipboard from 'expo-clipboard';
import { Component, type ReactNode } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

export const K_CRASH = 'app_crash_log_v1';
type Entry = { t: number; where: string; msg: string; stack: string };

const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n) + '…' : s);
export async function logCrash(where: string, e: unknown) {
  const err = e as { message?: string; stack?: string };
  const entry: Entry = { t: Date.now(), where, msg: clip(String(err?.message || e), 300), stack: clip(String(err?.stack || ''), 1500) };
  try {
    const old: Entry[] = JSON.parse((await AsyncStorage.getItem(K_CRASH)) || '[]');
    await AsyncStorage.setItem(K_CRASH, JSON.stringify([entry, ...old].slice(0, 10)));
  } catch {
    /* ignore */
  }
  return entry;
}
export async function crashReport(version: string): Promise<string> {
  let list: Entry[] = [];
  try {
    list = JSON.parse((await AsyncStorage.getItem(K_CRASH)) || '[]');
  } catch {
    /* ignore */
  }
  if (!list.length) return '';
  return [`بوابة EMIS ${version} — آخر الأخطاء`, ...list.map(x => `\n[${new Date(x.t).toLocaleString('en-GB')}] ${x.where}\n${x.msg}\n${x.stack}`)].join('\n');
}

/** أخطاء الأزرار والرسائل (خارج الرسم): تُسجَّل ويظهر تنبيه بدل إغلاق التطبيق */
let installed = false;
export function installGlobalHandler() {
  if (installed) return;
  installed = true;
  const EU = (globalThis as unknown as { ErrorUtils?: { getGlobalHandler: () => (e: unknown, f?: boolean) => void; setGlobalHandler: (h: (e: unknown, f?: boolean) => void) => void } }).ErrorUtils;
  if (!EU) return;
  const prev = EU.getGlobalHandler();
  let ready = false;
  setTimeout(() => (ready = true), 4000);
  let lastAlert = 0;
  EU.setGlobalHandler((e, fatal) => {
    logCrash(fatal ? 'fatal' : 'error', e);
    // أثناء بدء التشغيل يبقى السلوك الأصلي (لا يمكن المتابعة بدون التطبيق)
    if (!ready) return prev(e, fatal);
    if (Date.now() - lastAlert > 5000) {
      lastAlert = Date.now();
      const err = e as { message?: string; stack?: string };
      Alert.alert('حدث خطأ', 'لم تكتمل العملية الأخيرة، لكن التطبيق مستمر. إن تكرر الخطأ انسخ التفاصيل وأرسلها للمطوّر.', [
        { text: 'نسخ التفاصيل', onPress: () => Clipboard.setStringAsync(`${err?.message || e}\n${clip(String(err?.stack || ''), 1200)}`).catch(() => {}) },
        { text: 'متابعة', style: 'cancel' },
      ]);
    }
  });
}

export class SafeBoundary extends Component<{ children: ReactNode }, { err: Entry | null; key: number }> {
  state = { err: null as Entry | null, key: 0 };
  static getDerivedStateFromError(e: unknown) {
    const err = e as { message?: string; stack?: string };
    return { err: { t: Date.now(), where: 'render', msg: String(err?.message || e), stack: String(err?.stack || '') } };
  }
  componentDidCatch(e: unknown, info: { componentStack?: string | null }) {
    logCrash('render', { message: (e as Error)?.message || String(e), stack: `${(e as Error)?.stack || ''}\n${info?.componentStack || ''}` });
  }
  render() {
    const { err, key } = this.state;
    if (!err) return <View key={key} style={{ flex: 1 }}>{this.props.children}</View>;
    return (
      <View style={st.wrap}>
        <Text style={st.icon}>⚠️</Text>
        <Text style={st.title}>حدث خطأ في هذه الشاشة</Text>
        <Text style={st.sub}>بياناتك محفوظة. اضغط «متابعة» للرجوع إلى التطبيق.</Text>
        <Pressable onPress={() => this.setState(s => ({ err: null, key: s.key + 1 }))} style={st.btn}>
          <Text style={st.btnT}>متابعة</Text>
        </Pressable>
        <Pressable
          onPress={() => {
            Clipboard.setStringAsync(`${err.msg}\n${clip(err.stack, 1200)}`).catch(() => {});
            Alert.alert('نُسخت التفاصيل', 'أرسلها للمطوّر إن تكرر الخطأ.');
          }}
          style={[st.btn, st.btn2]}
        >
          <Text style={[st.btnT, { color: '#4F46E5' }]}>نسخ تفاصيل الخطأ</Text>
        </Pressable>
      </View>
    );
  }
}

const st = StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, backgroundColor: '#F6F5FB', gap: 10 },
  icon: { fontSize: 44 },
  title: { fontSize: 19, fontWeight: '700', color: '#1E1B3A', textAlign: 'center' },
  sub: { fontSize: 14, color: '#7C7896', textAlign: 'center', marginBottom: 10 },
  btn: { alignSelf: 'stretch', backgroundColor: '#4F46E5', borderRadius: 16, paddingVertical: 14, alignItems: 'center' },
  btn2: { backgroundColor: '#EEF0FF' },
  btnT: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
