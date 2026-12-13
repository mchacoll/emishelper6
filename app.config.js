// نسختان من نفس الكود عبر مفتاح APP_EDITION:
//   (غير محدّد | app) → «بوابة EMIS»  : التطبيق الكامل (موقع الطلاب + EMIS + الاستمارات)
//   public            → «مُعين EMIS»  : EMIS فقط، للعامة (بلا موقع/استمارات/مدارس)، باسم وحزمة وشعار مختلف
// رقم البناء يأتي من GitHub Actions (BUILD_NUMBER) ليزداد مع كل نسخة، فيعرف التطبيق أن هناك تحديثاً.
const EDITION = String(process.env.APP_EDITION || 'app').toLowerCase();
const IS_PUBLIC = EDITION === 'public';
const MOEIN_ID = 'com.emishelper.moein';

module.exports = ({ config }) => ({
  ...config,
  name: IS_PUBLIC ? 'مُعين EMIS' : config.name,
  icon: IS_PUBLIC ? './assets/moein-icon.png' : config.icon,
  backgroundColor: IS_PUBLIC ? '#15222F' : config.backgroundColor,
  splash: IS_PUBLIC
    ? { ...config.splash, image: './assets/moein-splash.png', backgroundColor: '#213141' }
    : config.splash,
  extra: { ...(config.extra || {}), edition: EDITION },
  android: {
    ...config.android,
    package: IS_PUBLIC ? MOEIN_ID : config.android.package,
    versionCode: Number(process.env.BUILD_NUMBER || config.android.versionCode),
    adaptiveIcon: IS_PUBLIC
      ? {
          ...config.android.adaptiveIcon,
          backgroundColor: '#213141',
          foregroundImage: './assets/moein-icon-foreground.png',
          backgroundImage: './assets/moein-icon-background.png',
          monochromeImage: './assets/moein-icon-monochrome.png',
        }
      : config.android.adaptiveIcon,
  },
  ios: {
    ...config.ios,
    bundleIdentifier: IS_PUBLIC ? MOEIN_ID : config.ios.bundleIdentifier,
  },
});
