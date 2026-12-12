import { I18nManager } from 'react-native';

/* (v8.24) وضع النهار والليل: ألوان كل الشاشات تُقرأ من اللوحة الحالية،
   فيتغيّر المظهر فوراً بدون إعادة تحميل صفحات الموقع و EMIS */

export type ThemeName = 'light' | 'dark';

// (v8.58) ألوان جديدة: أخضر زيتي داكن مع لون رملي، وخلفية ورقية هادئة
const LIGHT = {
  header: '#1E3B36', // شريط العنوان
  headerLine: '#B98A3E', // الخط تحت الشريط
  navy: '#24635A', // اللون الأساسي (أزرار، روابط، أيقونات)
  navyDark: '#132B27', // نص فوق اللون الرملي
  navySoft: '#327568',
  gold: '#C9994A',
  goldSoft: '#F5EEE0',
  bg: '#F4F3EF',
  card: '#FFFFFF',
  border: '#E2DFD6',
  text: '#1D2422',
  muted: '#6A716D',
  green: '#2E7D4F',
  greenSoft: '#E4F1E8',
  red: '#B53A2E',
  redSoft: '#F8E6E3',
  purple: '#6E5596',
  purpleSoft: '#EEE9F4',
  blue: '#2F6390',
  blueSoft: '#E5EDF4',
  orange: '#C0702A',
  orangeSoft: '#F9ECDD',
  track: '#CDC9BF',
  shadow: '#1E3B36',
};

const DARK: typeof LIGHT = {
  header: '#101917',
  headerLine: '#B98A3E',
  navy: '#62B3A4',
  navyDark: '#0F1A18',
  navySoft: '#4A9A8B',
  gold: '#D2A456',
  goldSoft: '#2B2518',
  bg: '#121816',
  card: '#1A2320',
  border: '#28342F',
  text: '#E6ECE9',
  muted: '#93A29C',
  green: '#4DBA7E',
  greenSoft: '#14281D',
  red: '#EE7A6A',
  redSoft: '#331C19',
  purple: '#A992D0',
  purpleSoft: '#251F30',
  blue: '#6DA7D8',
  blueSoft: '#192836',
  orange: '#E59E5B',
  orangeSoft: '#32241A',
  track: '#36443F',
  shadow: '#000000',
};

let current: ThemeName = 'light';
export const setThemeName = (t: ThemeName) => {
  current = t;
};
export const themeName = () => current;

/** الألوان الحالية (تتبع وضع النهار/الليل) */
export const colors: typeof LIGHT = new Proxy({} as typeof LIGHT, {
  get: (_t, k) => (current === 'dark' ? DARK : LIGHT)[k as keyof typeof LIGHT],
});

/** أنماط تُبنى لكل وضع مرة واحدة: themed(() => StyleSheet.create({...})) */
export function themed<T extends object>(factory: () => T): T {
  const cache: Partial<Record<ThemeName, T>> = {};
  return new Proxy({} as T, {
    get: (_t, k) => {
      const c = cache[current] ?? (cache[current] = factory());
      return c[k as keyof T];
    },
  });
}

export const fonts = {
  regular: 'Cairo',
  bold: 'Cairo-Bold',
};

/** صف من اليمين إلى اليسار سواء كان النظام RTL أم لا */
export const ROW = I18nManager.isRTL ? 'row' : 'row-reverse';
export const TEXT_START = I18nManager.isRTL ? 'left' : 'right';

export const radius = { sm: 10, md: 14, lg: 20, xl: 26 };

export const shadow = {
  shadowColor: '#1E3B36',
  shadowOpacity: 0.12,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 4 },
  elevation: 6,
};
