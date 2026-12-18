import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as FileSystem from 'expo-file-system/legacy';
import * as IntentLauncher from 'expo-intent-launcher';

import { IS_PUBLIC } from './edition';
import { USERSCRIPT_SOURCE } from './userscript.generated';

/**
 * التحديث من داخل التطبيق:
 *  - كل بناء ينشر «إصداراً» عاماً على GitHub فيه: emishelper.apk + version.json + emis-helper.user.js
 *  - التطبيق يقرأ version.json: إن كان هناك APK أحدث يعرض «تحديث جديد» ويثبّته بضغطة
 *  - وإن كان السكربت أحدث فقط، يُنزَّل ويُستخدم فوراً بدون إعادة تثبيت التطبيق
 *  - (v8.19) ملف APK لكل نوع معالج (أصغر بكثير من الشامل)، والإصدار الذي يغيّر السكربت فقط
 *    لا يبني APK جديداً أصلاً (التحديث بضع مئات من الكيلوبايت)
 */
const REPO = 'mchacoll/emishelper6';
// (v8.92) مستودع عام فيه ملفات التحديث وحدها (بلا كود)، ليبقى مستودع الكود خاصاً.
// المستودع القديم احتياط فقط ما دام عاماً (للانتقال).
export const UPDATES_REPO = 'mchacoll/emishelper-updates';
const NEW_BASE = `https://github.com/${UPDATES_REPO}/releases/latest/download/`;
const OLD_BASE = `https://github.com/${REPO}/releases/latest/download/`;
const CHANNEL = `https://github.com/${UPDATES_REPO}/releases/download/channel/`;
/** صفحة «نشر التحديث للجميع» (للمالك) */
export const PROMOTE_URL = `https://github.com/${REPO}/actions/workflows/promote.yml`;
// مصدر ملفات التحديث الحالي (يتغيّر حسب المكان الذي وُجد فيه آخر version.json)
let BASE = NEW_BASE;
const K_OTA = 'ota_script_v1';
// قناة التحديث لكل نسخة: «مُعين EMIS» حزمة مستقلّة بملفات تحديث خاصّة بها،
// فلا يختلط تحديثها بتحديث «بوابة EMIS» رغم نشرهما في نفس الإصدار.
const PREFIX = IS_PUBLIC ? 'moein' : 'emishelper';
const MANIFEST = IS_PUBLIC ? 'version.moein.json' : 'version.json';
const MANIFEST_BETA = IS_PUBLIC ? 'version.moein.beta.json' : 'version.beta.json';

export type Manifest = {
  version: string; // إصدار التطبيق (للعرض)
  versionCode: number; // رقم البناء
  scriptVersion: string;
  scriptMinBuild: number; // أقل رقم بناء للتطبيق يعمل معه هذا السكربت
  apkSizes?: Record<string, number>; // حجم كل ملف APK بالبايت
  notes: string[];
  base?: string; // (v8.92) مجلد ملفات هذا الإصدار (لبناء المالك التجريبي)
  tag?: string;
  beta?: boolean; // بناء يصل هاتف المالك وحده حتى يُنشر للجميع
};

export const installedBuild = (): number => {
  const c = Constants.expoConfig as { android?: { versionCode?: number } } | null;
  return Number(c?.android?.versionCode || 0);
};
export const installedVersion = (): string => String(Constants.expoConfig?.version || '');

const versionOf = (src: string) => (src.match(/@version\s+([\d.]+)/) || [])[1] || '0';
export const EMBEDDED_SCRIPT_VERSION = versionOf(USERSCRIPT_SOURCE);

/** مقارنة أرقام الإصدار 7.7.1 > 7.7.0 */
export function newer(a: string, b: string): boolean {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const x = pa[i] || 0;
    const y = pb[i] || 0;
    if (x !== y) return x > y;
  }
  return false;
}

async function getManifest(dir: string, name: string): Promise<Manifest | null> {
  try {
    const r = await fetch(dir + name + '?t=' + Date.now(), { headers: { 'Cache-Control': 'no-cache' } });
    if (!r.ok) return null;
    const m = await r.json();
    if (!m || typeof m.versionCode !== 'number') return null;
    return { notes: [], scriptMinBuild: 0, ...m, base: m.base || dir };
  } catch {
    return null;
  }
}
const better = (a: Manifest | null, b: Manifest | null) =>
  !a ? b : !b ? a : b.versionCode > a.versionCode || (b.versionCode === a.versionCode && newer(b.scriptVersion, a.scriptVersion)) ? b : a;

/** (v8.92) آخر إصدار: المستودع الجديد ثم القديم، وللمالك أيضاً البناء التجريبي إن كان أحدث */
export async function fetchManifest(owner = false): Promise<Manifest | null> {
  const [nw, old, beta] = await Promise.all([
    getManifest(NEW_BASE, MANIFEST),
    getManifest(OLD_BASE, MANIFEST),
    owner ? getManifest(CHANNEL, MANIFEST_BETA) : Promise.resolve(null),
  ]);
  let m = better(nw, old);
  if (beta && better(m, beta) === beta && beta !== m) m = { ...beta, beta: true };
  if (m?.base) BASE = m.base;
  return m;
}

/** السكربت المستخدم: آخر سكربت نُزّل (إن كان أحدث من المدمج في التطبيق) */
export async function loadScript(): Promise<{ source: string; version: string }> {
  try {
    const raw = await AsyncStorage.getItem(K_OTA);
    if (raw) {
      const o = JSON.parse(raw);
      if (o && typeof o.source === 'string' && newer(o.version, EMBEDDED_SCRIPT_VERSION) && installedBuild() >= (o.minBuild || 0)) {
        return { source: o.source, version: o.version };
      }
    }
  } catch {
    /* ignore */
  }
  return { source: USERSCRIPT_SOURCE, version: EMBEDDED_SCRIPT_VERSION };
}

/** تنزيل سكربت أحدث إن وُجد. يعيد الإصدار الجديد أو null */
export async function updateScript(m: Manifest, currentVersion: string): Promise<{ source: string; version: string } | null> {
  if (!newer(m.scriptVersion, currentVersion) || installedBuild() < (m.scriptMinBuild || 0)) return null;
  try {
    const r = await fetch(BASE + 'emis-helper.user.js?t=' + Date.now());
    if (!r.ok) return null;
    const source = await r.text();
    // تحقق بسيط أنه سكربت المساعد فعلاً وكاملاً
    if (!source.includes('// ==UserScript==') || !source.includes('startEmis') || versionOf(source) !== m.scriptVersion) return null;
    await AsyncStorage.setItem(K_OTA, JSON.stringify({ source, version: m.scriptVersion, minBuild: m.scriptMinBuild || 0 }));
    return { source, version: m.scriptVersion };
  } catch {
    return null;
  }
}

const UNIVERSAL = `${PREFIX}.apk`;
/** ملف APK المناسب لمعالج هذا الهاتف */
export function apkName(): string {
  const abis = Device.supportedCpuArchitectures || [];
  if (abis.includes('arm64-v8a')) return `${PREFIX}-arm64-v8a.apk`;
  if (abis.includes('armeabi-v7a')) return `${PREFIX}-armeabi-v7a.apk`;
  return UNIVERSAL;
}
/** حجم التنزيل بالميغابايت (إن عُرف) */
export function updateSizeMB(m: Manifest | null): string {
  const sz = m?.apkSizes?.[apkName()] || m?.apkSizes?.[UNIVERSAL];
  return sz ? (sz / 1048576).toFixed(1) : '';
}

/** (v8.28) مشاركة التطبيق: رابط التحميل، أو ملف APK الشامل (يعمل على كل الهواتف) */
export const APK_LINK = NEW_BASE + UNIVERSAL;
export async function downloadApkForShare(onProgress: (p: number) => void): Promise<string> {
  const dest = (FileSystem.cacheDirectory || '') + 'EMIS-Gateway.apk';
  try {
    await FileSystem.deleteAsync(dest, { idempotent: true });
  } catch {
    /* ignore */
  }
  const res = await FileSystem.createDownloadResumable(BASE === NEW_BASE || BASE === OLD_BASE ? BASE + UNIVERSAL : APK_LINK, dest, {}, d => {
    if (d.totalBytesExpectedToWrite > 0) onProgress(d.totalBytesWritten / d.totalBytesExpectedToWrite);
  }).downloadAsync();
  if (!res || res.status !== 200) throw new Error('فشل التنزيل (' + (res ? res.status : '?') + ')');
  return res.uri;
}

/** تنزيل APK الجديد ثم فتح شاشة التثبيت */
export async function downloadAndInstall(onProgress: (p: number) => void): Promise<void> {
  const dest = (FileSystem.cacheDirectory || '') + 'emishelper-update.apk';
  try {
    await FileSystem.deleteAsync(dest, { idempotent: true });
  } catch {
    /* ignore */
  }
  const get = (name: string) =>
    FileSystem.createDownloadResumable(BASE + name, dest, {}, d => {
      if (d.totalBytesExpectedToWrite > 0) onProgress(d.totalBytesWritten / d.totalBytesExpectedToWrite);
    }).downloadAsync();
  const name = apkName();
  let res = await get(name);
  // إصدار قديم بلا ملف لهذا المعالج: الملف الشامل
  if (name !== UNIVERSAL && (!res || res.status !== 200)) res = await get(UNIVERSAL);
  if (!res || res.status !== 200) throw new Error('فشل التنزيل (' + (res ? res.status : '?') + ')');
  const uri = await FileSystem.getContentUriAsync(res.uri);
  await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
    data: uri,
    type: 'application/vnd.android.package-archive',
    flags: 0x00000001 | 0x10000000, // GRANT_READ_URI_PERMISSION | NEW_TASK
  });
}
