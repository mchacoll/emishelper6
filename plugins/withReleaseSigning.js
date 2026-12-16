// (v8.72) توقيع نسخة الإصدار بمفتاح خاص بالمشروع بدل المفتاح التجريبي العام.
// المفتاح نفسه لا يوجد في الكود: يُكتب أثناء البناء من أسرار GitHub (Secrets)
// إلى android/app/release.keystore، وكلمة المرور تُقرأ من متغيرات البيئة فقط.
const { withAppBuildGradle } = require('expo/config-plugins');

const SIGNING = `
        // [release-signing]
        release {
            storeFile file('release.keystore')
            storePassword System.getenv('EMIS_KEYSTORE_PASSWORD')
            keyAlias System.getenv('EMIS_KEY_ALIAS')
            keyPassword System.getenv('EMIS_KEYSTORE_PASSWORD')
        }`;

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, cfg => {
    let src = cfg.modResults.contents;
    if (src.includes('[release-signing]')) return cfg;
    // أضف إعداد التوقيع داخل signingConfigs { ... }
    const sc = src.replace(/signingConfigs\s*\{/, m => m + SIGNING);
    if (sc === src) throw new Error('withReleaseSigning: signingConfigs block not found');
    src = sc;
    // داخل buildTypes.release: استبدل توقيع debug بتوقيع release
    const i = src.search(/buildTypes\s*\{/);
    const j = src.indexOf('release {', i);
    const k = src.indexOf('signingConfig signingConfigs.debug', j);
    if (i < 0 || j < 0 || k < 0) throw new Error('withReleaseSigning: release buildType signing not found');
    src = src.slice(0, k) + 'signingConfig signingConfigs.release' + src.slice(k + 'signingConfig signingConfigs.debug'.length);
    cfg.modResults.contents = src;
    return cfg;
  });
};
