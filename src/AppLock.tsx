/* (v8.72) قفل البصمة: عند فتح التطبيق، وعند الرجوع إليه بعد 3 دقائق أو أكثر خارجَه،
   يُغطّى التطبيق بشاشة قفل حتى تُستخدم البصمة أو رمز قفل الهاتف.
   التطبيق يبقى يعمل تحت الغطاء (لا تضيع صفحات EMIS المفتوحة). */
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as LocalAuthentication from 'expo-local-authentication';
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Pressable, StyleSheet, Text, View } from 'react-native';

const K_SETTINGS = 'app_settings_v1';
const RELOCK_MS = 3 * 60 * 1000;

async function lockOn(): Promise<boolean> {
  try {
    return !!JSON.parse((await AsyncStorage.getItem(K_SETTINGS)) || '{}').lock;
  } catch {
    return false;
  }
}

/** هل يمكن تشغيل القفل في هذا الهاتف؟ '' = نعم، وإلا سبب المنع */
export async function lockUnavailable(): Promise<string> {
  try {
    if (!(await LocalAuthentication.hasHardwareAsync())) return 'هذا الهاتف لا يدعم البصمة.';
    const level = await LocalAuthentication.getEnrolledLevelAsync();
    if (level === LocalAuthentication.SecurityLevel.NONE) return 'ضع بصمة أو رمز قفل للهاتف من إعدادات الهاتف أولاً.';
    return '';
  } catch {
    return 'تعذّر الوصول إلى البصمة في هذا الهاتف.';
  }
}

export async function authenticate(msg = 'افتح بوابة EMIS'): Promise<boolean> {
  try {
    const r = await LocalAuthentication.authenticateAsync({ promptMessage: msg, cancelLabel: 'إلغاء', disableDeviceFallback: false });
    return r.success;
  } catch {
    return false;
  }
}

export function AppLock({ children }: { children: ReactNode }) {
  // null = لم نعرف بعد (غطاء فارغ لحظي حتى لا تظهر البيانات قبل القراءة)
  const [locked, setLocked] = useState<boolean | null>(null);
  const authing = useRef(false);
  const leftAt = useRef(0);

  const unlock = useCallback(async () => {
    if (authing.current) return;
    authing.current = true;
    const ok = await authenticate();
    // نافذة البصمة/الرمز قد تُخرج التطبيق للخلفية لحظياً؛ لا نحسبها خروجاً
    leftAt.current = 0;
    setTimeout(() => (authing.current = false), 800);
    if (ok) setLocked(false);
  }, []);

  useEffect(() => {
    lockOn().then(on => {
      // إذا تعذّرت البصمة (حُذفت من الهاتف مثلاً) لا نقفل صاحب التطبيق خارجه
      if (!on) return setLocked(false);
      lockUnavailable().then(why => {
        setLocked(!why);
        if (!why) unlock();
      });
    });
    const sub = AppState.addEventListener('change', s => {
      if (authing.current) return;
      if (s === 'background') leftAt.current = Date.now();
      else if (s === 'active' && leftAt.current && Date.now() - leftAt.current >= RELOCK_MS) {
        leftAt.current = 0;
        lockOn().then(async on => {
          if (on && !(await lockUnavailable())) {
            setLocked(true);
            unlock();
          }
        });
      } else if (s === 'active') leftAt.current = 0;
    });
    return () => sub.remove();
  }, [unlock]);

  return (
    <View style={{ flex: 1 }}>
      {children}
      {locked !== false ? (
        <View style={st.cover}>
          {locked ? (
            <>
              <Text style={st.icon}>🔒</Text>
              <Text style={st.title}>بوابة EMIS مقفلة</Text>
              <Text style={st.sub}>استخدم البصمة أو رمز قفل الهاتف</Text>
              <Pressable onPress={unlock} style={({ pressed }) => [st.btn, pressed && { opacity: 0.8 }]}>
                <Text style={st.btnT}>فتح</Text>
              </Pressable>
            </>
          ) : (
            <ActivityIndicator color="#fff" size="large" />
          )}
        </View>
      ) : null}
    </View>
  );
}

const st = StyleSheet.create({
  cover: { ...StyleSheet.absoluteFill, zIndex: 999, elevation: 999, backgroundColor: '#4F46E5', alignItems: 'center', justifyContent: 'center', padding: 30, gap: 10 },
  icon: { fontSize: 54 },
  title: { color: '#fff', fontSize: 21, fontWeight: '700' },
  sub: { color: '#E0E7FF', fontSize: 14, marginBottom: 18 },
  btn: { backgroundColor: '#fff', borderRadius: 16, paddingVertical: 13, paddingHorizontal: 60 },
  btnT: { color: '#4F46E5', fontSize: 17, fontWeight: '700' },
});
