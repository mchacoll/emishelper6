/* (v8.87) إصدار التطبيق: «الكامل» (الخاص) أو «العام» (مُعين EMIS — مربوط بـ EMIS فقط).
   يُضبط وقت البناء عبر app.config.js (extra.edition) من متغيّر البيئة APP_EDITION.
   النسخة العامة تُخفي موقع الطلاب والاستمارات وأسماء المدارس والتنقل التلقائي وكل ما يتعلق بالموقع. */
import Constants from 'expo-constants';

const edition = String(Constants.expoConfig?.extra?.edition || '').toLowerCase();

/** النسخة العامة «مُعين EMIS»: EMIS فقط، بلا موقع الطلاب والاستمارات. */
export const IS_PUBLIC = edition === 'public';

/** اسم التطبيق الظاهر داخل الواجهة. */
export const APP_NAME = IS_PUBLIC ? 'مُعين EMIS' : 'بوابة EMIS';
