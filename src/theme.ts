import { I18nManager } from 'react-native';

/* (v8.24) وضع النهار والليل: ألوان كل الشاشات تُقرأ من اللوحة الحالية،
   فيتغيّر المظهر فوراً بدون إعادة تحميل صفحات الموقع و EMIS */

export type ThemeName = 'light' | 'dark';

// (v8.60) ألوان التصميم «ب»: نيلي مع مرجاني، وخلفية فاتحة
const LIGHT = {
  header: '#4F46E5', // رأس الرئيسية وصفحات الويب
  headerLine: '#7C6CF6',
  navy: '#4F46E5', // اللون الأساسي (أزرار، روابط، أيقونات)
  navyDark: '#1E1B3A',
  navySoft: '#6D63F0',
  gold: '#FF7A59', // اللون الثاني (مرجاني)
  goldSoft: '#FFF0EB',
  bg: '#F6F5FB',
  card: '#FFFFFF',
  border: '#ECEAF4',
  text: '#1E1B3A',
  muted: '#7C7896',
  green: '#14B8A6',
  greenSoft: '#E6FAF7',
  red: '#E5484D',
  redSoft: '#FDECEC',
  purple: '#7C6CF6',
  purpleSoft: '#F0EEFF',
  blue: '#0EA5E9',
  blueSoft: '#E6F6FD',
  orange: '#F59E0B',
  orangeSoft: '#FFF6E3',
  pink: '#EC4899',
  pinkSoft: '#FDECF5',
  indigoSoft: '#EEF0FF',
  track: '#D3D0E2',
  shadow: '#4F46E5',
};

const DARK: typeof LIGHT = {
  header: '#1B1840',
  headerLine: '#7C6CF6',
  navy: '#8B83F7',
  navyDark: '#0F0D24',
  navySoft: '#A39CFA',
  gold: '#FF8F73',
  goldSoft: '#3A2219',
  bg: '#100F1E',
  card: '#1A1830',
  border: '#2A2745',
  text: '#ECEBF7',
  muted: '#9A97B5',
  green: '#2DD4BF',
  greenSoft: '#0F2A28',
  red: '#F87171',
  redSoft: '#3A1A1C',
  purple: '#A99BFF',
  purpleSoft: '#231F45',
  blue: '#38BDF8',
  blueSoft: '#0E2533',
  orange: '#FBBF24',
  orangeSoft: '#33270C',
  pink: '#F472B6',
  pinkSoft: '#3A1530',
  indigoSoft: '#221F48',
  track: '#3A3757',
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

export const radius = { sm: 14, md: 20, lg: 24, xl: 30 };

export const shadow = {
  shadowColor: '#4F46E5',
  shadowOpacity: 0.12,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 4 },
  elevation: 6,
};
