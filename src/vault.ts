/* (v8.73) تشفير بيانات الطلاب المحفوظة في الهاتف.
   - مفتاح AES-256 عشوائي يُنشأ أول مرة ويُحفظ في Keystore الهاتف (expo-secure-store)،
     فلا يمكن قراءته من ملفات التطبيق ولا من النسخ الاحتياطي.
   - كل قيمة تُشفَّر AES-GCM (تشفير + كشف أي تلاعب) وتُحفظ بالشكل: enc1:<base64>
   - القيم القديمة غير المشفرة تُقرأ كما هي ثم تُعاد كتابتها مشفّرة تلقائياً.
   - الإعدادات وسجل الأخطاء والسكربت تبقى بلا تشفير (لا بيانات طلاب فيها). */
import RawStorage from '@react-native-async-storage/async-storage';
import { AESEncryptionKey, AESSealedData, aesDecryptAsync, aesEncryptAsync } from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';

const KEY_NAME = 'emis_data_key_v1';
const PREFIX = 'enc1:';
const PLAIN = new Set(['app_settings_v1', 'app_crash_log_v1', 'ota_script_v1', 'app_form_style_v2', 'app_qeed_style_v1']);

let keyP: Promise<AESEncryptionKey | null> | null = null;
function getKey(): Promise<AESEncryptionKey | null> {
  if (!keyP)
    keyP = (async () => {
      try {
        const saved = await SecureStore.getItemAsync(KEY_NAME);
        let k: AESEncryptionKey;
        if (saved) k = await AESEncryptionKey.import(saved, 'base64');
        else {
          k = await AESEncryptionKey.generate();
          await SecureStore.setItemAsync(KEY_NAME, await k.encoded('base64'));
          // تأكد أن المفتاح حُفظ فعلاً قبل استعماله (وإلا تضيع البيانات المشفرة به)
          if ((await SecureStore.getItemAsync(KEY_NAME)) !== (await k.encoded('base64'))) return null;
        }
        // فحص ذاتي: تشفير ثم فك نص عربي؛ إن فشل لا نشفّر شيئاً في هذا الهاتف (البيانات تبقى كما هي)
        const probe = 'فحص ✓ 123 😀';
        if (!FAST) return k; // فك المحفوظ القديم فقط، بلا تشفير جديد
        const sealed = await aesEncryptAsync(textToB64(probe), k);
        const back = (await aesDecryptAsync(AESSealedData.fromCombined(await sealed.combined('base64')), k, { output: 'base64' })) as string;
        if (b64ToText(back) !== probe) return null;
        return k;
      } catch {
        keyP = null; // نحاول مرة أخرى في الاستدعاء التالي
        return null;
      }
    })();
  return keyP;
}

// UTF-8 (النصوص العربية) ↔ بايتات
export function utf8Encode(s: string): Uint8Array {
  const TE = (globalThis as { TextEncoder?: new () => { encode: (s: string) => Uint8Array } }).TextEncoder;
  if (TE) return new TE().encode(s);
  const out: number[] = [];
  for (let i = 0; i < s.length; i++) {
    let c = s.charCodeAt(i);
    if (c >= 0xd800 && c < 0xdc00 && i + 1 < s.length) {
      const d = s.charCodeAt(i + 1);
      if (d >= 0xdc00 && d < 0xe000) {
        c = 0x10000 + ((c - 0xd800) << 10) + (d - 0xdc00);
        i++;
      }
    }
    if (c < 0x80) out.push(c);
    else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
    else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
  }
  return Uint8Array.from(out);
}
export function utf8Decode(b: Uint8Array): string {
  const TD = (globalThis as { TextDecoder?: new () => { decode: (b: Uint8Array) => string } }).TextDecoder;
  if (TD) return new TD().decode(b);
  let s = '';
  const parts: string[] = [];
  for (let i = 0; i < b.length; ) {
    const c = b[i++];
    let cp = c;
    if (c >= 0xf0) cp = ((c & 7) << 18) | ((b[i++] & 63) << 12) | ((b[i++] & 63) << 6) | (b[i++] & 63);
    else if (c >= 0xe0) cp = ((c & 15) << 12) | ((b[i++] & 63) << 6) | (b[i++] & 63);
    else if (c >= 0xc0) cp = ((c & 31) << 6) | (b[i++] & 63);
    s += String.fromCodePoint(cp);
    if (s.length > 8192) {
      parts.push(s);
      s = '';
    }
  }
  parts.push(s);
  return parts.join('');
}

/* (v8.76) التحويل نص ↔ UTF-8 بدوال المحرّك الأصلية (سريعة جداً) بدل حلقة JavaScript حرفاً حرفاً،
   التي كانت تجمّد التطبيق ثوانيَ مع البيانات الكبيرة على الهاتف. النتيجة نفس البايتات (متوافقة مع المحفوظ) */
type G = { btoa?: (s: string) => string; atob?: (s: string) => string; escape?: (s: string) => string; unescape?: (s: string) => string };
const g = globalThis as unknown as G;
const FAST = typeof g.btoa === 'function' && typeof g.atob === 'function' && typeof g.escape === 'function' && typeof g.unescape === 'function';
const textToB64 = (t: string) => g.btoa!(g.unescape!(encodeURIComponent(t)));
const b64ToText = (b: string) => decodeURIComponent(g.escape!(g.atob!(b)));

/** نص ← نص مشفّر. إن تعذّر التشفير (هاتف بلا Keystore) يُرجع النص كما هو */
export async function seal(text: string): Promise<string> {
  const key = await getKey();
  if (!key || !FAST) return text; // بدون الدوال السريعة لا نشفّر (أفضل من تجميد التطبيق)
  try {
    const sealed = await aesEncryptAsync(textToB64(text), key);
    return PREFIX + (await sealed.combined('base64'));
  } catch {
    return text;
  }
}

/** نص مشفّر ← النص الأصلي. القيم القديمة غير المشفرة تُرجع كما هي.
    null = لا يمكن فكّها (المفتاح تغيّر) فتُعامل كأنها غير موجودة */
export async function open(v: string | null): Promise<string | null> {
  if (v == null || !v.startsWith(PREFIX)) return v;
  const key = await getKey();
  if (!key) return null;
  try {
    const sealed = AESSealedData.fromCombined(v.slice(PREFIX.length));
    if (FAST) return b64ToText((await aesDecryptAsync(sealed, key, { output: 'base64' })) as string);
    return utf8Decode((await aesDecryptAsync(sealed, key)) as Uint8Array);
  } catch {
    return null;
  }
}

const isPlain = (k: string) => PLAIN.has(k);

// (v8.76) آخر قيمة كُتبت لكل مفتاح: لا تُعاد كتابة (ولا تشفير) قيمة لم تتغير
const lastWritten = new Map<string, string>();

/** بديل AsyncStorage بنفس الشكل: يشفّر عند الكتابة ويفكّ عند القراءة */
const SecureStorage = {
  async getItem(k: string): Promise<string | null> {
    const raw = await RawStorage.getItem(k);
    if (isPlain(k) || raw == null) return raw;
    if (!raw.startsWith(PREFIX)) {
      // قيمة قديمة غير مشفّرة: تُعاد كتابتها مشفّرة
      seal(raw)
        .then(s => (s !== raw ? RawStorage.setItem(k, s) : undefined))
        .catch(() => {});
      return raw;
    }
    return open(raw);
  },
  async setItem(k: string, v: string): Promise<void> {
    if (lastWritten.get(k) === v) return;
    lastWritten.set(k, v);
    try {
      await RawStorage.setItem(k, isPlain(k) ? v : await seal(v));
    } catch (e) {
      lastWritten.delete(k);
      throw e;
    }
  },
  removeItem(k: string): Promise<void> {
    lastWritten.delete(k);
    return RawStorage.removeItem(k);
  },
  async multiGet(keys: readonly string[]): Promise<[string, string | null][]> {
    return Promise.all(keys.map(async k => [k, await SecureStorage.getItem(k)] as [string, string | null]));
  },
};
export default SecureStorage;

/** تحضير المفتاح مبكراً حتى لا تتأخر أول قراءة */
export function warmVault() {
  getKey().catch(() => {});
}
