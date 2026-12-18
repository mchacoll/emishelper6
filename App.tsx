import * as Clipboard from 'expo-clipboard';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { Asset } from 'expo-asset';
import { useFonts } from 'expo-font';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { StatusBar } from 'expo-status-bar';
import { type RefObject, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, AppState, BackHandler, Pressable, Share, StyleSheet, ToastAndroid, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { installGlobalHandler, SafeBoundary } from './src/SafeBoundary';
import { AppLock } from './src/AppLock';
import { type TrData, type TrState, trCounts, TransfersScreen } from './src/TransfersScreen';
import AsyncStorage, { open as vaultOpen, seal as vaultSeal, warmVault } from './src/vault';
import WebView, { type WebViewMessageEvent, type WebViewNavigation } from 'react-native-webview';

import { type AuditRow, AuditScreen, type AuditState, auditToRows } from './src/AuditScreen';
import { type PlaceChange, PlaceFixScreen, type PlaceFixState } from './src/PlaceFixScreen';
import { rosterDocxBase64, statsDocxBase64 } from './src/docx';
import { acYearAr, statsHtml } from './src/official';
import { form6DocxBase64, sixthGrade } from './src/form6';
import { gradeSheetDocxBase64, SHEET_TITLE, type SheetKind, sheetGrades } from './src/gradesheets';
import { isThirdMiddle, matchQeed, orderGrade, parseQeedDocx, type QeedEntry, qeedDocxBase64, type QeedLogo, qeedLogoOf, qeedPages, type QeedStyle, type QeedVariant, reportText } from './src/qeed';
import { qeedHtml } from './src/qeedHtml';
import { QeedScreen, type QeedState } from './src/QeedScreen';
import { DaftarScreen, type DaftarState } from './src/DaftarScreen';
import { PeopleScreen, type PeopleKind, type PeopleState, type PersonRow, type SaveChange } from './src/PeopleScreen';
import { ServicesScreen, type EmisPage, type ServicesState } from './src/ServicesScreen';
import { ABS_NO, ABS_YES, attChanges, AttendanceScreen, type AttRow, type AttStage, type AttState, type RecRow, ymd } from './src/AttendanceScreen';
import { GradesScreen, gradeChanges, type GExam, type GRoom, type GRow, type GStage, type GSubject, type GradesState } from './src/GradesScreen';
import { SchoolStatsScreen, type DiffPerson, type SyncDiff } from './src/SchoolStatsScreen';
import { cardsHtml, statsHtml as schoolStatsHtml, warningsHtml, type StatBlock, type StatPerson } from './src/schoolDocs';
import { HomeScreen, type HomeCounts, type HomeKey, type SyncState, type SyncStep } from './src/HomeScreen';
import { archSelection, ArchiveScreen, type ArchiveState, type ArchPerson, PHOTO_LIMIT } from './src/ArchiveScreen';
import { formsDocxBase64, formsHtml, type FormPerson } from './src/emisForms';
import { missingFields, rawValue, STAFF_SECTIONS, withStatus, type Opts } from './src/emisFields';
import { SheetPicker, type ToolKey, ToolsScreen } from './src/ToolsScreen';
import { auditFromRows, buildGroups, lc, needsLandscape, type RosterOptions, type RosterRow, rosterHtml, rosterXlsxBase64, statsFromRows, studentName } from './src/roster';
import { RosterScreen, type RosterState } from './src/RosterScreen';
import { type StatRow, StatsScreen, type StatsState, statsToRows } from './src/StatsScreen';
import { type SiteStudent, TransferScreen, type TransferState } from './src/TransferScreen';
import { PreviewModal, type Preview, type PreviewRow } from './src/PreviewModal';
import { buildInjection, desktopViewportJs, hostOf, parseBridgeMessage, remoteSetJs, syncAndBootJs } from './src/bridge';
import { type CmpItem, type CompareState, CompareScreen } from './src/CompareScreen';
import { toXlsxBase64 } from './src/excel';
import { type ExcelData } from './src/ExcelScreen';
import { Onboarding } from './src/Onboarding';
import { type Op, OpsScreen, opsToRows } from './src/OpsScreen';
import { DEFAULT_SETTINGS, normalizedSchools, normUrl, type Settings } from './src/settings';
import { type LogLine, SettingsScreen } from './src/SettingsScreen';
import { APP_NAME, IS_PUBLIC } from './src/edition';
import { colors, ROW, setThemeName, themeName, themed } from './src/theme';
import { Icon, IconButton, type IconName, T } from './src/ui';
import { UpdateModal } from './src/UpdateModal';
import { APK_LINK, downloadApkForShare, fetchManifest, installedBuild, installedVersion, loadScript, type Manifest, updateScript } from './src/updater';

type Pane = 'site' | 'emis';
type Tab = Pane | 'excel';
type StudentData = Record<string, unknown> & {
  name?: string;
  father?: string;
  grandfather?: string;
  greatGrandfather?: string;
  school?: string;
  grade?: string;
  section?: string;
  reviewed?: boolean;
  __id?: number;
};

const APP_VERSION = installedVersion() || '8.6.0';
// تخزين التطبيق
const K_SETTINGS = 'app_settings_v1';
const K_STORE = 'gm_store_v1';
/* (v8.65) نتائج EMIS التي يستلمها التطبيق مرة واحدة (سجلات كاملة، صور، قوائم): لا تُحفظ في مخزن السكربت
   — كان حفظها يكتب ميغابايتات في الهاتف مع كل رسالة ويُحمَّل في الصفحتين عند الفتح فيُبطئ المزامنة والحفظ */
const APP_RESULT = new Set(['emis_add_v1', 'emis_save_v1', 'emis_arch_v1', 'emis_syncrec_v1', 'emis_menu_v1', 'emis_att_v1', 'emis_grades_v1', 'emis_logo_v1', 'emis_one_v1', 'emis_staff_v1', 'emis_rec_v1', 'emis_cache_v1', 'emis_roster_v1', 'emis_stats_v1', 'emis_move_v1', 'emis_place_v1', 'emis_fix_v1', 'emis_existing_v1', 'emis_audit_v1', 'emis_site_students_v1', 'emis_site_places_v1', 'emis_compare_v1', 'emis_markmany_v1', 'emis_transfers_v1']);
const K_DONE_APP = 'app_done_keys_v1'; // الطلاب الذين سُجّلوا في EMIS (للتنبيه من التكرار)
const K_EXCEL_APP = 'app_excel_v1';
const K_OPS_APP = 'app_ops_v1'; // سجل العمليات
const K_QEED_STYLE = 'app_qeed_style_v1'; // (v8.49) لون الكتابة والخط العريض في سجل الدرجات
const K_QEED_APP = 'app_qeed_v1'; // (v8.47) أرقام القيد لكل مدرسة (من ملفات المدرسة، في الهاتف فقط)
const K_QEED_LOGO = 'app_qeed_logo_v1'; // (v8.85) شعار المدرسة لسجل الدرجات العام — لكل مدرسة، في الهاتف فقط
// مفاتيح السكربت
const K_DATA = 'emis_student_v2';
const K_CMD = 'emis_cmd_v2';
const K_STATUS = 'emis_status_v2';
const K_EXIST = 'emis_existing_v1';
const K_GSTAT = 'emis_generic_status_v1';
const K_CMP = 'emis_compare_v1';
const K_MARKMANY = 'emis_markmany_v1';
const K_MARK = 'emis_mark_v1';
const K_SEND = 'emis_send_req_v1';
const K_UPD = 'emis_upd_req_v1';
const K_BACKUP = 'emis_backup_before_edit_v1';
const K_AUDIT = 'emis_audit_v1';
const K_FORM_STYLE = 'app_form_style_v2';
const TODAY_CARD = false;
const K_SERVICES = 'app_emis_services_v1'; // (v8.62) قائمة صفحات EMIS المتاحة للحساب (أسماء ومسارات فقط)
const K_FAVS = 'app_emis_favs_v1'; // (v8.62) الخدمات المفضلة
const K_ATT_CLASSES = 'app_att_classes_v1'; // (v8.63) الصفوف والشعب (أسماء وأرقام فقط)
const K_SNAP = 'app_sync_snap_v1'; // (v8.63) لقطة المزامنة السابقة للمقارنة (داخل الهاتف فقط)
const K_DIFF = 'app_sync_diff_v1'; // (v8.63) التغييرات منذ المزامنة السابقة // (v8.59) ألوان استمارات الأرشفة
const K_HOME_APP = 'app_home_counts_v1'; // (v8.58) أرقام الصفحة الرئيسية (أعداد فقط)
const K_TRANSFERS = 'app_transfers_v1'; // (v8.78) الوارد والصادر (آخر قراءة)
const K_TR_SEEN = 'app_transfers_seen_v1'; // من نُبِّه عنه سابقاً
const K_QUEUE = 'app_send_queue_v1'; // (v8.77–8.80) طابور الإرسال — أُلغي في 8.81 (يُقرأ مرة لإبلاغ ما لم يُرسل ثم يُحذف)
/** (v8.81) قراءة البيانات الكبيرة بعد ظهور الواجهة، حتى يفتح التطبيق فوراً */
const afterStart = (ms: number, fn: () => unknown) => void setTimeout(() => void fn(), ms);
const SORT_NAMES = new WeakMap<object, string>();
const K_CACHE_APP = 'emis_cache_app_v1'; // (v8.34) نسخة بيانات EMIS لكل مدرسة في الهاتف
const CACHE_MAX_AGE = 6 * 3600 * 1000;
// مفاتيح للتطبيق فقط: لا تُمرَّر بين الصفحتين
const SITE_ONLY = new Set([K_DATA, K_CMD, 'emis_queue_v1', 'emis_sync_v1']);
const DESKTOP_WIDTH = 1280;
const DESKTOP_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36';

const toast = (t: string) => {
  try {
    ToastAndroid.show(t, ToastAndroid.SHORT);
  } catch {
    /* ignore */
  }
};
const fullName = (d: StudentData) => [d.name, d.father, d.grandfather, d.greatGrandfather].filter(Boolean).join(' ');

installGlobalHandler();
warmVault();
// (v8.73) حذف ملفات الكشوف والاستمارات المؤقتة (التي شوركت سابقاً) عند تشغيل التطبيق
(async () => {
  try {
    const dir = FileSystem.cacheDirectory || '';
    if (!dir) return;
    for (const f of await FileSystem.readDirectoryAsync(dir))
      if (/\.(docx|pdf|xlsx|json)$/i.test(f)) await FileSystem.deleteAsync(dir + f, { idempotent: true });
  } catch {
    /* ignore */
  }
})();
export default function App() {
  return (
    <SafeAreaProvider>
      <SafeBoundary>
        <AppLock>
          <Main />
        </AppLock>
      </SafeBoundary>
    </SafeAreaProvider>
  );
}

function Main() {
  const [fontsLoaded] = useFonts({
    Cairo: require('./assets/fonts/Cairo-Regular.ttf'),
    'Cairo-Bold': require('./assets/fonts/Cairo-Bold.ttf'),
  });
  const [ready, setReady] = useState(false);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  // (v8.24) وضع النهار/الليل: يُضبط قبل رسم أي شاشة في هذه الدورة
  // (v8.46) الوضع الليلي محذوف: المظهر نهاري دائماً
  setThemeName('light');
  const [active, setActive] = useState<Tab>(IS_PUBLIC ? 'emis' : 'site');
  const [showSettings, setShowSettings] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [showOps, setShowOps] = useState(false);
  const [audit, setAudit] = useState<AuditState>({ visible: false, running: false, source: 'emis', done: 0, total: 0 });
  const auditTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [fixing, setFixing] = useState<number | null>(null);
  const [stats, setStats] = useState<StatsState>({ visible: false, site: { running: false }, emis: { running: false } });
  const [transfer, setTransfer] = useState<TransferState>({ visible: false, loading: false, list: [] });
  const [moving, setMoving] = useState<number | null>(null);
  const [sharing, setSharing] = useState<number | null>(null);
  const [showTools, setShowTools] = useState(false);
  const showToolsRef = useRef(false);
  showToolsRef.current = showTools;
  const [people, setPeople] = useState<PeopleState>({ visible: false, kind: 'staff', loading: false, rows: [] });
  const peopleOn = people.visible;
  const [arch, setArch] = useState<ArchiveState>({ visible: false, kind: 'students', scope: 'room', stage: '', room: '', style: { theme: 'sky' }, students: [], staff: [] });
  const archRef = useRef(arch);
  archRef.current = arch;
  const peopleBack = useRef<(() => boolean) | null>(null);
  const schoolRef = useRef('');
  // (v8.51) الصفحة الظاهرة فوق الشريط السفلي
  // (v8.58) الرئيسية، وإدارة الموظفين/الطلاب صفحات داخل التطبيق أيضاً
  const [showHome, setShowHome] = useState(true);
  const [homeCounts, setHomeCounts] = useState<HomeCounts>({});
  const homeCountsRef = useRef<HomeCounts>({});
  homeCountsRef.current = homeCounts;
  // (v8.60) مزامنة الطلاب والموظفين من EMIS من الصفحة الرئيسية
  const [sync, setSyncState] = useState<SyncState>({ running: false, steps: [] });
  const syncRef = useRef(sync);
  const setSync = (f: (s: SyncState) => SyncState) => setSyncState(s => (syncRef.current = f(s)));
  // (v8.61) ما تسحبه المزامنة الشاملة: ملفات الطلاب والموظفين الكاملة وقوائم EMIS — ملف داخل التطبيق فقط (لا يُرسل لأي مكان)
  const emisCache = useRef<{ t: number; school?: number; students: Record<number, unknown>; staff: Record<number, unknown>; staffSig?: Record<number, string>; optsStudents: Opts; optsStaff: Opts }>({ t: 0, students: {}, staff: {}, optsStudents: {}, optsStaff: {} });
  // (v8.74) حفظ مؤجّل لملف بيانات EMIS (بعد تعديل أو قائمة موظفين خارج المزامنة)
  const emisCacheTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveEmisCacheSoon = () => {
    if (emisCacheTimer.current) clearTimeout(emisCacheTimer.current);
    emisCacheTimer.current = setTimeout(() => saveEmisCache(), 8000);
  };
  /** (v8.74) قائمة الموظفين: تُرسل بصمات المحفوظين فلا يُعاد قراءة ملف من لم يتغيّر */
  const staffListJs = () => {
    const c = emisCache.current;
    const known: Record<number, string> = {};
    Object.entries(c.staffSig || {}).forEach(([id, sg]) => c.staff[Number(id)] && (known[Number(id)] = sg));
    return `window.__emisStaffList&&window.__emisStaffList(${JSON.stringify(known)});true;`;
  };
  const syncQuiet = useRef(false); // مزامنة تلقائية مخفية: بلا رسائل ولا خطوات ظاهرة
  const CACHE_FILE = (FileSystem.documentDirectory || '') + 'emis_full_v1.json';
  const saveEmisCache = () => {
    // (v8.73) الملف مشفّر
    vaultSeal(JSON.stringify(emisCache.current))
      .then(t => FileSystem.writeAsStringAsync(CACHE_FILE, t))
      .catch(() => {});
  };
  useEffect(() => {
    let wasPlain = false;
    // (v8.81) ملف كبير: يُقرأ بعد ظهور الواجهة حتى لا يؤخر فتح التطبيق
    afterStart(1200, () =>
      FileSystem.readAsStringAsync(CACHE_FILE)
        .then(raw => {
          wasPlain = !raw.startsWith('enc1:');
          return vaultOpen(raw);
        })
        .then(t => {
          if (!t) return;
          const d = JSON.parse(t);
          if (wasPlain) setTimeout(saveEmisCache, 3000); // تشفير الملف القديم
          if (d && typeof d === 'object') {
            // (v8.83) لو اكتُشفت المدرسة المفتوحة قبل تحميل الملف وكان الملف لمدرسة أخرى،
            // لا نُحمّل كادرها/طلابها (نكتفي بقوائم الخيارات المشتركة) حتى لا يختلط الإحصاء
            const cur = emisCache.current;
            const canLoad = !cur.school || (!!d.school && cur.school === d.school);
            emisCache.current = canLoad
              ? { ...cur, ...d }
              : { ...cur, optsStudents: { ...(d.optsStudents || {}), ...cur.optsStudents }, optsStaff: { ...(d.optsStaff || {}), ...cur.optsStaff } };
          }
        })
        .catch(() => {}),
    );
  }, []);
  // (v8.62) خدمات EMIS
  const [services, setServices] = useState<ServicesState>({ visible: false, loading: false, items: [] });
  const [favs, setFavs] = useState<string[]>([]);
  const [emisTitle, setEmisTitle] = useState('');
  const emisFromServices = useRef(false);
  // (v8.63) الغياب اليومي، ملخص اليوم، الإحصاء
  const [att, setAttState] = useState<AttState>({ visible: false, tab: 'take', stages: [], date: ymd(new Date()), rows: [], orig: {}, record: [], threshold: 10 });
  const attRef = useRef(att);
  const setAtt = (f: (a: AttState) => AttState) => setAttState(a => (attRef.current = f(a)));
  const [today, setToday] = useState<{ date: string; loading?: boolean; rooms: { taken?: boolean; absent?: number; error?: boolean }[] } | null>(null);
  // (v8.84) إدخال الدرجات الجماعي
  const [grd, setGrdState] = useState<GradesState>({ visible: false, mode: 'all', stages: [], subjects: [], rooms: [], exams: [], rows: [], orig: {} });
  const grdRef = useRef(grd);
  const setGrd = (f: (g: GradesState) => GradesState) => setGrdState(g => (grdRef.current = f(g)));
  const [statsOn, setStatsOn] = useState(false);
  const [tr, setTr] = useState<TrState>({ visible: false, loading: false, tab: 'in' });
  const [statsBusy, setStatsBusy] = useState(false);
  const [diff, setDiff] = useState<SyncDiff | null>(null);
  const menuTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const page: 'web' | 'tools' | 'settings' | 'people' | 'home' | 'archive' | 'services' | 'attendance' | 'grades' | 'stats' | 'transfers' = showSettings
    ? 'settings'
    : arch.visible
      ? 'archive'
      : peopleOn
        ? 'people'
        : services.visible
          ? 'services'
          : att.visible
            ? 'attendance'
            : grd.visible
            ? 'grades'
            : statsOn
              ? 'stats'
              : tr.visible
                ? 'transfers'
          : showTools
            ? 'tools'
            : showHome
              ? 'home'
              : 'web';
  const pageRef = useRef(page);
  pageRef.current = page;
  const [sheetPick, setSheetPick] = useState<{ kind: SheetKind; options: { key: string; label: string; count: number }[]; rows: RosterRow[] } | null>(null);
  const [sheetBusy, setSheetBusy] = useState(false);
  const [qeed, setQeed] = useState<QeedState>({ visible: false, variant: 'generic', loading: false, rows: [], entries: [], busy: false, style: { color: '000000', bold: true } });
  useEffect(() => {
    AsyncStorage.getItem(K_QEED_STYLE)
      .then(v => v && setQeed(q => ({ ...q, style: { ...q.style, ...JSON.parse(v) } })))
      .catch(() => {});
  }, []);
  const qeedSchool = useRef(0);
  const [daftar, setDaftar] = useState<DaftarState>({ visible: false, loading: false, rows: [], school: '' });
  const [roster, setRoster] = useState<RosterState>({ visible: false, running: false });
  schoolRef.current = roster.school || '';
  const [rosterBusy, setRosterBusy] = useState<'' | 'excel' | 'pdf' | 'word' | 'form6'>('');
  const rosterTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [placeFix, setPlaceFix] = useState<PlaceFixState>({ visible: false, step: 'site' });
  const placeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const placeChanges = useRef<PlaceChange[]>([]);
  const moveRef = useRef<{ s: SiteStudent; grade: string; section: string; emisMoved: boolean } | null>(null);
  const moveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fixTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [errors, setErrors] = useState<LogLine[]>([]);
  const [reloadKey, setReloadKey] = useState({ site: 0, emis: 0 });
  const [loading, setLoading] = useState<Record<Pane, boolean>>({ site: true, emis: true });
  const peopleRef = useRef(people);
  peopleRef.current = people;
  const toolsBack = useRef<(() => boolean) | null>(null);
  const [recOn, setRecOn] = useState(false); // (v8.55) «سحب حقول EMIS» يعمل الآن
  const [emisOk, setEmisOk] = useState(false); // (v8.51) هل EMIS مفتوح على «إدارة الطلاب» لمدرسة
  const emisOkRef = useRef(false);
  emisOkRef.current = emisOk;
  const [barLog, setBarLog] = useState<Record<Pane, string>>({ site: '', emis: '' });
  const [script, setScript] = useState<{ source: string; version: string } | null>(null);
  const [update, setUpdate] = useState<Manifest | null>(null);
  const [pendingUpdate, setPendingUpdate] = useState<Manifest | null>(null); // يبقى زر التحديث ظاهراً بعد «لاحقاً»
  const [busyText, setBusyText] = useState('');
  const [preview, setPreview] = useState<Preview | null>(null);
  const lastPreview = useRef<Preview | null>(null);

  const [ops, setOpsState] = useState<Op[]>([]);
  const opsRef = useRef<Op[]>([]);
  const doneKeys = useRef(new Set<string>());
  // إرسال طالب واحد من زر «إرسال إلى EMIS»: فحص ثم تأكيد ثم إرسال
  const send = useRef<{ stage: 'check' | 'send'; id: number; k: string; d: StudentData; issues: string[] } | null>(null);
  const sendTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const upd = useRef<{ id: number; k: string; d: StudentData; od?: StudentData; stage: 'check' | 'save' } | null>(null);
  const updTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const existingRef = useRef<{ keys: string[]; names: string[]; rows: number } | null>(null);
  const compareStep = useRef<'none' | 'emis' | 'site'>('none');
  const [cmp, setCmp] = useState<CompareState>({ visible: false, step: 'done', text: '', percent: 0 });

  const [excel, setExcelState] = useState<ExcelData | null>(null);
  const excelRef = useRef<ExcelData | null>(null);
  const [excelBusy, setExcelBusy] = useState(false);
  const setExcel = (fn: (e: ExcelData | null) => ExcelData | null) => {
    const next = fn(excelRef.current);
    excelRef.current = next;
    setExcelState(next);
    if (next) AsyncStorage.setItem(K_EXCEL_APP, JSON.stringify(next)).catch(() => {});
    else AsyncStorage.removeItem(K_EXCEL_APP).catch(() => {});
  };

  // مخزن GM_* المشترك بين النافذتين
  const store = useRef<Record<string, unknown>>({});
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const siteRef = useRef<WebView>(null);
  const emisRef = useRef<WebView>(null);
  const views: Record<Pane, RefObject<WebView | null>> = { site: siteRef, emis: emisRef };
  const canBack = useRef<Record<Pane, boolean>>({ site: false, emis: false });
  const activeRef = useRef<Tab>(IS_PUBLIC ? 'emis' : 'site');
  const emisStale = useRef(false); // أُضيف طالب: حدّث صفحة EMIS عند فتحها ليظهر العدد الجديد
  activeRef.current = active;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  /* ---------- التحميل والحفظ ---------- */
  useEffect(() => {
    (async () => {
      try {
        const [s, st, dk, xr, op] = await Promise.all([
          AsyncStorage.getItem(K_SETTINGS),
          AsyncStorage.getItem(K_STORE),
          AsyncStorage.getItem(K_DONE_APP),
          AsyncStorage.getItem(K_EXCEL_APP),
          AsyncStorage.getItem(K_OPS_APP),
        ]);
        const saved = s ? JSON.parse(s) : null;
        const loaded: Settings = saved ? { ...DEFAULT_SETTINGS, ...saved } : DEFAULT_SETTINGS;
        loaded.schools = normalizedSchools(saved?.schools);
        // مرة واحدة: EMIS يظهر بشكل الهاتف (وليس الحاسوب)
        if (saved && !saved.phoneV1) {
          loaded.desktopUA = false;
          loaded.desktopEmis = false;
          loaded.phoneV1 = true;
          AsyncStorage.setItem(K_SETTINGS, JSON.stringify(loaded)).catch(() => {});
        }
        // (v8.25) مدرسة التوحيد: المكان والمدينة حسب الاستمارة (بغداد) بدل الافتراضي (خانقين) — مرة واحدة
        if (!loaded.schoolsV2) {
          const list = normalizedSchools(loaded.schools);
          if (!list.some(r => r.key && r.key.includes('التوحيد'))) list.splice(list.length - 1, 0, { key: 'التوحيد', mode: 'form' });
          loaded.schools = list;
          loaded.schoolsV2 = true;
          AsyncStorage.setItem(K_SETTINGS, JSON.stringify(loaded)).catch(() => {});
        }
        // (v8.32) متوسطة عطر الورد للبنات: حسب الاستمارة — مرة واحدة
        if (!loaded.schoolsV4) {
          const list = normalizedSchools(loaded.schools);
          if (!list.some(r => r.key && r.key.includes('عطر الورد'))) list.splice(list.length - 1, 0, { key: 'عطر الورد', mode: 'form' });
          loaded.schools = list;
          loaded.schoolsV4 = true;
          AsyncStorage.setItem(K_SETTINGS, JSON.stringify(loaded)).catch(() => {});
        }
        // (v8.27) مدرسة الوجدان: مثل التوحيد — مرة واحدة
        if (!loaded.schoolsV3) {
          const list = normalizedSchools(loaded.schools);
          if (!list.some(r => r.key && r.key.includes('الوجدان'))) list.splice(list.length - 1, 0, { key: 'الوجدان', mode: 'form' });
          loaded.schools = list;
          loaded.schoolsV3 = true;
          AsyncStorage.setItem(K_SETTINGS, JSON.stringify(loaded)).catch(() => {});
        }
        setSettings(loaded);
        if (!loaded.onboarded) setShowGuide(true);
        if (st) {
          store.current = JSON.parse(st) || {};
          const big = Object.keys(store.current).filter(k => APP_RESULT.has(k));
          if (big.length) {
            big.forEach(k => delete store.current[k]);
            AsyncStorage.setItem(K_STORE, JSON.stringify(store.current)).catch(() => {});
          }
        }
        if (dk) doneKeys.current = new Set(JSON.parse(dk) || []);
        if (xr) {
          const xd = JSON.parse(xr);
          excelRef.current = xd;
          setExcelState(xd);
        }
        if (op) {
          opsRef.current = JSON.parse(op) || [];
          setOpsState(opsRef.current);
        }
      } catch {
        /* ignore */
      }
      setScript(await loadScript());
      setReady(true);
    })();
  }, []);

  const persistStore = useCallback(() => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      AsyncStorage.setItem(K_STORE, JSON.stringify(store.current)).catch(() => {});
    }, 1500); // (v8.76) حفظ أقل تكراراً
  }, []);

  const saveSettings = useCallback((next: Settings) => {
    setSettings(next);
    AsyncStorage.setItem(K_SETTINGS, JSON.stringify(next)).catch(() => {});
  }, []);
  // (v8.52) شكل اسم الطالب في كل الاستمارات والكشوف (يُحفظ فوراً)
  const nameMode = settings.nameMode || '4';
  const [qeedPreviewHtml, setQeedPreviewHtml] = useState('');
  // (v8.90) نموذج الصفحة في شاشة اختيار الطلاب: صفحة أول طالب محدد بالشكل الحقيقي (قبل إنشاء الملف)
  useEffect(() => {
    const pk = qeed.pick;
    const firstId = pk?.list.find(i => pk.sel.includes(i.id))?.id;
    if (!pk || firstId == null) return void setQeedPreviewHtml('');
    let dead = false;
    (async () => {
      const f = await loadFontsB64().catch(() => null);
      const all = qeed.rows.filter(r => !r.failed);
      const grade = orderGrade(all.filter(r => r.gk === pk.gk));
      const first = grade.find(r => r.id === firstId);
      if (!first || dead) return;
      const rep = matchQeed(grade, all, qeed.entries);
      const pages = qeedPages(grade, new Set([firstId]), rep, r => [r.stage, r.room].filter(Boolean).join(' / '), nameMode);
      const school = qeed.variant === 'azadi' ? 'متوسطة ئازادي للبنين' : roster.school || '';
      const html = qeedHtml(pages, { third: isThirdMiddle(first.stage), school, year: acYearAr(), logo: qeedLogoOf(qeed.variant, qeed.logo), style: qeed.style, fontR: f?.r, fontB: f?.b, preview: true });
      if (!dead) setQeedPreviewHtml(html);
    })();
    return () => {
      dead = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qeed.pick?.gk, qeed.pick?.sel[0], qeed.pick?.sel.length, qeed.logo, qeed.style, qeed.variant, nameMode]);
  const setNameMode = (m: '3' | '4' | '4s') => saveSettings({ ...settingsRef.current, nameMode: m });

  const addOp = (o: Op) => {
    opsRef.current = [...opsRef.current, o].slice(-3000);
    setOpsState(opsRef.current);
    AsyncStorage.setItem(K_OPS_APP, JSON.stringify(opsRef.current)).catch(() => {});
  };

  /* ---------- السكربت المحقون ---------- */
  const rulesJson = JSON.stringify(normalizedSchools(settings.schools));
  const injection = useMemo(() => {
    const siteHost = hostOf(normUrl(settings.siteUrl));
    const emisHost = hostOf(normUrl(settings.emisUrl));
    return buildInjection(siteHost ? [siteHost] : [], emisHost ? [emisHost] : [], true, script?.source, JSON.parse(rulesJson));
  }, [settings.siteUrl, settings.emisUrl, script, rulesJson]);

  /* ---------- التحديث ---------- */
  const scriptRef = useRef(script);
  scriptRef.current = script;
  const lastCheck = useRef(0);
  const checkUpdates = async (manual: boolean): Promise<boolean> => {
    // (v8.93) «إغلاق التحديثات» على هاتف المستخدم: لا فحص ولا نافذة تحديث (المالك تصله دائماً)
    if (settingsRef.current.updatesOff && !settingsRef.current.owner) return true;
    const m = await fetchManifest(!!settingsRef.current.owner);
    if (!m) {
      if (manual) toast('تعذّر التحقق من التحديث (تحقق من الإنترنت)');
      return false;
    }
    lastCheck.current = Date.now();
    // (v8.82) أُلغي وضع المالك: نافذة تحديث التطبيق تظهر للجميع، والسكربت يُحدَّث بصمت تلقائياً
    if (m.versionCode > installedBuild()) {
      setUpdate(m);
      setPendingUpdate(m);
      return true;
    }
    const ns = await updateScript(m, scriptRef.current?.version || '0');
    if (ns) {
      setScript(ns);
      // تلقائياً: بصمت، ويُطبَّق عند فتح الصفحات في المرة القادمة
      if (!manual) return true;
      Alert.alert('تم تحديث السكربت', `السكربت الآن v${ns.version}. إعادة تحميل الصفحتين لتطبيقه؟`, [
        { text: 'لاحقاً', style: 'cancel' },
        { text: 'إعادة التحميل', onPress: () => setReloadKey(k => ({ site: k.site + 1, emis: k.emis + 1 })) },
      ]);
      return true;
    }
    if (manual) toast('لديك آخر إصدار');
    return true;
  };
  // فحص التحديث تلقائياً: عند التشغيل (مع إعادة المحاولة إن لم يكن الإنترنت جاهزاً)،
  // وكلما عاد التطبيق للواجهة من الخلفية (مرة كل 10 دقائق على الأكثر)
  const checkUpdatesRef = useRef(checkUpdates);
  checkUpdatesRef.current = checkUpdates;
  useEffect(() => {
    if (!ready) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const attempt = (i: number) => {
      checkUpdatesRef.current(false).then(ok => {
        if (!ok && i < 3) timers.push(setTimeout(() => attempt(i + 1), [15000, 45000, 120000][i]));
      });
    };
    timers.push(setTimeout(() => attempt(0), 3000));
    const sub = AppState.addEventListener('change', st => {
      if (st === 'active' && Date.now() - lastCheck.current > 2 * 60 * 1000) checkUpdatesRef.current(false);
    });
    return () => {
      timers.forEach(clearTimeout);
      sub.remove();
    };
  }, [ready]);

  const addError = useCallback((pane: Pane, level: string, msg: string) => {
    setErrors(prev => [...prev.slice(-199), { t: Date.now(), pane, level, msg }]);
  }, []);

  /** كتابة قيمة في مخزن السكربت وإيصالها لإحدى الشاشتين */
  const gmSet = (k: string, v: unknown, to: Pane) => {
    store.current[k] = v;
    persistStore();
    views[to].current?.injectJavaScript(remoteSetJs(k, v));
  };
  /** تشغيل دالة للسكربت في إحدى الشاشتين، مع إشعار إن لم يكن السكربت جاهزاً */
  const injectAct = (pane: Pane, call: string, action: string) => {
    views[pane].current?.injectJavaScript(
      '(function(){var ok=false;try{ok=' + call + ';}catch(e){}' +
        'try{window.ReactNativeWebView.postMessage(JSON.stringify({__gm:"act",action:' + JSON.stringify(action) + ',ok:!!ok}))}catch(e){}})();true;',
    );
  };

  /* ===================== زر «إرسال إلى EMIS»: فحص ← تأكيد ← إرسال ===================== */
  const endSend = () => {
    send.current = null;
    setBusyText('');
    if (sendTimer.current) clearTimeout(sendTimer.current);
  };
  const logOp = (d: StudentData, id: number, k: string, ok: boolean, reason: string) =>
    addOp({ t: Date.now(), id, k, name: fullName(d), school: String(d.school || ''), grade: String(d.grade || ''), section: String(d.section || ''), result: ok ? 'ok' : 'fail', reason });

  const emisCmd = (mode: 'apiCheck' | 'api', d: StudentData) => {
    gmSet(K_DATA, JSON.stringify({ ...d, reviewed: false }), 'emis');
    gmSet(K_STATUS, '', 'emis');
    gmSet(K_CMD, JSON.stringify({ mode, t: Date.now() }), 'emis');
    if (sendTimer.current) clearTimeout(sendTimer.current);
    sendTimer.current = setTimeout(() => {
      if (!send.current) return;
      const wasSend = send.current.stage === 'send';
      const cur = send.current;
      endSend();
      if (wasSend) logOp(cur.d, cur.id, cur.k, false, 'لم يصل رد من EMIS — تحقق في EMIS هل أُضيف');
      Alert.alert('EMIS لا يرد', wasSend ? 'لم يصل رد من EMIS. تحقق في قائمة EMIS هل أُضيف الطالب قبل إعادة الإرسال.' : 'سجّل الدخول في EMIS وافتح «إدارة الطلاب» ثم حاول مرة أخرى.');
    }, 45000);
  };

  const onSendRequest = (raw: string) => {
    let p: { id: number; k?: string; d?: StudentData; issues?: string[]; error?: string };
    try {
      p = JSON.parse(raw);
    } catch {
      return;
    }
    if (p.error || !p.d || !p.k) {
      Alert.alert('إرسال إلى EMIS', p.error || 'تعذّرت قراءة الطالب');
      return;
    }
    if (send.current || upd.current) {
      toast('انتظر حتى ينتهي الإرسال الحالي');
      return;
    }
    send.current = { stage: 'check', id: p.id, k: p.k, d: p.d, issues: p.issues || [] };
    setBusyText(`فحص ${fullName(p.d)} في EMIS...`);
    emisCmd('apiCheck', p.d);
  };

  /* ===================== «حفظ التعديل» في موقع الطلاب ← تعديل في EMIS ===================== */
  const endUpd = () => {
    upd.current = null;
    if (updTimer.current) clearTimeout(updTimer.current);
  };
  const onUpdRequest = (raw: string) => {
    let p: { id: number; k: string; oldK?: string; d?: StudentData; od?: StudentData };
    try {
      p = JSON.parse(raw);
    } catch {
      return;
    }
    if (!p.d) return;
    if (send.current || upd.current) {
      toast('EMIS مشغول — عدّل هذا الطالب في EMIS لاحقاً');
      return;
    }
    upd.current = { id: p.id, k: p.k, d: p.d, od: p.od, stage: 'check' };
    toast(`البحث عن ${fullName(p.d)} في EMIS...`);
    updCmd({ dry: true });
  };
  const updCmd = (o: { dry?: boolean; emisId?: number }) => {
    const cur = upd.current;
    if (!cur) return;
    gmSet(K_DATA, JSON.stringify({ ...cur.d, reviewed: false }), 'emis');
    gmSet(K_STATUS, '', 'emis');
    gmSet(K_CMD, JSON.stringify({ mode: 'update', od: cur.od || null, ...o, t: Date.now() }), 'emis');
    if (updTimer.current) clearTimeout(updTimer.current);
    updTimer.current = setTimeout(() => {
      if (!upd.current) return;
      endUpd();
      toast('لم يصل رد من EMIS — افتح «إدارة الطلاب» في EMIS وتحقق من التعديل');
    }, 45000);
  };
  const onUpdStatus = (raw: string) => {
    const cur = upd.current;
    if (!cur) return;
    let st: {
      info?: string;
      saved?: boolean;
      skip?: boolean;
      why?: string;
      dry?: boolean;
      miss?: string[];
      match?: { id: number; name: string; idNumber?: string };
      changes?: string[];
      backup?: unknown;
    };
    try {
      st = JSON.parse(raw);
    } catch {
      return;
    }
    if (st.info) return;
    const nm = fullName(cur.d);
    if (st.dry && st.match) {
      if (updTimer.current) clearTimeout(updTimer.current);
      const m = st.match;
      Alert.alert(
        'تعديل الطالب في EMIS؟',
        `في موقع الطلاب: ${nm}\nفي EMIS: ${m.name}${m.idNumber ? '\nرقم الهوية في EMIS: ' + m.idNumber : ''}\n\n` +
          (st.changes?.length ? 'التغييرات:\n• ' + st.changes.join('\n• ') : 'لا تغييرات في الحقول الرئيسية'),
        [
          { text: 'لا تعدّل', style: 'cancel', onPress: endUpd },
          {
            text: 'تعديل في EMIS',
            onPress: () => {
              if (!upd.current) return;
              upd.current.stage = 'save';
              toast(`جارٍ تعديل ${nm} في EMIS...`);
              updCmd({ emisId: m.id });
            },
          },
        ],
        { cancelable: false },
      );
      return;
    }
    endUpd();
    if (st.skip) toast(st.why || `${nm} غير موجود في EMIS — عُدّل في موقع الطلاب فقط`);
    else if (st.saved) {
      // نسخة احتياطية من سجل EMIS قبل التعديل (للاسترجاع عند الخطأ)
      if (st.backup) {
        AsyncStorage.getItem(K_BACKUP)
          .then(v => {
            const arr = v ? JSON.parse(v) : [];
            arr.push({ t: Date.now(), site: nm, emisId: st.match?.id, before: st.backup });
            return AsyncStorage.setItem(K_BACKUP, JSON.stringify(arr.slice(-200)));
          })
          .catch(() => {});
      }
      logOp(cur.d, cur.id, cur.k, true, 'تعديل');
      emisStale.current = true;
      refreshCacheSoon(); // (v8.34) تحديث نسخة EMIS في الهاتف بصمت
      toast(`✅ عُدّل ${nm} في EMIS أيضاً`);
    } else {
      const why = (st.miss || []).join('\n') || 'سبب غير معروف';
      logOp(cur.d, cur.id, cur.k, false, 'تعديل: ' + why);
      Alert.alert('لم يُعدَّل في EMIS', `${nm}\n\n${why}`);
    }
  };

  const onEmisStatus = (raw: string) => {
    if (upd.current && !send.current) return onUpdStatus(raw);
    const cur = send.current;
    if (!cur) return;
    let st: { info?: string; saved?: boolean; ok?: number; miss?: string[]; dry?: boolean; rows?: PreviewRow[]; placeWarn?: string[]; summary?: { stage: string; room: string; place: string; city: string; gender: string; idNumber: string } };
    try {
      st = JSON.parse(raw);
    } catch {
      return;
    }
    if (st.info) return;
    const nm = fullName(cur.d);
    const miss = st.miss || [];

    if (cur.stage === 'check') {
      if (sendTimer.current) clearTimeout(sendTimer.current);
      setBusyText('');
      if (miss.length) {
        endSend();
        logOp(cur.d, cur.id, cur.k, false, 'الفحص: ' + miss.join('، '));
        Alert.alert('لا يمكن إرسال الطالب', `${nm}\n\n✖ ${miss.join('\n✖ ')}${cur.issues.length ? '\n\nملاحظات على الاستمارة:\n⚠ ' + cur.issues.join('\n⚠ ') : ''}`);
        return;
      }
      const sm = st.summary;
      const warn = [
        doneKeys.current.has(cur.k) ? 'سُجّل سابقاً من التطبيق' : '',
        cur.d.reviewed ? 'عليه «تمت المراجعة» في موقعك' : '',
        ...cur.issues,
      ].filter(Boolean);
      const rows: PreviewRow[] =
        st.rows ||
        (sm
          ? [
              ['الصف', String(cur.d.grade || ''), sm.stage],
              ['الشعبة', String(cur.d.section || ''), sm.room || 'بدون شعبة'],
              ['المكان', '', sm.place],
              ['المدينة', '', sm.city],
              ['الجنس', String(cur.d.gender || ''), sm.gender],
              ['رقم الهوية', '', sm.idNumber],
            ]
          : []);
      const ageWarn = cur.issues.some(x => x.startsWith('العمر'));
      // (v8.31) المكان/المدينة لا يطابقان الاستمارة: تنبيه أحمر في الأعلى + تأكيد إضافي قبل الإرسال
      const placeWarn = st.placeWarn || [];
      lastPreview.current = { name: nm, rows, warn, placeWarn };
      setPreview({ ...lastPreview.current, age: ageWarn || cur.d.ageExceptionReason ? { required: false, value: String(cur.d.ageExceptionReason || '') } : undefined });
      return;
    }

    // نتيجة الإرسال
    // (v8.17) رفض EMIS بسبب العمر ولم يُكتب سبب: نعيد المعاينة مع حقل «سبب استثناء العمر» إلزامي
    if (!st.saved && !cur.d.ageExceptionReason && lastPreview.current && /عمر|العمر|استثناء|age/i.test(miss.join(' '))) {
      if (sendTimer.current) clearTimeout(sendTimer.current);
      setBusyText('');
      cur.stage = 'check';
      setPreview({ ...lastPreview.current, age: { required: true, note: 'رفض EMIS: ' + miss.join('، ') } });
      return;
    }
    endSend();
    if (st.saved && !miss.length) {
      doneKeys.current.add(cur.k);
      AsyncStorage.setItem(K_DONE_APP, JSON.stringify([...doneKeys.current].slice(-5000))).catch(() => {});
      siteRef.current?.injectJavaScript(`window.__emisMark&&window.__emisMark(${JSON.stringify(cur.k)},${JSON.stringify(cur.id)});true;`);
      logOp(cur.d, cur.id, cur.k, true, '');
      emisStale.current = true;
      refreshCacheSoon(); // (v8.34) تحديث نسخة EMIS في الهاتف بصمت
      toast(`✅ سُجّل ${nm} في EMIS`);
    } else {
      const why = miss.join('، ') || 'لم يُحفظ';
      logOp(cur.d, cur.id, cur.k, false, why);
      Alert.alert('لم يُسجَّل في EMIS', `${nm}\n\n${why}`);
    }
  };

  const previewCancel = () => {
    setPreview(null);
    endSend();
  };
  const previewSend = (ageReason: string, confirmed = false) => {
    const pw = lastPreview.current?.placeWarn || [];
    if (pw.length && !confirmed) {
      Alert.alert('المكان لا يطابق الاستمارة', pw.join('\n\n') + '\n\nأرسله هكذا رغم ذلك؟', [
        { text: 'لا، ألغِ', style: 'cancel' },
        { text: 'أرسل رغم ذلك', style: 'destructive', onPress: () => previewSend(ageReason, true) },
      ]);
      return;
    }
    setPreview(null);
    const cur = send.current;
    if (!cur) return;
    if (ageReason) cur.d = { ...cur.d, ageExceptionReason: ageReason };
    cur.stage = 'send';
    setBusyText(`إرسال ${fullName(cur.d)} إلى EMIS...`);
    emisCmd('api', cur.d);
  };

  /* ===================== المقارنة مع EMIS ===================== */
  const startCompare = () => {
    if (compareStep.current !== 'none') return;
    compareStep.current = 'emis';
    setCmp(c => ({ ...c, visible: true, step: 'emis', text: 'قراءة طلاب EMIS...', percent: 5, mark: undefined }));
    injectAct('emis', '!!window.__emisList&&(window.__emisList(),true)', 'cmp-list:emis');
    setTimeout(() => {
      if (compareStep.current === 'emis') compareFail('انتهت مهلة قراءة EMIS');
    }, 100000);
  };
  const compareFail = (why: string) => {
    compareStep.current = 'none';
    setCmp(c => ({ ...c, step: 'error', text: why, percent: 0 }));
  };
  const onEmisList = (raw: string) => {
    if (compareStep.current !== 'emis') return;
    let p: { done?: boolean; error?: string; rows?: number; total?: number; keys?: string[]; names?: string[] };
    try {
      p = JSON.parse(raw);
    } catch {
      return;
    }
    if (!p.done) {
      setCmp(c => ({ ...c, text: `قراءة طلاب EMIS... ${p.rows || 0}${p.total ? ' من ' + p.total : ''}`, percent: 5 + (40 * (p.rows || 0)) / Math.max(1, p.total || 1) }));
      return;
    }
    if (p.error) {
      compareFail(p.error);
      return;
    }
    existingRef.current = { keys: p.keys || [], names: p.names || [], rows: p.rows || 0 };
    compareSite();
  };
  const compareSite = () => {
    compareStep.current = 'site';
    setCmp(c => ({ ...c, step: 'site', text: 'قراءة موقع الطلاب والمقارنة...', percent: 60 }));
    const ex = existingRef.current;
    const arg = JSON.stringify({ keys: ex?.keys || [], names: ex?.names || [] });
    injectAct('site', '!!window.__emisCompare&&(window.__emisCompare(' + arg + '),true)', 'cmp-site:site');
  };
  const onCompareResult = (raw: string) => {
    if (compareStep.current !== 'site') return;
    compareStep.current = 'none';
    let r: { ok: boolean; error?: string; school: string; total: number; items: CmpItem[] };
    try {
      r = JSON.parse(raw);
    } catch {
      return;
    }
    if (!r.ok) {
      compareFail(r.error || 'تعذّرت قراءة موقع الطلاب');
      return;
    }
    const report = { school: r.school, total: r.total, emisRows: existingRef.current?.rows || 0, items: r.items || [] };
    setCmp(c => ({ ...c, step: 'done', text: '', percent: 100, report }));
  };
  const markAllReviewed = (ids: number[]) => {
    if (!ids.length) return;
    Alert.alert('تحديد «تمت المراجعة»', `سيُحدَّد «تمت المراجعة» في موقع الطلاب لـ ${ids.length} طالب موجودين في EMIS (بالاسم الرباعي). متابعة؟`, [
      { text: 'إلغاء', style: 'cancel' },
      {
        text: 'تحديد',
        onPress: () => {
          setCmp(c => ({ ...c, mark: { running: true, done: 0, total: ids.length, ok: 0, already: 0, failed: 0 } }));
          injectAct('site', '!!window.__emisMarkMany&&(window.__emisMarkMany(' + JSON.stringify(ids) + '),true)', 'cmp-mark:site');
        },
      },
    ]);
  };
  const onMarkManyProgress = (raw: string) => {
    let m: { running: boolean; done: number; total: number; ok: number; already: number; failed: number; error?: string };
    try {
      m = JSON.parse(raw);
    } catch {
      return;
    }
    setCmp(c => ({ ...c, mark: m }));
    if (!m.running) {
      toast(`حُدّد «تمت المراجعة» لـ ${m.ok} طالب` + (m.failed ? ` · فشل ${m.failed}` : ''));
      if (existingRef.current) setTimeout(compareSite, 600);
    }
  };

  /* (v8.46) خيار Excel محذوف */
  const onGenericStatus = (raw: string) => {
    let r: { ok: number; miss: string[]; fail: string[]; row: number };
    try {
      r = JSON.parse(raw);
    } catch {
      return;
    }
    setExcelBusy(false);
    setExcel(d =>
      d ? { ...d, status: { ...d.status, [r.row]: { ok: r.ok, miss: r.miss || [], fail: r.fail || [], t: Date.now() } }, selected: r.fail?.length ? r.row : Math.min(d.rows.length - 1, r.row + 1) } : d,
    );
    toast(`Excel صف ${r.row + 1}: عُبّئ ${r.ok}` + (r.fail?.length ? ` · ✖ ${r.fail.length}` : '') + ' — راجع واحفظ في EMIS');
  };

  /* ---------- الرسائل القادمة من الصفحات ---------- */
  // (v8.81) المعالج يُعاد إنشاؤه كل مرة ويُستدعى من غلاف ثابت، فيرى دائماً أحدث حالة للتطبيق
  // (كان محفوظاً من أول فتح فيقرأ قيماً قديمة، مثل نافذة تصحيح المكان)
  const handleMessage =
    (pane: Pane) => (e: WebViewMessageEvent) => {
      const m = parseBridgeMessage(e.nativeEvent.data);
      if (!m) return;
      const self = views[pane].current;
      const other = views[pane === 'site' ? 'emis' : 'site'].current;

      switch (m.__gm) {
        case 'hello':
          self?.injectJavaScript(syncAndBootJs(store.current));
          return;
        case 'log':
          addError(pane, m.level, m.msg);
          return;
        case 'bar':
          setBarLog(prev => (prev[pane] === m.log ? prev : { ...prev, [pane]: m.log }));
          return;
        case 'act': {
          if (m.ok) return;
          if (m.action === 'roster-school:site') return;
          if (m.action === 'where:emis') return void onWhere(-1);
          if (m.action === 'roster:emis') {
            if (rosterTimer.current) clearTimeout(rosterTimer.current);
            setRoster(r => ({ ...r, running: false, error: 'سجّل الدخول وافتح «إدارة الطلاب» في EMIS' }));
            return;
          }
          if (m.action === 'places:site' || m.action === 'places:emis') {
            if (placeTimer.current) clearTimeout(placeTimer.current);
            setPlaceFix(p => ({ ...p, step: 'error', error: m.action === 'places:site' ? 'افتح صفحة المنسق في موقع الطلاب' : 'سجّل الدخول وافتح «إدارة الطلاب» في EMIS' }));
            return;
          }
          if (m.action === 'stats:site' || m.action === 'stats:emis') {
            const src = m.action === 'stats:site' ? 'site' : 'emis';
            setStats(x => ({ ...x, [src]: { running: false, error: src === 'site' ? 'افتح صفحة المنسق في موقع الطلاب' : 'سجّل الدخول وافتح «إدارة الطلاب» في EMIS' } }));
            return;
          }
          if (m.action === 'students:site') {
            setTransfer(t => ({ ...t, loading: false, error: 'افتح صفحة المنسق في موقع الطلاب' }));
            return;
          }
          if (m.action === 'move:site' || m.action === 'move:emis') {
            const emisMoved = moveRef.current?.emisMoved;
            endMove();
            Alert.alert('لم يُنقل', m.action === 'move:site' ? 'افتح صفحة المنسق في موقع الطلاب' + (emisMoved ? '\n\nتنبيه: نُقل في EMIS.' : '') : 'افتح «إدارة الطلاب» في EMIS');
            return;
          }
          if (m.action === 'fix:emis' || m.action === 'fix:site') {
            if (fixTimer.current) clearTimeout(fixTimer.current);
            setFixing(null);
            Alert.alert('لم يُصحَّح', m.action === 'fix:site' ? 'افتح صفحة المنسق في موقع الطلاب' : 'افتح «إدارة الطلاب» في EMIS');
            return;
          }
          if (m.action === 'audit:emis' || m.action === 'audit:site') {
            if (auditTimer.current) clearTimeout(auditTimer.current);
            const why = m.action === 'audit:site' ? 'المساعد غير جاهز في موقع الطلاب — افتح صفحة المنسق' : 'المساعد غير جاهز في EMIS — سجّل الدخول وافتح «إدارة الطلاب»';
            setAudit(a => ({ ...a, running: false, error: why }));
            return;
          }
          if (m.action === 'cmp-list:emis') compareFail('المساعد غير جاهز في EMIS — سجّل الدخول وافتح «إدارة الطلاب»');
          else if (m.action === 'cmp-site:site') compareFail('المساعد غير جاهز في موقع الطلاب — افتح صفحة المنسق');
          else if (m.action === 'cmp-mark:site') {
            setCmp(c => ({ ...c, mark: undefined }));
            toast('افتح صفحة المنسق في موقع الطلاب');
          } else if (m.action === 'generic:emis') {
            setExcelBusy(false);
            toast('افتح EMIS وسجّل الدخول وافتح النموذج، ثم «تعبئة»');
          }
          return;
        }
        case 'set': {
          const v = m.v;
          if (!APP_RESULT.has(m.k)) {
            store.current[m.k] = v;
            persistStore();
          }
          const str = typeof v === 'string' && v ? v : '';
          if (pane === 'site') {
            // طلب زر «إرسال إلى EMIS»: يتولاه التطبيق فقط (لا يُمرَّر لـ EMIS حتى لا يُسجَّل مرتين)
            if (m.k === K_SEND) return void (str && onSendRequest(str));
            if (m.k === 'emis_site_places_v1') {
              // يُستخدم لتصحيح المكان فقط (v8.54: اسم المدرسة من EMIS حصراً)
              if (placeFix.visible && placeFix.step === 'site') onSitePlaces(str);
              return;
            }
            if (m.k === 'emis_site_students_v1') {
              try {
                const r = JSON.parse(str || '{}');
                setTransfer(t => ({ ...t, loading: false, list: r.list || [], error: r.ok ? undefined : r.error || 'تعذّرت القراءة' }));
              } catch {
                /* ignore */
              }
              return;
            }
            if (m.k === K_AUDIT) return void (str && onAudit(str));
            if (m.k === 'emis_fix_v1') return void (str && onFixResult(str));
            if (m.k === 'emis_stats_v1') return void (str && onStats(str));
            if (m.k === 'emis_move_v1') return void (str && onMoveResult(str));
            if (m.k === 'emis_place_v1') return void (str && onPlace(str));
            if (m.k === 'emis_cache_v1') return void (str && onCache(str));
            if (m.k === 'emis_where_v1') {
              try {
                onWhere(Number(JSON.parse(str || '{}').schoolId) || 0);
              } catch {
                /* ignore */
              }
              return;
            }
            if (m.k === K_UPD) return void (str && onUpdRequest(str));
            if (m.k === K_CMP) return void (str && onCompareResult(str));
            if (m.k === K_MARKMANY) return void (str && onMarkManyProgress(str));
            if (m.k === K_MARK) {
              try {
                const r = JSON.parse(str);
                if (r.res !== 'ok' && r.res !== 'already') addError('site', 'warn', `[EMIS app] لم أستطع تحديد «تمت المراجعة» في موقعك (${r.res}) — حدده يدوياً: ${r.k}`);
              } catch {
                /* ignore */
              }
              return;
            }
            // أوامر السكربت القديمة من موقع الطلاب لا تُرسل لـ EMIS (الإرسال يتم من التطبيق)
            if (SITE_ONLY.has(m.k)) return;
          } else {
            if (m.k === K_GSTAT) return void (str && onGenericStatus(str));
            if (m.k === K_AUDIT) return void (str && onAudit(str));
            if (m.k === 'emis_fix_v1') return void (str && onFixResult(str));
            if (m.k === 'emis_stats_v1') return void (str && onStats(str));
            if (m.k === 'emis_move_v1') return void (str && onMoveResult(str));
            if (m.k === 'emis_place_v1') return void (str && onPlace(str));
            if (m.k === 'emis_cache_v1') return void (str && onCache(str));
            if (m.k === 'emis_where_v1') {
              try {
                onWhere(Number(JSON.parse(str || '{}').schoolId) || 0);
              } catch {
                /* ignore */
              }
              return;
            }
            if (m.k === K_EXIST) return void (str && onEmisList(str));
            if (m.k === 'emis_rec_v1') return void (str && onRec(str));
            if (m.k === 'emis_staff_v1') return void (str && onStaff(str));
            if (m.k === 'emis_transfers_v1') return void (str && onTransfers(str));
            if (m.k === 'emis_dry_v1') return void (str && onDry(str));
            if (m.k === 'emis_one_v1') return void (str && onOne(str));
            if (m.k === 'emis_save_v1') return void (str && onSaveResult(str));
            if (m.k === 'emis_add_v1') return void (str && onAddResult(str));
            if (m.k === 'emis_arch_v1') return void (str && onArch(str));
            if (m.k === 'emis_syncrec_v1') return void (str && onSyncRec(str));
            if (m.k === 'emis_menu_v1') return void (str && onMenu(str));
            if (m.k === 'emis_att_v1') return void (str && onAtt(str));
            if (m.k === 'emis_grades_v1') return void (str && onGrades(str));
            if (m.k === 'emis_logo_v1') return void (str && onSchoolLogo(str));
            // نتيجة EMIS لا تُرسل لموقع الطلاب (حتى لا يحدد «تمت المراجعة» لطالب آخر مفتوح هناك)
            if (m.k === K_STATUS) return void (str && onEmisStatus(str));
          }
          other?.injectJavaScript(remoteSetJs(m.k, v));
          return;
        }
      }
    };
  const handleMessageRef = useRef(handleMessage);
  handleMessageRef.current = handleMessage;
  const onMessage = useCallback((pane: Pane) => (e: WebViewMessageEvent) => handleMessageRef.current(pane)(e), []);

  const onNav = useCallback(
    (pane: Pane) => (n: WebViewNavigation) => {
      canBack.current[pane] = n.canGoBack;
    },
    [],
  );

  /* ---------- زر الرجوع في أندرويد ---------- */
  // (v8.81) المعالج يُحدَّث كل مرة (يرى أحدث حالة) ويُسجَّل مرة واحدة
  const onBackPress = (): boolean => {
      if (pageRef.current !== 'web') {
        // (v8.57) داخل قسم في الأدوات: الرجوع إلى الأقسام أولاً
        if (pageRef.current === 'tools' && toolsBack.current?.()) return true;
        if (pageRef.current === 'archive') {
          if (archRef.current.running) emisRef.current?.injectJavaScript('window.__emisArchiveStop&&window.__emisArchiveStop();true;');
          setArch(a => ({ ...a, visible: false, running: false }));
          if (!showToolsRef.current) setShowHome(true);
          return true;
        }
        if (pageRef.current === 'people') {
          if (peopleRef.current.one) setPeople(p => ({ ...p, one: undefined }));
          else if (peopleBack.current?.()) return true;
          else {
            setPeople(p => ({ ...p, visible: false }));
            if (!showToolsRef.current) setShowHome(true);
          }
          return true;
        }
        if (pageRef.current === 'home') return false;
        if (pageRef.current === 'grades') {
          const g = grdRef.current;
          if (g.focus) { setGrd(x => ({ ...x, focus: undefined })); return true; }
          grdClose(() => { setGrd(x => ({ ...x, visible: false })); setShowHome(true); });
          return true;
        }
        if (pageRef.current === 'attendance' || pageRef.current === 'stats' || pageRef.current === 'transfers') {
          const close = () => {
            setAtt(a => ({ ...a, visible: false }));
            setStatsOn(false);
            setTr(t => ({ ...t, visible: false }));
            setShowHome(true);
          };
          if (pageRef.current === 'attendance') attGuard(close);
          else close();
          return true;
        }
        if (pageRef.current === 'services') {
          setServices(x => ({ ...x, visible: false }));
          setShowHome(true);
          return true;
        }
        if (pageRef.current === 'tools') setShowHome(true);
        setShowTools(false);
        setShowSettings(false);
        return true;
      }
      const p = activeRef.current;
      if (p === 'excel') {
        setActive('site');
        return true;
      }
      // (v8.62) صفحة فُتحت من «خدمات EMIS»: الرجوع إلى الخدمات
      if (p === 'emis' && emisFromServices.current) {
        backToServices();
        return true;
      }
      if (canBack.current[p]) {
        views[p].current?.goBack();
        return true;
      }
      // (v8.58) من الموقع أو EMIS: الرجوع إلى الرئيسية
      setShowHome(true);
      return true;
  };
  const onBackRef = useRef(onBackPress);
  onBackRef.current = onBackPress;
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => onBackRef.current());
    return () => sub.remove();
  }, []);

  /* ---------- السجل والتصدير ---------- */
  const buildLogText = () => {
    const s = settingsRef.current;
    return [
      `سجل بوابة EMIS (التطبيق v${APP_VERSION} · السكربت v${scriptRef.current?.version || '?'})`,
      `وضع الكمبيوتر: ${s.desktopEmis ? 'مفعّل' : 'غير مفعّل'} — قوائم كالكمبيوتر: ${s.desktopUA ? 'نعم' : 'لا'}`,
      `المدارس: ${normalizedSchools(s.schools).map(r => `${r.key || 'الباقي'}=${r.mode === 'form' ? 'استمارة' : [r.gov, r.place, r.city].filter(Boolean).join('/')}`).join(' | ')}`,
      '',
      '===== آخر العمليات =====',
      ...opsRef.current.slice(-15).map(o => `${new Date(o.t).toLocaleString()} ${o.result === 'ok' ? '✔' : '✖'} ${o.name} ${o.reason}`),
      '',
      '===== EMIS =====',
      barLog.emis || '(فارغ)',
      '',
      '===== موقع الطلاب =====',
      barLog.site || '(فارغ)',
      '',
      '===== الأخطاء =====',
      ...errors.map(l => `${new Date(l.t).toLocaleTimeString()} [${l.pane}] ${l.level}: ${l.msg}`),
    ]
      .join('\n')
      .slice(-60000);
  };
  const exportOps = async (list: Op[]) => {
    try {
      const { headers, rows } = opsToRows(list);
      const uri = (FileSystem.cacheDirectory || '') + 'emis-log.xlsx';
      await FileSystem.writeAsStringAsync(uri, toXlsxBase64(headers, rows, 'السجل'), { encoding: FileSystem.EncodingType.Base64 });
      await Sharing.shareAsync(uri, { mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', dialogTitle: 'سجل العمليات' });
    } catch (e) {
      Alert.alert('تعذّر التصدير', (e as Error)?.message || '');
    }
  };

  const reload = (p: Pane) => setReloadKey(k => ({ ...k, [p]: k[p] + 1 }));

  /* ===================== (v8.34) نسخة EMIS في الهاتف: تُقرأ في الخلفية بصمت، والأدوات تفتح منها فوراً ===================== */
  // live: يعرض النسخة المحفوظة فوراً ثم يزامن الطلاب الجدد ويعيد النتيجة · quick: مزامنة سريعة (الجدد فقط)
  type CacheResult = { rows?: RosterRow[]; t?: number; error?: string; school?: string; fetched?: number[]; smart?: boolean };
  type CacheWaiter = { force?: boolean; live?: boolean; quick?: boolean; smart?: boolean; onSync?: (on: boolean) => void; onProgress?: (done: number, total: number) => void; onDone: (r: CacheResult) => void };
  const cacheStore = useRef<Record<string, { t: number; rows: RosterRow[]; school?: string }>>({});
  const cacheRun = useRef(false);
  const cacheWaiters = useRef<CacheWaiter[]>([]);
  const cacheTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const whereWaiters = useRef<((id: number) => void)[]>([]);
  const whereTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    afterStart(400, () =>
      AsyncStorage.getItem(K_CACHE_APP)
        .then(v => {
          if (v) cacheStore.current = JSON.parse(v) || {};
          // (v8.77) قائمة الطلاب من آخر مدرسة محفوظة فوراً عند الفتح (الإحصاء والكشوف لا تنتظر مزامنة)
          const last = Object.values(cacheStore.current).sort((a, b) => b.t - a.t)[0];
          if (last?.rows?.length) setRoster(r => (r.rows?.length ? r : { ...r, rows: last.rows, cachedAt: last.t, school: r.school || last.school }));
        })
        .catch(() => {}),
    );
  }, []);
  /** (v8.54) اسم المدرسة في كل الكشوفات والاستمارات: من EMIS حصراً */
  const noteSchool = (sc?: string) => {
    if (sc) setRoster(r => (r.school === sc ? r : { ...r, school: sc }));
  };
  const flushCache = (r: CacheResult) => {
    noteSchool(r.school);
    const ws = cacheWaiters.current;
    cacheWaiters.current = [];
    ws.forEach(w => w.onDone(r));
  };
  const armCache = () => {
    if (cacheTimer.current) clearTimeout(cacheTimer.current);
    cacheTimer.current = setTimeout(() => {
      cacheRun.current = false;
      flushCache({ error: 'EMIS لا يرد — سجّل الدخول وافتح «إدارة الطلاب» ثم أعد المحاولة' });
    }, 60000);
  };
  /** أي مدرسة مفتوحة الآن في EMIS (0 = ليست «إدارة الطلاب»، -1 = لا رد) */
  const whereThen = (cb: (id: number) => void) => {
    whereWaiters.current.push(cb);
    if (whereWaiters.current.length > 1) return;
    if (whereTimer.current) clearTimeout(whereTimer.current);
    whereTimer.current = setTimeout(() => onWhere(-1), 6000);
    injectAct('emis', '!!window.__emisWhere&&window.__emisWhere()', 'where:emis');
  };
  const onWhere = (id: number) => {
    if (whereTimer.current) clearTimeout(whereTimer.current);
    if (id >= 0) setEmisOk(id > 0);
    // (v8.83) تغيّرت المدرسة المفتوحة في EMIS: امسح كادر وطلاب المدرسة السابقة من الذاكرة
    // حتى لا تختلط في الإحصاء والكشوف والتغييرات (كانت أرقام معلمي مدرسة أخرى تظهر بلا أسماء)
    if (id > 0) {
      const c = emisCache.current;
      if (c.school !== id) {
        c.school = id;
        c.students = {};
        c.staff = {};
        c.staffSig = {};
        staffNames.current = {};
        const cs = cacheStore.current[String(id)];
        setRoster(r => ({ ...r, rows: cs?.rows || [], cachedAt: cs?.t, school: cs?.school || r.school }));
        saveHome({ students: undefined, teachers: undefined, staff: undefined, syncedAt: undefined });
        setDiff(null);
        AsyncStorage.removeItem(K_SNAP).catch(() => {});
        AsyncStorage.removeItem(K_DIFF).catch(() => {});
        saveEmisCacheSoon();
      }
    }
    const ws = whereWaiters.current;
    whereWaiters.current = [];
    ws.forEach(cb => cb(id));
  };
  /* (v8.74) mode: full = قراءة كل ملف · quick = الجدد فقط · smart = الجدد والمتغيّرون فقط (حسب بصمة القائمة)
     seed = النسخة المحفوظة في الهاتف (تُرسل للصفحة بدل حفظها في ذاكرة EMIS) */
  const startCacheRead = (mode: 'full' | 'quick' | 'smart' = 'full', seed?: RosterRow[]) => {
    if (cacheRun.current) return;
    cacheRun.current = true;
    armCache();
    const s = JSON.stringify(mode === 'full' ? [] : seed || []);
    emisRef.current?.injectJavaScript(
      mode === 'smart'
        ? `(function(){var s=${s};var f=window.__emisCacheSmart||window.__emisCache;f&&f(s);})();true;`
        : mode === 'quick'
          ? `(function(){var s=${s};var f=window.__emisCacheQuick||window.__emisCache;f&&f(s);})();true;`
          : 'window.__emisCache&&window.__emisCache();true;',
    );
  };
  /** بيانات EMIS للمدرسة المفتوحة: من الهاتف فوراً، أو قراءة (ظاهرة التقدم) إن لم تكن محفوظة */
  const withEmisData = (w: CacheWaiter) => {
    whereThen(id => {
      if (id <= 0) return w.onDone({ error: id === 0 ? 'افتح «إدارة الطلاب» للمدرسة في EMIS' : 'EMIS لا يرد — سجّل الدخول ثم أعد المحاولة' });
      const c = cacheStore.current[String(id)];
      if (c && !w.force && c.school) {
        noteSchool(c.school);
        w.onDone({ rows: c.rows, t: c.t, school: c.school });
        if (!w.live) return;
        // (v8.45) مزامنة سريعة في الخلفية: الطلاب الجدد يظهرون دون انتظار
        w.onSync?.(true);
        cacheWaiters.current.push({
          onDone: res => {
            w.onSync?.(false);
            if (!res.error) w.onDone(res);
          },
        });
        return startCacheRead('quick', c.rows);
      }
      cacheWaiters.current.push(w);
      startCacheRead(w.smart && c ? 'smart' : w.quick && c ? 'quick' : 'full', c?.rows);
    });
  };
  /** تحديث صامت في الخلفية (إن كانت النسخة قديمة، أو force بعد تعديل في EMIS) */
  const refreshCache = (force = false) => {
    if (cacheRun.current) return;
    whereThen(id => {
      if (id <= 0 || cacheRun.current) return;
      const c = cacheStore.current[String(id)];
      if (!force && c && Date.now() - c.t < CACHE_MAX_AGE) return;
      startCacheRead(c ? 'smart' : 'full', c?.rows);
    });
  };
  const refreshSoonTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const refreshCacheSoon = () => {
    if (refreshSoonTimer.current) clearTimeout(refreshSoonTimer.current);
    refreshSoonTimer.current = setTimeout(() => refreshCache(true), 20000);
  };
  const onCache = (raw: string) => {
    let r: { busy?: boolean; noPage?: boolean; running?: boolean; done?: number; total?: number; rows?: RosterRow[]; error?: string; schoolId?: number; t?: number; school?: string; fetched?: number[]; smart?: boolean };
    try {
      r = JSON.parse(raw);
    } catch {
      return;
    }
    if (r.busy) return armCache(); // قراءة أخرى جارية، ستصل نتيجتها
    if (r.noPage) {
      cacheRun.current = false;
      if (cacheTimer.current) clearTimeout(cacheTimer.current);
      return flushCache({ error: 'افتح «إدارة الطلاب» للمدرسة في EMIS' });
    }
    if (r.running) {
      armCache();
      cacheWaiters.current.forEach(w => w.onProgress?.(r.done || 0, r.total || 0));
      return;
    }
    cacheRun.current = false;
    if (cacheTimer.current) clearTimeout(cacheTimer.current);
    if (r.error || !r.rows || !r.schoolId) return flushCache({ error: r.error || 'تعذّرت القراءة' });
    const t = Date.now();
    cacheStore.current = { ...cacheStore.current, [String(r.schoolId)]: { t, rows: r.rows, school: r.school || '' } };
    // نحتفظ بآخر 8 مدارس فقط
    const keys = Object.keys(cacheStore.current).sort((a, b) => cacheStore.current[b].t - cacheStore.current[a].t);
    for (const k of keys.slice(8)) delete cacheStore.current[k];
    AsyncStorage.setItem(K_CACHE_APP, JSON.stringify(cacheStore.current)).catch(() => {});
    flushCache({ rows: r.rows, t, school: r.school || '', fetched: r.fetched, smart: r.smart });
  };
  // تحديث صامت: بعد التشغيل، وعند الرجوع للتطبيق، وكل 30 دقيقة
  const refreshCacheRef = useRef(refreshCache);
  refreshCacheRef.current = refreshCache;
  useEffect(() => {
    if (!ready) return;
    const t1 = setTimeout(() => refreshCacheRef.current(false), 20000);
    const iv = setInterval(() => refreshCacheRef.current(false), 30 * 60 * 1000);
    const sub = AppState.addEventListener('change', st => {
      if (st === 'active') setTimeout(() => refreshCacheRef.current(false), 5000);
    });
    return () => {
      clearTimeout(t1);
      clearInterval(iv);
      sub.remove();
    };
  }, [ready]);

  /* ===================== كشوفات الطلاب (من EMIS) ===================== */
  const armRoster = () => {
    if (rosterTimer.current) clearTimeout(rosterTimer.current);
    rosterTimer.current = setTimeout(() => setRoster(r => (r.running ? { ...r, running: false, error: 'EMIS لا يرد — سجّل الدخول وافتح «إدارة الطلاب» ثم أعد المحاولة' } : r)), 60000);
  };
  const loadRoster = (force = false) => {
    setRoster(r => ({ visible: true, running: true, done: 0, total: 0, school: r.school, syncing: false }));
    // اسم المدرسة لرأس الكشف (من موقع الطلاب إن كان مفتوحاً)
    withEmisData({
      force,
      quick: true,
      live: true,
      onSync: on => setRoster(r => ({ ...r, syncing: on })),
      onProgress: (done, total) => setRoster(r => ({ ...r, running: true, done, total })),
      onDone: res =>
        setRoster(r =>
          res.error
            ? { ...r, running: false, error: res.error }
            : { ...r, running: false, error: undefined, rows: res.rows, cachedAt: res.t, failed: (res.rows || []).filter(x => x.failed).length },
        ),
    });
  };
  const openRoster = () => loadRoster(false);
  /* ===================== (v8.56) الموظفون وملفات الطلاب (عرض من EMIS) ===================== */
  const studentRows = (rows: RosterRow[]): PersonRow[] =>
    rows
      .filter(r => !r.failed && r.id != null)
      .sort(rosterOrder)
      .map(r => ({ id: Number(r.id), name: studentName(r, '4') || r.full || '', sub: [r.stage, r.room].filter(Boolean).join(' · '), tags: [], group: r.stage || 'بدون صف', room: r.room || 'بدون شعبة' }));
  // ترتيب الطلاب: الصف ثم الشعبة ثم الاسم
  // (v8.81) اسم الترتيب يُحسب مرة لكل طالب (لا في كل مقارنة)
  const sortName = (r: RosterRow) => {
    let v = SORT_NAMES.get(r);
    if (v === undefined) SORT_NAMES.set(r, (v = studentName(r, '4') || r.full || ''));
    return v;
  };
  const rosterOrder = (a: RosterRow, b: RosterRow) => lc(String(a.gk || ''), String(b.gk || ''), 'en', true) || lc(String(a.rk || ''), String(b.rk || ''), 'ar', true) || lc(sortName(a), sortName(b));
  // أي انتقال إلى الموقع أو EMIS (من أي مكان في التطبيق) يُخفي الرئيسية
  const firstActive = useRef(true);
  useEffect(() => {
    if (firstActive.current) {
      firstActive.current = false;
      return;
    }
    setShowHome(false);
  }, [active]);
  /* ===================== (v8.59) أرشفة استمارات EMIS ===================== */
  useEffect(() => {
    AsyncStorage.getItem(K_FORM_STYLE)
      .then(v => v && setArch(a => ({ ...a, style: { ...a.style, ...JSON.parse(v) } })))
      .catch(() => {});
  }, []);
  // قائمة الموظفين للأرشفة = نفس قائمة «الموظفون»
  useEffect(() => {
    if (people.kind === 'staff') setArch(a => ({ ...a, staff: people.rows.map(r => ({ id: r.id, name: r.name, teacher: !!r.teacher })), listLoading: a.kind === 'staff' ? people.loading : a.listLoading, listError: a.kind === 'staff' ? people.error : a.listError }));
  }, [people.rows, people.kind, people.loading, people.error]);
  const archLoadStudents = (force = false) => {
    setArch(a => ({ ...a, listLoading: true, listError: undefined }));
    withEmisData({
      force,
      onDone: res => {
        if (res.error) return setArch(a => ({ ...a, listLoading: false, listError: res.error }));
        const students: ArchPerson[] = (res.rows || [])
          .filter(r => !r.failed && r.id != null)
          .sort(rosterOrder)
          .map(r => ({ id: Number(r.id), name: studentName(r, '4') || r.full || '', stage: r.stage || '', room: r.room || '' }));
        setArch(a => {
          const stage = a.stage && students.some(p => p.stage === a.stage) ? a.stage : students[0]?.stage || '';
          const room = students.some(p => p.stage === stage && p.room === a.room) ? a.room : students.find(p => p.stage === stage)?.room || '';
          return { ...a, listLoading: false, students, stage, room };
        });
      },
    });
  };
  const archLoadStaff = () => {
    setArch(a => ({ ...a, listLoading: true, listError: undefined }));
    whereThen(id => {
      if (id <= 0) return setArch(a => ({ ...a, listLoading: false, listError: id === 0 ? 'افتح المدرسة في EMIS أولاً' : 'EMIS لا يرد — سجّل الدخول ثم أعد المحاولة' }));
      setPeople(p => ({ ...p, kind: 'staff', loading: true, error: undefined, rows: p.kind === 'staff' ? p.rows : [], one: undefined }));
      emisRef.current?.injectJavaScript(staffListJs());
    });
  };
  const openArchive = () => {
    setShowSettings(false);
    setArch(a => ({ ...a, visible: true, error: undefined }));
    if (!archRef.current.students.length) archLoadStudents();
  };
  const archChange = (c: Partial<ArchiveState>) => {
    setArch(a => ({ ...a, ...c }));
    if (c.style) AsyncStorage.setItem(K_FORM_STYLE, JSON.stringify(c.style)).catch(() => {});
    if (c.kind === 'staff' && !(peopleRef.current.kind === 'staff' && peopleRef.current.rows.length)) archLoadStaff();
    if (c.kind === 'students' && !archRef.current.students.length) archLoadStudents();
  };
  const archFmt = useRef<'pdf' | 'word'>('pdf');
  const archMake = (fmt: 'pdf' | 'word') => {
    const sel = archSelection(archRef.current);
    if (!sel.length) return;
    archFmt.current = fmt;
    setArch(a => ({ ...a, running: true, done: 0, total: sel.length, error: undefined }));
    const kind = archRef.current.kind === 'staff' ? 'staff' : 'student';
    emisRef.current?.injectJavaScript(`window.__emisArchive&&window.__emisArchive(${JSON.stringify(kind)},${JSON.stringify(sel.map(p => p.id))},${sel.length <= PHOTO_LIMIT});true;`);
  };
  const onArch = async (raw: string) => {
    let r: { running?: boolean; done?: number; total?: number; error?: string; recs?: Record<string, unknown>; opts?: Record<string, [string, string][]>; images?: Record<string, string>; failed?: number[] };
    try {
      r = JSON.parse(raw);
    } catch {
      return;
    }
    if (!archRef.current.running) return;
    if (r.running) return setArch(a => ({ ...a, done: r.done, total: r.total || a.total }));
    if (r.error || !r.recs) return setArch(a => ({ ...a, running: false, error: r.error || 'تعذّرت القراءة من EMIS' }));
    const a = archRef.current;
    const sel = archSelection(a);
    const people: FormPerson[] = sel.filter(p => r.recs![p.id]).map(p => ({ id: p.id, rec: r.recs![p.id], image: r.images?.[p.id], stage: p.stage, room: p.room }));
    const fmt = archFmt.current;
    setArch(x => ({ ...x, running: false, busy: fmt }));
    const school = schoolRef.current;
    const kind = a.kind;
    const what =
      kind === 'staff'
        ? a.scope === 'teachers'
          ? 'المعلمون'
          : a.scope === 'admins'
            ? 'الإداريون'
            : 'الموظفون'
        : a.scope === 'school'
          ? school || 'المدرسة'
          : a.scope === 'stage'
            ? a.stage
            : `${a.stage} ${a.room}`;
    const fname = `استمارات EMIS - ${what}`.replace(/[\\/:*?"<>|]/g, '-').trim();
    // (v8.63) البطاقة المدرسية: 10 بطاقات في الصفحة
    if (kind === 'students' && a.doc === 'cards') {
      setArch(x => ({ ...x, busy: 'pdf' }));
      try {
        const f = await loadFontsB64();
        const pick = (o: unknown, path: string) => path.split('.').reduce<unknown>((v, k) => (v && typeof v === 'object' ? (v as Record<string, unknown>)[k] : undefined), o);
        const cards = people.map(p => {
          const dob = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(pick(p.rec, 'dateOfBirth') || ''));
          return {
            name: sel.find(x => x.id === p.id)?.name || '',
            stage: p.stage || '',
            room: p.room || '',
            birth: dob ? `${dob[1]}/${dob[2]}/${dob[3]}` : '',
            idNo: String(pick(p.rec, 'identification.idNumber') || ''),
            gender: '',
            image: p.image,
          };
        });
        await sharePdf(cardsHtml(cards, school, a.style.theme, f.r, f.b), `البطاقات المدرسية - ${what}`);
        if (r.failed?.length) toast(`تعذّرت قراءة ${r.failed.length} ملف من EMIS — لم تُضمَّن`);
      } catch (e) {
        Alert.alert('تعذّر إنشاء البطاقات', (e as Error)?.message || '');
      } finally {
        setArch(x => ({ ...x, busy: '' }));
      }
      return;
    }
    try {
      if (fmt === 'word') {
        const uri = (FileSystem.cacheDirectory || '') + fname + '.docx';
        await FileSystem.writeAsStringAsync(uri, formsDocxBase64(kind, people, r.opts || {}, school, a.style), { encoding: FileSystem.EncodingType.Base64 });
        await Sharing.shareAsync(uri, { mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', dialogTitle: fname });
      } else {
        const f = await loadFontsB64();
        const { uri } = await Print.printToFileAsync({ html: formsHtml(kind, people, r.opts || {}, school, a.style, f.r, f.b), width: 595, height: 842 });
        const dest = (FileSystem.cacheDirectory || '') + fname + '.pdf';
        await FileSystem.deleteAsync(dest, { idempotent: true }).catch(() => {});
        await FileSystem.moveAsync({ from: uri, to: dest });
        await Sharing.shareAsync(dest, { mimeType: 'application/pdf', dialogTitle: fname, UTI: 'com.adobe.pdf' });
      }
      if (r.failed?.length) toast(`تعذّرت قراءة ${r.failed.length} ملف من EMIS — لم تُضمَّن`);
    } catch (e) {
      Alert.alert('تعذّر إنشاء الاستمارات', (e as Error)?.message || '');
    } finally {
      setArch(x => ({ ...x, busy: '' }));
    }
  };

  const saveHome = (c: Partial<HomeCounts>) =>
    setHomeCounts(h => {
      const n = { ...h, ...c };
      AsyncStorage.setItem(K_HOME_APP, JSON.stringify(n)).catch(() => {});
      return n;
    });
  useEffect(() => {
    AsyncStorage.getItem(K_HOME_APP)
      .then(v => v && setHomeCounts(JSON.parse(v)))
      .catch(() => {});
  }, []);
  useEffect(() => {
    if (roster.rows) saveHome({ students: roster.rows.filter(r => !r.failed).length });
  }, [roster.rows]);
  // فتح القائمة: بدون قراءة جديدة إن كانت مقروءة من قبل
  const openPeople = (kind: PeopleKind, only?: 'teachers' | 'admins') => {
    setShowSettings(false);
    if (peopleRef.current.kind === kind && peopleRef.current.rows.length && !peopleRef.current.error) return setPeople(p => ({ ...p, visible: true, only, one: undefined }));
    loadPeople(kind, only);
  };
  const loadPeople = (kind: PeopleKind, only?: 'teachers' | 'admins') => {
    setPeople(p => ({ visible: true, kind, only, loading: true, rows: p.kind === kind ? p.rows : [], school: roster.school }));
    if (kind === 'staff') {
      whereThen(id => {
        if (id <= 0) return setPeople(p => ({ ...p, loading: false, error: id === 0 ? 'افتح المدرسة في EMIS («إدارة الطلاب») ثم اضغط مزامنة' : 'EMIS لا يرد — سجّل الدخول ثم أعد المحاولة' }));
        emisRef.current?.injectJavaScript(staffListJs());
      });
      return;
    }
    withEmisData({
      live: true,
      onSync: on => setPeople(p => ({ ...p, syncing: on })),
      onDone: res => setPeople(p => (res.error ? { ...p, loading: false, error: res.error } : { ...p, loading: false, error: undefined, rows: studentRows(res.rows || []), school: res.school || p.school })),
    });
  };
  const onStaff = (raw: string) => {
    let r: { running?: boolean; error?: string; rows?: { id: number; sig?: string; keep?: boolean; name: string; isTeacher: boolean; classification: string; status: string; type: string; job: string; rec?: unknown }[] };
    try {
      r = JSON.parse(raw);
    } catch {
      return;
    }
    if (r.error) {
      if (syncRef.current.running) syncFail('staff', r.error || 'تعذّرت القراءة');
      return setPeople(p => ({ ...p, loading: false, details: false, error: r.error || 'تعذّرت القراءة' }));
    }
    if (!r.rows) return;
    // (v8.74) من لم يتغيّر: ملفه من المحفوظ في الهاتف — ومن قُرئ ملفه: يُحفظ مع بصمته
    const ec = emisCache.current;
    r.rows.forEach(e => {
      if (!e.rec && ec.staff[e.id]) e.rec = ec.staff[e.id];
    });
    if (!r.running) {
      const fresh = r.rows.filter(e => !e.keep && e.rec);
      fresh.forEach(e => {
        ec.staff[e.id] = e.rec;
        if (e.sig) ec.staffSig = { ...(ec.staffSig || {}), [e.id]: e.sig };
      });
      if (fresh.length && !syncRef.current.running) saveEmisCacheSoon();
    }
    const rows: PersonRow[] = r.rows.map(e => staffRow(e)).sort((a, b) => lc(a.name, b.name));
    setPeople(p => ({ ...p, loading: false, details: !!r.running, error: undefined, rows }));
    if (!r.running) {
      saveHome({ teachers: rows.filter(x => x.teacher).length, staff: rows.filter(x => !x.teacher).length });
      if (syncRef.current.running) {
        diffStaff(r.rows.map(e => ({ id: e.id, name: e.name })));
        syncStep('staff', 'ok', String(rows.length));
        syncLists();
      }
    }
  };
  /* (v8.61) المزامنة الشاملة من EMIS (قراءة فقط) — خطوات متتالية، وكل ما يُسحب يُحفظ في ذاكرة الهاتف فقط:
     1) قائمة الطلاب (الصفوف والشعب)  2) ملف كل طالب كاملاً  3) المعلمون والموظفون وملفاتهم  4) قوائم اختيارات EMIS
     لإضافة شيء جديد مستقبلاً: خطوة جديدة في SYNC_STEPS ثم استدعاؤها بعد السابقة */
  const SYNC_STEPS: { key: string; label: string }[] = [
    { key: 'students', label: 'الطلاب' },
    { key: 'records', label: 'ملفات الطلاب' },
    { key: 'staff', label: 'المعلمون والموظفون' },
    { key: 'lists', label: 'قوائم EMIS' },
  ];
  const syncTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const syncArm = () => {
    if (syncTimer.current) clearTimeout(syncTimer.current);
    syncTimer.current = setTimeout(() => {
      if (!syncRef.current.running) return;
      const cur = syncRef.current.steps.find(x => x.st === 'run');
      syncFail(cur?.key || 'students', 'EMIS لا يرد — سجّل الدخول ثم أعد المزامنة');
    }, 120000);
  };
  const syncStep = (key: string, st: SyncStep, note?: string) => {
    syncArm();
    setSync(x => ({ ...x, steps: x.steps.map(it => (it.key === key ? { ...it, st, note } : it)) }));
  };
  const syncFail = (key: string, error: string) => {
    if (syncTimer.current) clearTimeout(syncTimer.current);
    setSync(x => ({ running: false, error, steps: x.steps.map(it => (it.key === key ? { ...it, st: 'err' } : it)) }));
    saveEmisCache();
  };
  const syncDone = () => {
    if (syncTimer.current) clearTimeout(syncTimer.current);
    setSync(x => ({ ...x, running: false, error: undefined }));
    saveHome({ syncedAt: Date.now() });
    saveEmisCache();
    if (!syncQuiet.current) toast('تمت المزامنة من EMIS');
    setTimeout(() => loadTransfers(), 1500); // (v8.78) الوارد والصادر بعد كل مزامنة
    if (attRef.current.stages.length) loadToday(true);
    else attLoadClasses();
  };
  /* (v8.68) مزامنة تلقائية مخفية: عند فتح التطبيق، وعند الرجوع إليه بعد 15 دقيقة أو أكثر من آخر مزامنة.
     EMIS يعمل في الخلفية بآخر مدرسة فُتحت — لا حاجة لفتح EMIS أو المدرسة */
  const autoSyncAt = useRef(0);
  const autoSync = () => {
    if (!emisOkRef.current || syncRef.current.running) return;
    const last = Math.max(homeCountsRef.current.syncedAt || 0, autoSyncAt.current);
    if (Date.now() - last < 15 * 60000) return;
    autoSyncAt.current = Date.now();
    syncAll(true);
  };
  const autoSyncRef = useRef(autoSync);
  autoSyncRef.current = autoSync;
  useEffect(() => {
    if (emisOk) setTimeout(() => autoSyncRef.current(), 2500);
  }, [emisOk]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', st => {
      if (st === 'active') setTimeout(() => (emisOkRef.current ? autoSyncRef.current() : whereThen(() => {})), 1500);
    });
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  /* (v8.74) المزامنة الذكية: تُقرأ ملفات الجدد والمتغيّرين فقط، والمحفوظ يبقى. quiet = تلقائية مخفية */
  const syncAll = (quiet = false) => {
    if (syncRef.current.running) return;
    syncQuiet.current = quiet === true;
    setSync(() => ({ running: true, quiet: syncQuiet.current, steps: SYNC_STEPS.map(x => ({ ...x, st: 'wait' as SyncStep })) }));
    syncStep('students', 'run');
    withEmisData({
      force: true,
      live: true,
      smart: true,
      onDone: res => {
        if (res.error) return syncFail('students', res.error);
        const rows = (res.rows || []).filter(r => !r.failed && r.id != null);
        setRoster(r => ({ ...r, running: false, error: undefined, rows: res.rows, cachedAt: res.t, school: res.school || r.school }));
        if (peopleRef.current.kind === 'students') setPeople(p => ({ ...p, rows: studentRows(res.rows || []), school: res.school || p.school }));
        syncStep('students', 'ok', String(rows.length));
        diffStudents(res.rows || []);
        // (v8.74) ملفات الطلاب: الجدد والمتغيّرون ومن ليس ملفه محفوظاً — ومن خرج من المدرسة يُحذف ملفه من الهاتف
        const c = emisCache.current;
        const here = new Set(rows.map(r => Number(r.id)));
        Object.keys(c.students).forEach(id => !here.has(Number(id)) && delete c.students[Number(id)]);
        const fetched = new Set((res.fetched || []).map(Number));
        const need = res.smart ? rows.map(r => Number(r.id)).filter(id => fetched.has(id) || !c.students[id]) : rows.map(r => Number(r.id));
        syncStep('records', 'run', `0/${need.length}`);
        emisRef.current?.injectJavaScript(`window.__emisArchive&&window.__emisArchive('students',${JSON.stringify(need)},false,'emis_syncrec_v1');true;`);
      },
    });
  };
  const syncStaff = () => {
    syncStep('staff', 'run');
    setPeople(p => ({ ...p, kind: 'staff', loading: true, error: undefined, rows: p.kind === 'staff' ? p.rows : [], one: undefined }));
    whereThen(id => {
      if (id <= 0) {
        setPeople(p => ({ ...p, loading: false }));
        return syncFail('staff', id === 0 ? 'افتح المدرسة في EMIS ثم أعد المزامنة' : 'EMIS لا يرد — سجّل الدخول ثم أعد المحاولة');
      }
      emisRef.current?.injectJavaScript(staffListJs());
    });
  };
  const syncLists = () => {
    syncStep('lists', 'run');
    emisRef.current?.injectJavaScript(`window.__emisArchive&&window.__emisArchive('staff',[],false,'emis_syncrec_v1');true;`);
  };
  // نتائج ملفات الطلاب الكاملة / قوائم الاختيارات (تُستدعى من رسائل EMIS: تستعمل المراجع فقط)
  const onSyncRec = (raw: string) => {
    let r: { kind?: string; running?: boolean; done?: number; total?: number; error?: string; recs?: Record<string, unknown>; opts?: Opts; failed?: number[] };
    try {
      r = JSON.parse(raw);
    } catch {
      return;
    }
    if (!syncRef.current.running) return;
    const staff = r.kind === 'staff';
    const key = staff ? 'lists' : 'records';
    if (r.error) return syncFail(key, r.error);
    if (r.running) return syncStep(key, 'run', `${r.done || 0}/${r.total || 0}`);
    const c = emisCache.current;
    if (staff) c.optsStaff = { ...c.optsStaff, ...(r.opts || {}) };
    else {
      c.optsStudents = { ...c.optsStudents, ...(r.opts || {}) };
      Object.entries(r.recs || {}).forEach(([id, rec]) => (c.students[Number(id)] = rec));
    }
    c.t = Date.now();
    syncStep(key, 'ok', staff ? '' : `${Object.keys(r.recs || {}).length ? `${Object.keys(r.recs || {}).length} جديد/محدّث` : 'لا جديد'}${r.failed?.length ? ` · تعذّر ${r.failed.length}` : ''}`);
    if (staff) syncDone();
    else syncStaff();
  };
  // (v8.58) سطر الموظف في القائمة: الاختصاص والتحصيل والمنصب والصورة والحقول الناقصة من سجله في EMIS
  const staffRow = (e: { id: number; name: string; isTeacher: boolean; classification?: string; job?: string; rec?: unknown }): PersonRow => {
    const rec = e.rec ? withStatus(e.rec) : undefined;
    const get = (path: string) => (rec ? rawValue(rec, { label: '', get: [path], ed: 'text' }) : '');
    const teacher = rec ? (get('isTeacher') ? get('isTeacher') === 'true' : e.isTeacher) : e.isTeacher;
    const spec = get('specialization');
    const role = get('currentPosition') || get('employeeCategory') || e.classification || '';
    return {
      id: e.id,
      name: e.name,
      teacher,
      group: teacher ? 'معلمون' : 'إداريون',
      sub: [teacher ? 'معلم' : get('jobDesignation') || e.job || 'موظف', spec].filter(Boolean).join(' · '),
      tags: [get('educationLevel'), role].filter(Boolean),
      rec,
      miss: rec ? missingFields(rec, STAFF_SECTIONS).length : undefined,
      hasImage: rec ? !!get('imageUrl') : undefined,
    };
  };
  const openPerson = (id: number) => {
    const kind = peopleRef.current.kind === 'staff' ? 'staff' : 'student';
    const row = peopleRef.current.rows.find(r => r.id === id);
    // (v8.61) يُعرض فوراً من المزامنة الشاملة ثم يُحدَّث من EMIS
    const c = emisCache.current;
    const cached = row?.rec || (kind === 'staff' ? c.staff[id] : c.students[id]);
    const opts = kind === 'staff' ? c.optsStaff : c.optsStudents;
    setPeople(p => ({ ...p, one: { id, loading: true, data: cached ? withStatus(cached) : undefined, opts: Object.keys(opts).length ? opts : undefined } }));
    emisRef.current?.injectJavaScript(`window.__emisGetOne&&window.__emisGetOne(${JSON.stringify(kind)},${Number(id)});true;`);
  };
  const onOne = (raw: string) => {
    let r: { id?: number; error?: string; data?: unknown; opts?: Record<string, [string, string][]>; image?: string; hasImage?: boolean; place?: number };
    try {
      r = JSON.parse(raw);
    } catch {
      return;
    }
    setPeople(p =>
      p.one && p.one.id === r.id
        ? {
            ...p,
            one: {
              ...p.one,
              loading: false,
              error: r.error,
              // (v8.67) الإضافة: المكان الافتراضي = مكان المدرسة (يمكن تغييره)
              data: r.data
                ? withStatus(r.data)
                : p.one.isNew && r.place
                  ? { ...(p.one.data as Record<string, unknown>), address: { ...((p.one.data as { address?: object })?.address || {}), countryStructureId: String(r.place) } }
                  : p.one.data,
              opts: r.opts || p.one.opts,
              image: r.image,
              hasImage: r.hasImage,
            },
          }
        : p,
    );
  };
  // (v8.58) حفظ تعديل شخص واحد في EMIS (بعد المراجعة)
  /* (v8.66) إضافة طالب أو معلم أو موظف جديد */
  const roomsList = (stages: AttStage[]): [string, string][] => stages.flatMap(st => st.rooms.map(r => [`${st.id}|${r.id}`, `${st.name} / ${r.name}`] as [string, string]));
  const openNew = () => {
    const p = peopleRef.current;
    const kind = p.kind === 'staff' ? 'staff' : 'student';
    const c = emisCache.current;
    const opts = kind === 'staff' ? c.optsStaff : c.optsStudents;
    const data = kind === 'staff' ? { employeeCategory: p.only === 'teachers' ? 'تدريسي' : '', _status: 'مستمر' } : {};
    if (kind === 'student' && !attRef.current.stages.length) attLoadClasses();
    setPeople(x => ({ ...x, one: { id: 0, isNew: true, loading: true, data, opts: Object.keys(opts).length ? opts : undefined, rooms: roomsList(attRef.current.stages) } }));
    emisRef.current?.injectJavaScript(`window.__emisGetOne&&window.__emisGetOne(${JSON.stringify(kind)},0);true;`);
  };
  const addPerson = (changes: SaveChange[], image: string | null) => {
    const one = peopleRef.current.one;
    if (!one) return;
    const kind = peopleRef.current.kind === 'staff' ? 'staff' : 'student';
    const rec: Record<string, unknown> = JSON.parse(JSON.stringify(one.data || {}));
    let room = '';
    changes.forEach(c => {
      if (c.path === '_room') return void (room = String(c.value));
      const ks = c.path.split('.');
      let o = rec;
      ks.slice(0, -1).forEach(k => (o = (o[k] && typeof o[k] === 'object' ? o[k] : (o[k] = {})) as Record<string, unknown>));
      o[ks[ks.length - 1]] = c.value;
    });
    setPeople(p => (p.one ? { ...p, one: { ...p.one, saving: true, saveError: undefined } } : p));
    if (personTimer.current) clearTimeout(personTimer.current);
    personTimer.current = setTimeout(() => setPeople(p => (p.one?.saving ? { ...p, one: { ...p.one, saving: false, saveError: 'EMIS لا يرد — تحقق في EMIS هل أُضيف قبل إعادة المحاولة' } } : p)), 90000);
    emisRef.current?.injectJavaScript(`window.__emisAddOne&&window.__emisAddOne(${JSON.stringify(kind)},${JSON.stringify(rec)},${JSON.stringify(image || '')},${JSON.stringify(room)});true;`);
  };
  const onAddResult = (raw: string) => {
    let r: { ok?: boolean; error?: string; name?: string };
    try {
      r = JSON.parse(raw);
    } catch {
      return;
    }
    if (personTimer.current) clearTimeout(personTimer.current);
    if (!r.ok) return setPeople(p => (p.one?.isNew ? { ...p, one: { ...p.one, saving: false, saveError: r.error || 'لم يُضف' } } : p));
    setPeople(p => (p.one?.isNew ? { ...p, one: undefined } : p));
    Alert.alert('تمت الإضافة في EMIS', `أُضيف «${r.name || ''}» إلى EMIS.`);
    const p = peopleRef.current;
    loadPeople(p.kind, p.only);
  };
  const savePerson = (changes: SaveChange[], image: string | null) => {
    const one = peopleRef.current.one;
    if (!one) return;
    if (one.isNew) return addPerson(changes, image);
    const kind = peopleRef.current.kind === 'staff' ? 'staff' : 'student';
    const ch: Record<string, string | boolean> = {};
    changes.forEach(c => (ch[c.path] = c.value));
    // (v8.81) يُرسل مباشرة إلى EMIS (بلا طابور) ويظهر «جارٍ الحفظ» حتى يرد EMIS
    setPeople(p => (p.one ? { ...p, one: { ...p.one, saving: true, saveError: undefined } } : p));
    if (personTimer.current) clearTimeout(personTimer.current);
    personTimer.current = setTimeout(() => setPeople(p => (p.one?.saving ? { ...p, one: { ...p.one, saving: false, saveError: 'EMIS لا يرد — تحقق من EMIS قبل إعادة المحاولة' } } : p)), 90000);
    whereThen(sid => {
      if (sid <= 0) {
        if (personTimer.current) clearTimeout(personTimer.current);
        return setPeople(p => (p.one?.saving ? { ...p, one: { ...p.one, saving: false, saveError: sid === 0 ? 'افتح المدرسة في EMIS ثم أعد الحفظ' : 'EMIS غير متصل — سجّل الدخول ثم أعد الحفظ' } } : p));
      }
      emisRef.current?.injectJavaScript(`window.__emisSaveOne&&window.__emisSaveOne(${JSON.stringify(kind)},${Number(one.id)},${JSON.stringify(ch)},${JSON.stringify(image || '')});true;`);
    });
  };
  /* ===================== (v8.78) الوارد والصادر ===================== */
  const goHomeRef = useRef<(k: HomeKey | 'home') => void>(() => {});
  const trSeen = useRef<Set<string>>(new Set());
  const trTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    AsyncStorage.multiGet([K_TRANSFERS, K_TR_SEEN])
      .then(([[, d], [, sn]]) => {
        if (sn) trSeen.current = new Set(JSON.parse(sn) || []);
        if (d) setTr(t => (t.data ? t : { ...t, data: JSON.parse(d) }));
      })
      .catch(() => {});
  }, []);
  const loadTransfers = () => {
    setTr(t => ({ ...t, loading: true, error: undefined }));
    if (trTimer.current) clearTimeout(trTimer.current);
    trTimer.current = setTimeout(() => setTr(t => (t.loading ? { ...t, loading: false, error: 'EMIS لا يرد — سجّل الدخول ثم اضغط تحديث' } : t)), 60000);
    whereThen(id => {
      if (id <= 0) {
        if (trTimer.current) clearTimeout(trTimer.current);
        return setTr(t => ({ ...t, loading: false, error: id === 0 ? 'افتح المدرسة في EMIS ثم اضغط تحديث' : 'EMIS لا يرد — سجّل الدخول ثم اضغط تحديث' }));
      }
      emisRef.current?.injectJavaScript('window.__emisTransfers&&window.__emisTransfers();true;');
    });
  };
  /* (v8.97) «تجربة الحفظ دون إرسال»: «حفظ» في نموذج النقل يُوقف داخل الهاتف ولا يصل إلى EMIS،
     ويُحفظ شكل الطلب (أسماء الحقول وأنواع القيم فقط) لبناء النقل من التطبيق */
  const [dryState, setDryState] = useState<'off' | 'starting' | 'armed' | 'captured'>('off');
  const dryRaw = useRef('');
  const dryRef = useRef<'off' | 'starting' | 'armed' | 'captured'>('off');
  dryRef.current = dryState;
  const dryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const shareDry = () => Share.share({ message: 'تجربة الحفظ دون إرسال (EMIS)\n' + dryRaw.current.slice(0, 90000) }).catch(() => {});
  const runDry = () => {
    if (dryState === 'armed' || dryState === 'captured') {
      Alert.alert('إنهاء التجربة', 'بعد الإنهاء يعود «حفظ» في EMIS يعمل عادياً. اضغط «إلغاء» في نموذج النقل أولاً إن كان مفتوحاً.', [
        { text: 'رجوع', style: 'cancel' },
        {
          text: 'إنهاء وإرسال النتيجة',
          onPress: () => {
            emisRef.current?.injectJavaScript('window.__emisDryStop&&window.__emisDryStop();true;');
            setDryState('off');
            if (dryRaw.current) shareDry();
          },
        },
      ]);
      return;
    }
    setDryState('starting');
    if (dryTimer.current) clearTimeout(dryTimer.current);
    dryTimer.current = setTimeout(() => {
      setDryState('off');
      toast('EMIS لا يرد — افتحه وسجّل الدخول ثم أعد المحاولة');
    }, 30000);
    emisRef.current?.injectJavaScript('window.__emisDryStart&&window.__emisDryStart();true;');
  };
  const onDry = (raw: string) => {
    let r: { state?: string; error?: string; blocked?: { api?: boolean }[] };
    try {
      r = JSON.parse(raw);
    } catch {
      return;
    }
    if (dryTimer.current) clearTimeout(dryTimer.current);
    dryRaw.current = raw;
    if (r.state === 'failed') {
      setDryState('off');
      Alert.alert('لم تبدأ التجربة', r.error || 'لم أستطع التأكد من إيقاف الحفظ. لا تضغط «حفظ» في EMIS.');
    } else if (r.state === 'armed') {
      if (dryRef.current === 'starting')
        Alert.alert('التجربة تعمل', 'افتح EMIS ← النقل ← «جديد»، املأ النموذج دون مرفقات، واضغط «حفظ».\n\nلن يصل شيء إلى EMIS، وسيظهر شريط أحمر أسفل الصفحة طوال التجربة. إن لم يظهر الشريط الأحمر فلا تضغط «حفظ».', [{ text: 'حسناً', onPress: () => goHomeRef.current('emis') }]);
      if (dryRef.current !== 'captured') setDryState('armed');
    } else if (r.state === 'captured') {
      setDryState('captured');
      Alert.alert('التُقط الحفظ ولم يُرسل', 'لم يصل شيء إلى EMIS. اضغط «إلغاء» في نموذج النقل، ثم أرسل النتيجة. لا تحتوي أسماء ولا أرقاماً ولا كلمات مرور.', [
        { text: 'لاحقاً', style: 'cancel' },
        { text: 'إرسال النتيجة', onPress: shareDry },
      ]);
    } else if (r.state === 'expired') {
      setDryState('off');
      toast('انتهت التجربة — «حفظ» في EMIS يعمل عادياً الآن');
    } else if (r.state === 'stopped') setDryState('off');
  };
  const onTransfers = (raw: string) => {
    let r: { ok?: boolean; error?: string; t?: number; school?: string; students?: TrData['students']; staff?: TrData['staff']; errors?: string[] };
    try {
      r = JSON.parse(raw);
    } catch {
      return;
    }
    if (trTimer.current) clearTimeout(trTimer.current);
    if (!r.ok || !r.students || !r.staff) return setTr(t => ({ ...t, loading: false, error: r.error || 'تعذّرت القراءة' }));
    const data: TrData = { t: r.t || Date.now(), school: r.school, students: r.students, staff: r.staff, errors: r.errors };
    setTr(t => ({ ...t, loading: false, error: undefined, data }));
    AsyncStorage.setItem(K_TRANSFERS, JSON.stringify(data)).catch(() => {});
    // تنبيه: من وصل جديداً (طالب أو معلم/موظف) ولم يُنبَّه عنه من قبل
    const fresh = [
      ...data.students.in.filter(x => x.pending && !trSeen.current.has('s' + x.id)).map(x => ({ k: 's' + x.id, line: `🎒 طالب: ${x.name}${x.from ? ` — من ${x.from}` : ''}` })),
      ...data.staff.in.filter(x => x.pending && !trSeen.current.has('e' + x.id)).map(x => ({ k: 'e' + x.id, line: `👤 معلم/موظف: ${x.name}${x.from ? ` — من ${x.from}` : ''}` })),
    ];
    if (fresh.length) {
      fresh.forEach(x => trSeen.current.add(x.k));
      AsyncStorage.setItem(K_TR_SEEN, JSON.stringify([...trSeen.current].slice(-500))).catch(() => {});
      Alert.alert(
        fresh.length === 1 ? '📥 وصلك نقل جديد' : `📥 وصلك ${fresh.length} نقل جديد`,
        `${fresh.slice(0, 6).map(x => x.line).join('\n')}${fresh.length > 6 ? `\n+${fresh.length - 6} آخرون` : ''}\n\nبانتظار قبولك في EMIS.`,
        [
          { text: 'لاحقاً', style: 'cancel' },
          { text: 'عرض الوارد', onPress: () => goHomeRef.current('transfersIn') },
        ],
      );
    }
  };

  // (v8.81) أُلغي طابور الإرسال: أي تعديل قديم بقي فيه لم يصل إلى EMIS — نُبلغ به مرة واحدة ثم يُحذف
  useEffect(() => {
    AsyncStorage.getItem(K_QUEUE)
      .then(v => {
        const q: { name?: string; lines?: { label: string }[] }[] = v ? JSON.parse(v) || [] : [];
        AsyncStorage.removeItem(K_QUEUE).catch(() => {});
        if (!q.length) return;
        const list = q.slice(0, 8).map(x => `• ${x.name || ''}: ${(x.lines || []).map(l => l.label).join('، ')}`);
        Alert.alert('تعديلات لم تصل إلى EMIS', `${list.join('\n')}${q.length > 8 ? `\n+${q.length - 8} آخرون` : ''}\n\nأُلغي طابور الإرسال وصار الحفظ مباشراً. افتح كل شخص وأعد حفظ تعديله.`);
      })
      .catch(() => {});
  }, []);
  const personTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onSaveResult = (raw: string) => {
    let r: { id?: number; kind?: string; ok?: boolean; error?: string; data?: unknown; image?: string; hasImage?: boolean };
    try {
      r = JSON.parse(raw);
    } catch {
      return;
    }
    if (personTimer.current) clearTimeout(personTimer.current);
    setPeople(p => {
      if (!p.one || p.one.id !== r.id) return p;
      if (!r.ok) return { ...p, one: { ...p.one, saving: false, saveError: r.error || 'فشل الحفظ' } };
      const data = withStatus(r.data);
      const one = { ...p.one, saving: false, saveError: undefined, savedAt: Date.now(), data, image: r.image || p.one.image, hasImage: r.hasImage };
      const rows =
        p.kind === 'staff'
          ? p.rows.map(x => (x.id === r.id ? staffRow({ id: x.id, name: x.name, isTeacher: !!x.teacher, rec: data }) : x))
          : p.rows;
      return { ...p, rows, one };
    });
    if (r.ok) {
      toast('تم الحفظ في EMIS ✓');
      // (v8.74) ما حفظته يُحدَّث في المحفوظ بالهاتف مباشرة، فلا يحتاج مزامنة
      if (r.id && r.data && typeof r.data === 'object') {
        const c = emisCache.current;
        if (r.kind === 'staff') c.staff[r.id] = r.data;
        else c.students[r.id] = r.data;
        saveEmisCacheSoon();
      }
    }
  };
  // صورة من الهاتف (حد EMIS: 2 ميغابايت)
  const pickImage = async (): Promise<string | null> => {
    try {
      const res = await DocumentPicker.getDocumentAsync({ type: 'image/*', copyToCacheDirectory: true, multiple: false });
      if (res.canceled || !res.assets?.length) return null;
      const a = res.assets[0];
      if (a.size && a.size > 2 * 1024 * 1024) {
        Alert.alert('الصورة كبيرة', 'حجم الصورة أكبر من 2 ميغابايت (حد EMIS). اختر صورة أصغر.');
        return null;
      }
      const b64 = await FileSystem.readAsStringAsync(a.uri, { encoding: FileSystem.EncodingType.Base64 });
      return `data:${a.mimeType || 'image/jpeg'};base64,${b64}`;
    } catch (e) {
      toast('تعذّر فتح الصورة');
      return null;
    }
  };

  /* ===================== (v8.55) سحب حقول EMIS ===================== */
  const toggleRec = () => {
    if (!recOn) {
      emisRef.current?.injectJavaScript('window.__emisRecStart&&window.__emisRecStart();true;');
      setRecOn(true);
      Alert.alert(
        'سحب حقول EMIS — بدأ',
        'افتح في EMIS (الشريط السفلي ← EMIS):\n\n١- تعديل أي طالب، وافتح كل التبويبات وكل القوائم المنسدلة.\n٢- قائمة الموظفين، ثم تعديل أي موظف، وافتح كل التبويبات وكل القوائم المنسدلة.\n\nلا تضغط «حفظ» في EMIS.\n\nبعدها ارجع إلى الأدوات واضغط «إنهاء السحب»، فيُنشأ ملف أرسله لي.',
      );
      return;
    }
    emisRef.current?.injectJavaScript('window.__emisRecStop&&window.__emisRecStop();true;');
  };
  const onRec = async (raw: string) => {
    let r: { on?: boolean; done?: boolean; data?: unknown };
    try {
      r = JSON.parse(raw);
    } catch {
      return;
    }
    if (r.on) return setRecOn(true);
    setRecOn(false);
    if (!r.done || !r.data) return;
    try {
      const uri = (FileSystem.cacheDirectory || '') + 'حقول-EMIS.json';
      await FileSystem.writeAsStringAsync(uri, JSON.stringify(r.data, null, 1));
      await Sharing.shareAsync(uri, { mimeType: 'application/json', dialogTitle: 'حقول EMIS' });
    } catch (e) {
      Alert.alert('تعذّر حفظ الملف', (e as Error)?.message || '');
    }
  };
  /* ===================== (v8.43) قوائم الدرجات الرسمية (Word) ===================== */
  const schoolShort = (s: string) => s.replace(/^\s*(مدرسة|مدرسه)\s+/, '').trim();
  const classShort = (stage: string, room: string) =>
    [stage.replace(/\s*(ال)?ابتدائي(ة|ه)?/g, '').replace(/\s+/g, ' ').trim(), room].filter(Boolean).join(' ');
  const startSheet = (kind: SheetKind) => {
    toast('جارٍ تجهيز القائمة…');
    withEmisData({
      onDone: res => {
        if (res.error) return void Alert.alert(SHEET_TITLE[kind], res.error);
        const rows = (res.rows || []).filter(r => !r.failed && sheetGrades(kind).includes(r.gk));
        const m = new Map<string, { key: string; label: string; count: number; ord: number }>();
        for (const r of rows) {
          const key = r.gk + '|' + r.rk;
          const o = m.get(key) || { key, label: [r.stage, r.room].filter(Boolean).join(' — '), count: 0, ord: Number(r.gk) || 0 };
          o.count++;
          m.set(key, o);
        }
        const options = [...m.values()].sort((a, b) => a.ord - b.ord || lc(a.label, b.label));
        setSheetPick({ kind, options, rows });
      },
    });
  };
  const pickSheet = async (key: string) => {
    const sp = sheetPick;
    if (!sp) return;
    const sel = sp.rows.filter(r => r.gk + '|' + r.rk === key);
    if (!sel.length) return;
    const title = classShort(sel[0].stage || '', sel[0].room || '');
    setSheetBusy(true);
    try {
      const fname = (sp.kind === '56' ? 'قائمة درجات شهرية - ' : sp.kind === 'wj' ? 'سجل درجات الوجدان - ' : sp.kind === 'gen' ? 'سجل درجات الأولية - ' : 'سجل درجات - ') + title.replace(/[\\/:*?"<>|]+/g, ' ');
      const uri = (FileSystem.cacheDirectory || '') + fname + '.docx';
      await FileSystem.writeAsStringAsync(uri, gradeSheetDocxBase64(sp.kind, sel, schoolShort(roster.school || ''), title, settingsRef.current.nameMode || '4', classShort(sel[0].stage || '', ''), sel[0].room || ''), { encoding: FileSystem.EncodingType.Base64 });
      setSheetPick(null);
      await Sharing.shareAsync(uri, { mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', dialogTitle: fname });
    } catch (e) {
      Alert.alert('تعذّر إنشاء القائمة', (e as Error)?.message || '');
    } finally {
      setSheetBusy(false);
    }
  };
  const onTool = (k: ToolKey) => {
    if (k === 'daftar') return void openDaftar();
    // (v8.51) صفحة الأدوات تبقى خلف نافذة الأداة، فالرجوع يعود إليها
    if (k === 'form6') directForm6();
    else if (k === 'sheet56') startSheet('56');
    else if (k === 'sheet14') startSheet('14');
    else if (k === 'sheetGen') startSheet('gen');
    else if (k === 'emisRec') toggleRec();
    else if (k === 'staff') openPeople('staff');
    else if (k === 'studentFiles') openPeople('students');
    else if (k === 'archive') openArchive();
    else if (k === 'sheetWj') startSheet('wj');
    else if (k === 'roster') openRoster();
    else if (k === 'stats') startStats();
    else if (k === 'auditSite') startAudit('site');
    else if (k === 'auditEmis') startAudit('emis');
    else if (k === 'compare') startCompare();
    else if (k === 'transfer') loadTransfer();
    else if (k === 'placeFix') startPlaceFix();
    else if (k === 'ops') setShowOps(true);
    else if (k === 'qeedAzadi') openQeed('azadi');
    else if (k === 'qeedGeneric') openQeed('generic');
  };

  /* ===================== (v8.47) سجل الدرجات للمتوسطة والثانوية (صفحة لكل طالب) ===================== */
  const qeedLoad = async (id: number): Promise<QeedEntry[]> => {
    try {
      const all = JSON.parse((await AsyncStorage.getItem(K_QEED_APP)) || '{}') || {};
      return all[String(id)] || [];
    } catch {
      return [];
    }
  };
  const qeedSave = async (id: number, entries: QeedEntry[]) => {
    try {
      const all = JSON.parse((await AsyncStorage.getItem(K_QEED_APP)) || '{}') || {};
      if (entries.length) all[String(id)] = entries;
      else delete all[String(id)];
      await AsyncStorage.setItem(K_QEED_APP, JSON.stringify(all));
    } catch {
      /* ignore */
    }
  };
  const qeedLogoLoad = async (id: number): Promise<QeedLogo | undefined> => {
    try {
      const all = JSON.parse((await AsyncStorage.getItem(K_QEED_LOGO)) || '{}') || {};
      const v = all[String(id)];
      return v && v.b64 ? { b64: v.b64, png: !!v.png } : undefined;
    } catch {
      return undefined;
    }
  };
  /* (v8.91) الدفتر الإلكتروني: يفتح الموقع فوراً، وتُقرأ بيانات الطلاب من EMIS في الخلفية */
  const loadDaftarRows = () => {
    setDaftar(d => ({ ...d, loading: true, error: undefined }));
    withEmisData({
      onDone: res =>
        setDaftar(d => (res.error ? { ...d, loading: false, error: res.error } : { ...d, loading: false, error: undefined, rows: res.rows || [], school: schoolRef.current || d.school })),
    });
  };
  const openDaftar = () => {
    setDaftar(d => ({ ...d, visible: true, school: schoolRef.current || d.school }));
    loadDaftarRows();
  };
  const openQeed = (variant: QeedVariant) => {
    setQeed(q => ({ visible: true, variant, loading: true, rows: [], entries: [], busy: false, style: q.style, logo: undefined }));
    whereThen(async id => {
      qeedSchool.current = id;
      const entries = id > 0 ? await qeedLoad(id) : [];
      const logo = variant === 'generic' && id > 0 ? await qeedLogoLoad(id) : undefined;
      setQeed(q => ({ ...q, entries, logo }));
      withEmisData({
        onDone: res =>
          setQeed(q => (res.error ? { ...q, loading: false, error: res.error } : { ...q, loading: false, error: undefined, rows: res.rows || [] })),
      });
    });
  };
  const importQeed = async () => {
    if (qeedSchool.current <= 0) return void Alert.alert('ملفات القيد', 'افتح «إدارة الطلاب» للمدرسة في EMIS أولاً');
    let res: DocumentPicker.DocumentPickerResult;
    try {
      res = await DocumentPicker.getDocumentAsync({
        type: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/octet-stream'],
        copyToCacheDirectory: true,
        multiple: true,
      });
    } catch {
      return void toast('تعذّر فتح الملفات');
    }
    if (res.canceled || !res.assets?.length) return;
    const got: QeedEntry[] = [];
    const bad: string[] = [];
    for (const f of res.assets) {
      try {
        got.push(...parseQeedDocx(await FileSystem.readAsStringAsync(f.uri, { encoding: FileSystem.EncodingType.Base64 }), f.name || ''));
      } catch (e) {
        bad.push(`${f.name}: ${(e as Error)?.message || ''}`);
      }
    }
    if (got.length) {
      const rooms = new Set(got.map(e => e.room));
      const entries = [...qeed.entries.filter(e => !rooms.has(e.room)), ...got];
      await qeedSave(qeedSchool.current, entries);
      setQeed(q => ({ ...q, entries, report: undefined }));
      toast(`استُورد ${got.length} رقم قيد`);
    }
    if (bad.length) Alert.alert('ملفات لم تُقرأ', bad.join('\n'));
  };
  const clearQeed = () =>
    Alert.alert('حذف أرقام القيد', 'حذف أرقام القيد المستوردة لهذه المدرسة من الهاتف؟', [
      { text: 'إلغاء', style: 'cancel' },
      {
        text: 'حذف',
        style: 'destructive',
        onPress: () => {
          qeedSave(qeedSchool.current, []);
          setQeed(q => ({ ...q, entries: [], report: undefined }));
        },
      },
    ]);
  const qeedLogoSave = async (id: number, logo?: QeedLogo) => {
    try {
      const all = JSON.parse((await AsyncStorage.getItem(K_QEED_LOGO)) || '{}') || {};
      if (logo && logo.b64) all[String(id)] = logo;
      else delete all[String(id)];
      await AsyncStorage.setItem(K_QEED_LOGO, JSON.stringify(all));
    } catch {
      /* ignore */
    }
  };
  const pickQeedLogo = async () => {
    if (qeedSchool.current <= 0) return void Alert.alert('شعار المدرسة', 'افتح «إدارة الطلاب» للمدرسة في EMIS أولاً حتى يُحفظ الشعار لمدرستك');
    try {
      const res = await DocumentPicker.getDocumentAsync({ type: ['image/png', 'image/jpeg'], copyToCacheDirectory: true });
      if (res.canceled || !res.assets?.[0]) return;
      const f = res.assets[0];
      const b64 = await FileSystem.readAsStringAsync(f.uri, { encoding: FileSystem.EncodingType.Base64 });
      if (!b64) return void Alert.alert('الشعار', 'تعذّرت قراءة الصورة');
      if (b64.length > 2_000_000) return void Alert.alert('الشعار كبير', 'اختر صورة شعار أصغر (أقل من ١٫٥ ميغابايت) حتى لا يكبر ملف السجل.');
      // كشف النوع من بداية الترميز (PNG يبدأ iVBOR ، JPEG يبدأ /9j/)
      const png = b64.startsWith('iVBOR') || /\.png$/i.test(f.name || '');
      const logo: QeedLogo = { b64, png };
      await qeedLogoSave(qeedSchool.current, logo);
      setQeed(q => ({ ...q, logo }));
      toast('تم رفع شعار المدرسة');
    } catch (e) {
      Alert.alert('تعذّر رفع الشعار', (e as Error)?.message || '');
    }
  };
  const clearQeedLogo = () => {
    qeedLogoSave(qeedSchool.current, undefined);
    setQeed(q => ({ ...q, logo: undefined }));
  };
  const logoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fetchQeedLogo = () => {
    if (qeedSchool.current <= 0) return void Alert.alert('شعار المدرسة', 'افتح «إدارة الطلاب» للمدرسة في EMIS أولاً');
    setQeed(q => ({ ...q, logoBusy: true }));
    if (logoTimer.current) clearTimeout(logoTimer.current);
    logoTimer.current = setTimeout(() => setQeed(q => (q.logoBusy ? { ...q, logoBusy: false, error: undefined } : q)), 45000);
    emisRef.current?.injectJavaScript('window.__emisSchoolLogo&&window.__emisSchoolLogo();true;');
  };
  const onSchoolLogo = (raw: string) => {
    let r: { logo?: string; png?: boolean; error?: string };
    try { r = JSON.parse(raw); } catch { return; }
    if (logoTimer.current) clearTimeout(logoTimer.current);
    if (r.error || !r.logo) { setQeed(q => ({ ...q, logoBusy: false })); return void Alert.alert('شعار EMIS', r.error || 'تعذّر جلب الشعار — يمكنك رفعه يدوياً'); }
    const logo: QeedLogo = { b64: r.logo, png: !!r.png };
    qeedLogoSave(qeedSchool.current, logo);
    setQeed(q => ({ ...q, logo, logoBusy: false }));
    toast('تم جلب شعار المدرسة من EMIS');
  };
  /* معاينة: صفحة واحدة (أول طالب) بالشكل الحقيقي قبل إنشاء السجل كاملاً */
  const previewQeed = () => {
    const q = qeed;
    const all = q.rows.filter(r => !r.failed);
    const grade0 = orderGrade(all);
    if (!grade0.length) return void Alert.alert('معاينة', 'لا يوجد طلاب بعد — افتح المدرسة في EMIS أولاً');
    const grade = orderGrade(all.filter(r => r.gk === grade0[0].gk));
    const pick = new Set([grade[0].id]);
    const rep = matchQeed(grade, all, q.entries);
    setQeed(x => ({ ...x, busy: true }));
    setTimeout(async () => {
      try {
        const school = q.variant === 'azadi' ? 'متوسطة ئازادي للبنين' : roster.school || '';
        const b64 = qeedDocxBase64(q.variant, grade, pick, rep, school, r => [r.stage, r.room].filter(Boolean).join(' / '), q.style, settingsRef.current.nameMode || '4', q.logo);
        const uri = (FileSystem.cacheDirectory || '') + 'معاينة سجل الدرجات.docx';
        await FileSystem.writeAsStringAsync(uri, b64, { encoding: FileSystem.EncodingType.Base64 });
        setQeed(x => ({ ...x, busy: false }));
        await Sharing.shareAsync(uri, { mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', dialogTitle: 'معاينة سجل الدرجات' });
      } catch (e) {
        setQeed(x => ({ ...x, busy: false }));
        Alert.alert('تعذّرت المعاينة', (e as Error)?.message || '');
      }
    }, 80);
  };
  /* (v8.90) الضغط على الصف/الشعبة يفتح اختيار الطلاب (الكل محدد افتراضياً) مع نموذج الصفحة */
  const makeQeed = (gk: string, rk: string | null) => {
    const q = qeed;
    const all = q.rows.filter(r => !r.failed);
    const grade = orderGrade(all.filter(r => r.gk === gk));
    const scope = grade.filter(r => rk === null || r.rk === rk);
    if (!scope.length) return;
    const stage = scope[0].stage || '';
    const title = rk === null ? stage : `${stage} — ${scope[0].room}`;
    setQeed(x => ({
      ...x,
      pick: { gk, rk, title, list: scope.map(r => ({ id: r.id, name: studentName(r, nameMode) || r.full || '', room: r.room || '', page: grade.indexOf(r) + 1 })), sel: scope.map(r => r.id) },
    }));
  };
  const qeedPickToggle = (id: number) =>
    setQeed(x => (x.pick ? { ...x, pick: { ...x.pick, sel: x.pick.sel.includes(id) ? x.pick.sel.filter(i => i !== id) : [...x.pick.sel, id] } } : x));
  const qeedPickAll = () => setQeed(x => (x.pick ? { ...x, pick: { ...x.pick, sel: x.pick.list.map(i => i.id) } } : x));
  const qeedPickNone = () => setQeed(x => (x.pick ? { ...x, pick: { ...x.pick, sel: [] } } : x));
  const qeedPickClose = () => setQeed(x => (x.busy ? x : { ...x, pick: undefined }));
  /** إنشاء الملف للطلاب المحددين فقط (من أُلغي تحديده لا يظهر): Word أو PDF */
  const qeedPickMake = (fmt: 'word' | 'pdf') => {
    const q = qeed;
    const pk = q.pick;
    if (!pk || !pk.sel.length) return;
    const all = q.rows.filter(r => !r.failed);
    const grade = orderGrade(all.filter(r => r.gk === pk.gk));
    const pick = new Set(pk.sel);
    const first = grade.find(r => pick.has(r.id));
    if (!first) return;
    const title = pk.title;
    const rep = matchQeed(grade, all, q.entries);
    setQeed(x => ({ ...x, busy: true }));
    // نترك الواجهة ترسم مؤشر الانتظار قبل العمل الثقيل
    setTimeout(async () => {
      try {
        const school = q.variant === 'azadi' ? 'متوسطة ئازادي للبنين' : roster.school || '';
        const classOf = (r: RosterRow) => [r.stage, r.room].filter(Boolean).join(' / ');
        const mode = settingsRef.current.nameMode || '4';
        const fname = ('سجل الدرجات - ' + title).replace(/[\\/:*?"<>|]+/g, ' ');
        let uri = '';
        if (fmt === 'word') {
          const b64 = qeedDocxBase64(q.variant, grade, pick, rep, school, classOf, q.style, mode, q.logo);
          uri = (FileSystem.cacheDirectory || '') + fname + '.docx';
          await FileSystem.writeAsStringAsync(uri, b64, { encoding: FileSystem.EncodingType.Base64 });
        } else {
          const f = await loadFontsB64();
          const html = qeedHtml(qeedPages(grade, pick, rep, classOf, mode), { third: isThirdMiddle(first.stage), school, year: acYearAr(), logo: qeedLogoOf(q.variant, q.logo), style: q.style, fontR: f.r, fontB: f.b });
          const { uri: tmp } = await Print.printToFileAsync({ html, width: 595, height: 842 });
          uri = (FileSystem.cacheDirectory || '') + fname + '.pdf';
          await FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => {});
          await FileSystem.moveAsync({ from: tmp, to: uri });
        }
        setQeed(x => ({
          ...x,
          busy: false,
          pick: undefined,
          report: {
            title,
            text: reportText(rep, title),
            counts: { name: rep.nameDiffs.length, room: rep.roomDiffs.length, noQeed: rep.noQeed.length, notInEmis: rep.notInEmis.length },
          },
        }));
        await Sharing.shareAsync(
          uri,
          fmt === 'word' ? { mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', dialogTitle: fname } : { mimeType: 'application/pdf', dialogTitle: fname, UTI: 'com.adobe.pdf' },
        );
      } catch (e) {
        setQeed(x => ({ ...x, busy: false }));
        Alert.alert('تعذّر إنشاء السجل', (e as Error)?.message || '');
      }
    }, 80);
  };

  /** (v8.41) زر مستقل: استمارة السادس الابتدائي مباشرة (بدون فتح شاشة الكشوفات) */
  const directForm6 = () => {
    toast('جارٍ تجهيز استمارة السادس الابتدائي…');
    // اسم المدرسة لرأس الاستمارة (من موقع الطلاب إن كان مفتوحاً)
    withEmisData({
      onDone: res => {
        if (res.error) return void Alert.alert('استمارة السادس الابتدائي', res.error);
        setTimeout(() => exportForm6(res.rows || []), 600);
      },
    });
  };
  const fontB64 = useRef<{ r: string; b: string; k: string } | null>(null);
  const loadFontsB64 = async () => {
    if (fontB64.current) return fontB64.current;
    const read = async (m: number) => {
      const a = Asset.fromModule(m);
      await a.downloadAsync();
      return FileSystem.readAsStringAsync(a.localUri || a.uri, { encoding: FileSystem.EncodingType.Base64 });
    };
    // (v8.38) خط Tajawal للكشوف: Medium للنص، Bold للأسماء والعناوين، ExtraBold لاسم المدرسة
    fontB64.current = {
      r: await read(require('./assets/fonts/Tajawal-Medium.ttf')),
      b: await read(require('./assets/fonts/Tajawal-Bold.ttf')),
      k: await read(require('./assets/fonts/Tajawal-ExtraBold.ttf')),
    };
    return fontB64.current;
  };
  /** (v8.38) استمارة «قائمة تلاميذ السادس الابتدائي المشاركين في الامتحانات العامة» (Word) */
  const exportForm6 = async (given?: RosterRow[]) => {
    const rows = given || roster.rows || [];
    if (rows.length && !rows.some(r => 'relText' in r)) {
      // نسخة EMIS قديمة بلا الديانة والجنسية: نقرأها من جديد
      toast('جارٍ تحديث بيانات EMIS للاستمارة… اضغط الزر مرة أخرى بعد انتهاء القراءة');
      return void (given ? withEmisData({ force: true, onDone: () => toast('تم تحديث بيانات EMIS — اضغط زر الاستمارة مرة أخرى') }) : loadRoster(true));
    }
    const six = sixthGrade(rows);
    if (!six.length) return void Alert.alert('لا يوجد طلاب', 'لم أجد طلاب الصف السادس الابتدائي في بيانات EMIS لهذه المدرسة.');
    setRosterBusy('form6');
    try {
      const uri = (FileSystem.cacheDirectory || '') + 'قائمة السادس الابتدائي - الامتحانات العامة.docx';
      await FileSystem.writeAsStringAsync(uri, form6DocxBase64(rows, roster.school || '', settingsRef.current.nameMode || '4'), { encoding: FileSystem.EncodingType.Base64 });
      await Sharing.shareAsync(uri, { mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', dialogTitle: 'استمارة السادس الابتدائي' });
    } catch (e) {
      Alert.alert('تعذّر إنشاء الاستمارة', (e as Error)?.message || '');
    } finally {
      setRosterBusy('');
    }
  };
  const exportRoster = async (kind: 'excel' | 'pdf' | 'word', o: RosterOptions) => {
    const groups = buildGroups(roster.rows || [], o);
    if (!groups.length) return;
    const school = roster.school || '';
    const base = groups.length === 1 ? [groups[0].stage, groups[0].room].filter(Boolean).join('-') : o.scope === 'grade' ? groups[0].stage : 'المدرسة';
    const fname = ('كشف ' + base).replace(/[\\/:*?"<>|]+/g, ' ').trim();
    setRosterBusy(kind);
    try {
      if (kind === 'excel') {
        const uri = (FileSystem.cacheDirectory || '') + fname + '.xlsx';
        await FileSystem.writeAsStringAsync(uri, rosterXlsxBase64(groups, o, school), { encoding: FileSystem.EncodingType.Base64 });
        await Sharing.shareAsync(uri, { mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', dialogTitle: fname });
      } else if (kind === 'word') {
        const uri = (FileSystem.cacheDirectory || '') + fname + '.docx';
        await FileSystem.writeAsStringAsync(uri, rosterDocxBase64(groups, o, school), { encoding: FileSystem.EncodingType.Base64 });
        await Sharing.shareAsync(uri, { mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', dialogTitle: fname });
      } else {
        const f = await loadFontsB64();
        const { uri } = await Print.printToFileAsync({
          html: rosterHtml(groups, o, school, f.r, f.b, f.k),
          width: needsLandscape(groups, o) ? 842 : 595,
          height: needsLandscape(groups, o) ? 595 : 842,
        });
        const dest = (FileSystem.cacheDirectory || '') + fname + '.pdf';
        await FileSystem.deleteAsync(dest, { idempotent: true }).catch(() => {});
        await FileSystem.moveAsync({ from: uri, to: dest });
        await Sharing.shareAsync(dest, { mimeType: 'application/pdf', dialogTitle: fname, UTI: 'com.adobe.pdf' });
      }
    } catch (e) {
      Alert.alert('تعذّر إنشاء الكشف', (e as Error)?.message || '');
    } finally {
      setRosterBusy('');
    }
  };

  /* ===================== مشاركة التطبيق ===================== */
  const shareApp = () => {
    Alert.alert('مشاركة التطبيق', 'كيف تريد مشاركة «بوابة EMIS»؟', [
      { text: 'إلغاء', style: 'cancel' },
      {
        text: 'رابط التحميل',
        onPress: () => Share.share({ message: `تطبيق «بوابة EMIS» — حمّله وثبّته من هذا الرابط:\n${APK_LINK}` }).catch(() => {}),
      },
      {
        text: 'ملف APK',
        onPress: async () => {
          setSharing(0);
          try {
            const uri = await downloadApkForShare(p => setSharing(Math.max(0.01, p)));
            setSharing(null);
            await Sharing.shareAsync(uri, { mimeType: 'application/vnd.android.package-archive', dialogTitle: 'مشاركة بوابة EMIS' });
          } catch (e) {
            setSharing(null);
            Alert.alert('تعذّرت المشاركة', (e as Error)?.message || '');
          }
        },
      },
    ]);
  };

  /* ===================== كشف الهاتف والبطاقة الموحدة (من EMIS، قراءة فقط) ===================== */
  const armAuditTimer = () => {
    if (auditTimer.current) clearTimeout(auditTimer.current);
    auditTimer.current = setTimeout(() => {
      setAudit(a => (a.running ? { ...a, running: false, error: 'EMIS لا يرد — سجّل الدخول وافتح «إدارة الطلاب» ثم أعد المحاولة' } : a));
    }, 60000);
  };
  const startAudit = (source: 'site' | 'emis') => {
    setAudit({ visible: true, running: true, source, done: 0, total: 0 });
    armAuditTimer();
    if (source === 'site') return void injectAct('site', '!!window.__emisAuditSite&&window.__emisAuditSite()', 'audit:site');
    // EMIS: من نسخة الهاتف فوراً (أو قراءة إن لم تكن محفوظة)
    if (auditTimer.current) clearTimeout(auditTimer.current);
    withEmisData({
      force: auditForce.current,
      quick: true,
      live: true,
      onProgress: (done, total) => setAudit(a => (a.source === 'emis' ? { ...a, running: true, done, total } : a)),
      onDone: res =>
        setAudit(a => {
          if (a.source !== 'emis') return a;
          if (res.error) return { ...a, running: false, error: res.error };
          const rows = res.rows || [];
          return { ...a, running: false, error: undefined, rows: auditFromRows(rows), done: rows.length, total: rows.length, failed: rows.filter(x => x.failed).length, cachedAt: res.t };
        }),
    });
    auditForce.current = false;
  };
  const auditForce = useRef(false);
  const onAudit = (raw: string) => {
    let r: Omit<AuditState, 'visible'>;
    try {
      r = JSON.parse(raw);
    } catch {
      return;
    }
    setAudit(a => {
      if (r.source && r.source !== a.source) return a; // نتيجة الكشف الآخر
      if (r.running) armAuditTimer();
      else if (auditTimer.current) clearTimeout(auditTimer.current);
      return { ...a, ...r, running: !!r.running };
    });
  };
  const fixAudit = (row: AuditRow, phone: string, card: string) => {
    setFixing(row.id);
    const fn = audit.source === 'site' ? '__emisFixSite' : '__emisFixContact';
    const pane: Pane = audit.source === 'site' ? 'site' : 'emis';
    injectAct(pane, `!!window.${fn}&&window.${fn}(${row.id},${JSON.stringify(phone)},${JSON.stringify(card)})`, 'fix:' + pane);
    if (fixTimer.current) clearTimeout(fixTimer.current);
    fixTimer.current = setTimeout(() => {
      setFixing(null);
      toast('لم يصل رد — تحقق من التصحيح');
    }, 45000);
  };
  const onFixResult = (raw: string) => {
    let r: { id: number; ok: boolean; error?: string; phone?: string; card?: string };
    try {
      r = JSON.parse(raw);
    } catch {
      return;
    }
    if (fixTimer.current) clearTimeout(fixTimer.current);
    setFixing(null);
    if (!r.ok) return void Alert.alert('لم يُصحَّح', r.error || 'سبب غير معروف');
    toast('✅ تم التصحيح');
    refreshCacheSoon();
    setAudit(a => ({
      ...a,
      rows: (a.rows || []).map(x =>
        x.id !== r.id
          ? x
          : {
              ...x,
              ...(r.phone ? { phone: r.phone, phoneLen: r.phone.length, badPhone: false } : {}),
              ...(r.card ? { idNumber: r.card, idLen: r.card.length, badCard: false } : {}),
            },
      ),
    }));
  };
  /* ===================== إحصاء المدرسة (الموقع و EMIS) ===================== */
  const startStats = () => {
    setStats({ visible: true, site: { running: true }, emis: { running: true } });
    injectAct('site', '!!window.__emisSiteStats&&window.__emisSiteStats()', 'stats:site');
    withEmisData({
      force: statsForce.current,
      quick: true,
      live: true,
      onSync: on => setStats(x => ({ ...x, syncing: on })),
      onProgress: (done, total) => setStats(x => ({ ...x, emis: { running: true, done, total } })),
      onDone: res =>
        setStats(x => ({ ...x, emis: res.error ? { running: false, error: res.error } : { running: false, groups: statsFromRows(res.rows || []) } })),
    });
    statsForce.current = false;
  };
  const statsForce = useRef(false);
  const onStats = (raw: string) => {
    let r: { source: 'site' | 'emis'; school?: string } & StatsState['site'];
    try {
      r = JSON.parse(raw);
    } catch {
      return;
    }
    setStats(x => ({ ...x, [r.source]: { ...r, running: !!r.running } }));
  };
  const exportStats = async (rows: StatRow[], kind: 'word' | 'pdf') => {
    try {
      // (v8.50) تصميم رسمي: Word أو PDF
      const { headers, rows: data } = statsToRows(rows);
      const school = roster.school || '';
      if (kind === 'word') {
        const uri = (FileSystem.cacheDirectory || '') + 'إحصاء المدرسة.docx';
        await FileSystem.writeAsStringAsync(uri, statsDocxBase64(headers, data, school), { encoding: FileSystem.EncodingType.Base64 });
        await Sharing.shareAsync(uri, { mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', dialogTitle: 'إحصاء المدرسة' });
      } else {
        const f = await loadFontsB64();
        const { uri } = await Print.printToFileAsync({ html: statsHtml(headers, data, school, f.r, f.b), width: 842, height: 595 });
        const dest = (FileSystem.cacheDirectory || '') + 'إحصاء المدرسة.pdf';
        await FileSystem.deleteAsync(dest, { idempotent: true });
        await FileSystem.moveAsync({ from: uri, to: dest });
        await Sharing.shareAsync(dest, { mimeType: 'application/pdf', dialogTitle: 'إحصاء المدرسة' });
      }
    } catch (e) {
      Alert.alert('تعذّر التصدير', (e as Error)?.message || '');
    }
  };

  /* ===================== تصحيح المكان والمدينة في EMIS حسب الاستمارة (دفعة بعد معاينة) ===================== */
  const armPlace = () => {
    if (placeTimer.current) clearTimeout(placeTimer.current);
    placeTimer.current = setTimeout(() => {
      setPlaceFix(p => (p.step === 'site' || p.step === 'scan' || p.step === 'apply' ? { ...p, step: 'error', error: 'لا يوجد رد — تحقق من EMIS وموقع الطلاب ثم أعد المحاولة' } : p));
    }, 90000);
  };
  const startPlaceFix = () => {
    setPlaceFix({ visible: true, step: 'site' });
    armPlace();
    injectAct('site', '!!window.__emisSitePlaces&&window.__emisSitePlaces()', 'places:site');
  };
  const onSitePlaces = (raw: string) => {
    let r: { ok: boolean; error?: string; school?: string; items?: unknown[] };
    try {
      r = JSON.parse(raw);
    } catch {
      return;
    }
    if (!r.ok) return void setPlaceFix(p => ({ ...p, step: 'error', error: r.error || 'تعذّرت قراءة موقع الطلاب' }));
    // للمدارس «حسب الاستمارة» فقط (مثل التوحيد)
    const school = r.school || '';
    const rule = normalizedSchools(settingsRef.current.schools).find(x => x.key && school.includes(x.key));
    if (!rule || rule.mode !== 'form') {
      if (placeTimer.current) clearTimeout(placeTimer.current);
      return void setPlaceFix(p => ({
        ...p,
        step: 'error',
        school,
        error: `«${school}» ليست من مدارس «حسب الاستمارة». أضفها في الإعدادات ← المدارس بنوع «حسب الاستمارة» أولاً.`,
      }));
    }
    setPlaceFix(p => ({ ...p, step: 'scan', school, done: 0, total: 0 }));
    armPlace();
    injectAct('emis', '!!window.__emisPlaceScan&&window.__emisPlaceScan(' + JSON.stringify(r.items || []) + ')', 'places:emis');
  };
  const onPlace = (raw: string) => {
    let r: Omit<PlaceFixState, 'visible' | 'step'> & { phase: 'scan' | 'apply'; running: boolean; backups?: { emisId: number; name: string; address: unknown }[] };
    try {
      r = JSON.parse(raw);
    } catch {
      return;
    }
    armPlace();
    if (r.running) return void setPlaceFix(p => ({ ...p, done: r.done, total: r.total, ok: r.ok }));
    if (placeTimer.current) clearTimeout(placeTimer.current);
    if (r.error && r.phase === 'scan') return void setPlaceFix(p => ({ ...p, step: 'error', error: r.error }));
    if (r.phase === 'scan') {
      placeChanges.current = r.changes || [];
      return void setPlaceFix(p => ({ ...p, ...r, step: 'review' }));
    }
    // انتهى التصحيح: نسخة احتياطية + سجل العمليات
    if (r.backups?.length) {
      AsyncStorage.getItem(K_BACKUP)
        .then(v => {
          const arr = v ? JSON.parse(v) : [];
          for (const b of r.backups || []) arr.push({ t: Date.now(), site: b.name, emisId: b.emisId, before: { address: b.address }, kind: 'place' });
          return AsyncStorage.setItem(K_BACKUP, JSON.stringify(arr.slice(-500)));
        })
        .catch(() => {});
    }
    const failedNames = new Set((r.failed || []).map(f => f.name));
    // سجل العمليات دفعة واحدة (حفظ واحد)
    const now = Date.now();
    const newOps: Op[] = placeChanges.current.slice(0, r.done || 0).map(c => ({
      t: now, id: c.emisId, k: '', name: c.name, school: placeFix.school || '', grade: '', section: '',
      result: failedNames.has(c.name) ? 'fail' : 'ok',
      reason: `المكان: ${c.fromPlace} · ${c.fromCity} ← ${c.toPlace} · ${c.toCity}`,
    }));
    if (newOps.length) {
      opsRef.current = [...opsRef.current, ...newOps].slice(-3000);
      setOpsState(opsRef.current);
      AsyncStorage.setItem(K_OPS_APP, JSON.stringify(opsRef.current)).catch(() => {});
    }
    setPlaceFix(p => ({ ...p, step: 'done', ok: r.ok, total: r.total, failed: r.failed, stopped: r.stopped, error: r.error }));
    emisStale.current = true;
    refreshCacheSoon(); // (v8.34) تحديث نسخة EMIS في الهاتف بصمت
  };
  const applyPlaceFix = () => {
    const list: PlaceChange[] = placeFix.changes || [];
    if (!list.length) return;
    Alert.alert(
      'تأكيد التصحيح',
      `سيُعدَّل المكان والمدينة في EMIS الحقيقي لـ ${list.length} طالب، واحداً بعد الآخر، حسب استماراتهم.\n\nتُحفظ نسخة من العنوان القديم لكل طالب. متابعة؟`,
      [
        { text: 'إلغاء', style: 'cancel' },
        {
          text: `تصحيح ${list.length}`,
          onPress: () => {
            setPlaceFix(p => ({ ...p, step: 'apply', done: 0, total: list.length, ok: 0 }));
            armPlace();
            injectAct('emis', '!!window.__emisPlaceApply&&window.__emisPlaceApply(' + JSON.stringify(list) + ')', 'places:emis');
          },
        },
      ],
    );
  };

  /* ===================== نقل طالب (EMIS أولاً ثم موقع الطلاب) ===================== */
  const loadTransfer = () => {
    setTransfer(t => ({ ...t, visible: true, loading: true, error: undefined }));
    injectAct('site', '!!window.__emisSiteStudents&&window.__emisSiteStudents()', 'students:site');
  };
  const endMove = () => {
    moveRef.current = null;
    setMoving(null);
    if (moveTimer.current) clearTimeout(moveTimer.current);
  };
  const armMove = () => {
    if (moveTimer.current) clearTimeout(moveTimer.current);
    moveTimer.current = setTimeout(() => {
      const emisMoved = moveRef.current?.emisMoved;
      endMove();
      Alert.alert('لم يصل رد', emisMoved ? 'نُقل في EMIS، لكن لم يصل رد من موقع الطلاب — تحقق من الصف والشعبة في الموقع.' : 'تحقق من «إدارة الطلاب» في EMIS وصفحة المنسق ثم أعد المحاولة.');
    }, 60000);
  };
  const siteMove = () => {
    const m = moveRef.current;
    if (!m) return;
    armMove();
    injectAct('site', `!!window.__emisSiteMove&&window.__emisSiteMove(${m.s.id},${JSON.stringify(m.grade)},${JSON.stringify(m.section)})`, 'move:site');
  };
  const startMove = (st: SiteStudent, grade: string, section: string) => {
    if (moveRef.current) return;
    moveRef.current = { s: st, grade, section, emisMoved: false };
    setMoving(st.id);
    armMove();
    injectAct('emis', `!!window.__emisMove&&window.__emisMove(${JSON.stringify(st.n)},${JSON.stringify(grade)},${JSON.stringify(section)},true)`, 'move:emis');
  };
  const onMoveResult = (raw: string) => {
    const m = moveRef.current;
    if (!m) return;
    let r: { source: 'site' | 'emis'; dry?: boolean; ok: boolean; notFound?: boolean; error?: string; emisName?: string; toStage?: string; toRoom?: string };
    try {
      r = JSON.parse(raw);
    } catch {
      return;
    }
    if (moveTimer.current) clearTimeout(moveTimer.current);
    const to = [m.grade, m.section || 'بدون شعبة'].join(' · ');
    const from = [m.s.grade, m.s.section || 'بدون شعبة'].join(' · ');
    const pseudo = { ...m.s.n, grade: m.grade, section: m.section } as StudentData;
    if (r.source === 'emis' && r.dry) {
      if (r.ok) {
        Alert.alert(
          'نقل الطالب',
          `${m.s.name}\n\nمن: ${from}\nإلى: ${to}\n\nفي EMIS: ${r.emisName}\n← ${[r.toStage, r.toRoom || 'بدون شعبة'].join(' · ')}\n\nسيُنقل في EMIS وفي موقع الطلاب.`,
          [
            { text: 'إلغاء', style: 'cancel', onPress: endMove },
            {
              text: 'نقل',
              onPress: () => {
                armMove();
                injectAct('emis', `!!window.__emisMove&&window.__emisMove(${JSON.stringify(m.s.n)},${JSON.stringify(m.grade)},${JSON.stringify(m.section)},false)`, 'move:emis');
              },
            },
          ],
          { cancelable: false },
        );
      } else if (r.notFound) {
        Alert.alert('غير موجود في EMIS', `${m.s.name}\nلم أجده في EMIS بالاسم الرباعي.\n\nنقله في موقع الطلاب فقط (${to})؟`, [
          { text: 'إلغاء', style: 'cancel', onPress: endMove },
          { text: 'في الموقع فقط', onPress: siteMove },
        ]);
      } else {
        endMove();
        Alert.alert('لا يمكن النقل', r.error || 'سبب غير معروف');
      }
      return;
    }
    if (r.source === 'emis') {
      if (!r.ok) {
        endMove();
        logOp(pseudo, m.s.id, '', false, 'نقل: ' + (r.error || ''));
        return void Alert.alert('لم يُنقل في EMIS', (r.error || 'سبب غير معروف') + '\n\nلم يتغيّر شيء في موقع الطلاب.');
      }
      m.emisMoved = true;
      emisStale.current = true;
      refreshCacheSoon(); // (v8.34) تحديث نسخة EMIS في الهاتف بصمت
      siteMove();
      return;
    }
    // موقع الطلاب
    const emisMoved = m.emisMoved;
    endMove();
    if (!r.ok) {
      logOp(pseudo, m.s.id, '', false, 'نقل في الموقع: ' + (r.error || ''));
      return void Alert.alert('لم يُنقل في موقع الطلاب', (r.error || '') + (emisMoved ? '\n\nتنبيه: نُقل في EMIS. عدّل الصف/الشعبة في الموقع يدوياً.' : ''));
    }
    logOp(pseudo, m.s.id, '', true, `نقل: ${from} ← ${to}${emisMoved ? '' : ' (الموقع فقط)'}`);
    toast(`✅ نُقل ${m.s.n.name} إلى ${to}${emisMoved ? ' في EMIS والموقع' : ' في الموقع'}`);
    setTransfer(t => ({ ...t, list: t.list.map(x => (x.id === m.s.id ? { ...x, grade: m.grade, section: m.section } : x)) }));
  };

  const exportAudit = async (rows: AuditRow[]) => {
    try {
      const { headers, rows: data } = auditToRows(rows);
      const uri = (FileSystem.cacheDirectory || '') + (audit.source === 'site' ? 'site-phone-card.xlsx' : 'emis-phone-card.xlsx');
      await FileSystem.writeAsStringAsync(uri, toXlsxBase64(headers, data, 'الكشف'), { encoding: FileSystem.EncodingType.Base64 });
      await Sharing.shareAsync(uri, { mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', dialogTitle: 'كشف الهاتف والبطاقة' });
    } catch (e) {
      Alert.alert('تعذّر التصدير', (e as Error)?.message || '');
    }
  };

  const clearHelperData = () => {
    store.current = {};
    AsyncStorage.removeItem(K_STORE).catch(() => {});
    reload('site');
    reload('emis');
    toast('تم مسح بيانات المساعد (تسجيل الدخول وسجل العمليات باقيان)');
  };

  // (v8.60) عدد الطلاب في كل صف (للصفحة الرئيسية) بترتيب الصفوف
  const homeGrades = useMemo(() => {
    const m = new Map<string, number>();
    [...(roster.rows || [])].filter(r => !r.failed).sort(rosterOrder).forEach(r => m.set(r.stage || 'بدون صف', (m.get(r.stage || 'بدون صف') || 0) + 1));
    return [...m.entries()].map(([name, n]) => ({ name, n }));
  }, [roster.rows]);

  const split = false; // (v8.24) حُذف «عرض الشاشتين معاً»

  /* (v8.63) الغياب اليومي: شعبة واحدة في كل حفظ، بنفس طلبات صفحة EMIS */
  const attTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const attCall = (action: string, args: Record<string, unknown>, onTimeout: () => void, ms = 45000) => {
    if (attTimer.current) clearTimeout(attTimer.current);
    attTimer.current = setTimeout(onTimeout, ms);
    emisRef.current?.injectJavaScript(`window.__emisAtt&&window.__emisAtt(${JSON.stringify(action)},${JSON.stringify(args)});true;`);
  };
  useEffect(() => {
    AsyncStorage.multiGet([K_ATT_CLASSES, K_DIFF])
      .then(([[, a], [, b]]) => {
        if (a) setAtt(x => ({ ...x, stages: JSON.parse(a) }));
        if (b) setDiff(JSON.parse(b));
      })
      .catch(() => {});
  }, []);
  const attLoadClasses = () => {
    setAtt(a => ({ ...a, classesLoading: true, error: undefined }));
    attCall('classes', {}, () => setAtt(a => (a.classesLoading ? { ...a, classesLoading: false, error: 'EMIS لا يرد — سجّل الدخول وافتح المدرسة ثم أعد المحاولة' } : a)));
  };
  const attLoadDay = (stageId: number, roomId: number, date: string) => {
    setAtt(a => ({ ...a, stageId, roomId, date, loading: true, error: undefined, rows: [], orig: {}, taken: false, sessionId: 0 }));
    attCall('day', { stageId, classroomId: roomId, date, key: `${roomId}|${date}` }, () => setAtt(a => (a.loading ? { ...a, loading: false, error: 'EMIS لا يرد — أعد المحاولة' } : a)));
  };
  const openAttendance = () => {
    setShowSettings(false);
    setAtt(a => ({ ...a, visible: true, tab: 'take', date: a.date > ymd(new Date()) ? ymd(new Date()) : a.date }));
    const a = attRef.current;
    if (!a.stages.length) attLoadClasses();
    else if (a.roomId && a.stageId) attLoadDay(a.stageId, a.roomId, a.date);
    else if (a.stages[0]?.rooms[0]) attLoadDay(a.stages[0].id, a.stages[0].rooms[0].id, a.date);
  };
  const attMap = (rows: AttRow[]) => {
    const orig: Record<number, string> = {};
    rows.forEach(r => (orig[r.id] = r.absent ? r.type || ABS_NO : ''));
    return orig;
  };
  const attToggle = (id: number) =>
    setAtt(a => ({ ...a, rows: a.rows.map(r => (r.id === id ? { ...r, absent: !r.absent, type: r.absent ? '' : r.leave ? ABS_YES : ABS_NO } : r)) }));
  const attType = (id: number) => setAtt(a => ({ ...a, rows: a.rows.map(r => (r.id === id ? { ...r, type: r.type === ABS_YES ? ABS_NO : ABS_YES } : r)) }));
  const attSave = () => {
    const a = attRef.current;
    if (!a.roomId || a.saving) return;
    if (!attChanges(a) && a.taken) return;
    setAtt(x => ({ ...x, saving: true, error: undefined }));
    attCall(
      'save',
      { stageId: a.stageId, classroomId: a.roomId, date: a.date, sessionId: a.sessionId || 0, key: `${a.roomId}|${a.date}`, absent: a.rows.filter(r => r.absent).map(r => ({ id: r.id, type: r.type || ABS_NO })) },
      () => {
        setAtt(x => (x.saving ? { ...x, saving: false } : x));
        Alert.alert('لم يُؤكَّد الحفظ', 'EMIS لم يرد — افتح الشعبة مرة أخرى للتأكد');
      },
      60000,
    );
  };
  // تغييرات غير محفوظة: تأكيد قبل تركها
  const attGuard = (go: () => void) => {
    const a = attRef.current;
    if (!a.saving && attChanges(a) > 0)
      Alert.alert('غياب غير محفوظ', `لديك ${attChanges(a)} تغيير لم يُحفظ في EMIS. تركه؟`, [
        { text: 'البقاء', style: 'cancel' },
        { text: 'ترك التغييرات', style: 'destructive', onPress: go },
      ]);
    else go();
  };
  const attLoadRecord = () => {
    setAtt(a => ({ ...a, recLoading: true, recError: undefined }));
    attCall('record', {}, () => setAtt(a => (a.recLoading ? { ...a, recLoading: false, recError: 'EMIS لا يرد — أعد المحاولة' } : a)), 90000);
  };
  // ملخص غياب اليوم للصفحة الرئيسية (قراءة فقط)
  const todayAt = useRef(0);
  const loadToday = (force = false) => {
    if (!TODAY_CARD) return; // (v8.64) أُزيلت بطاقة «غياب اليوم» من الرئيسية فلا داعي لطلبات EMIS
    const st = attRef.current.stages;
    if (!st.length || (!force && Date.now() - todayAt.current < 5 * 60000)) return;
    todayAt.current = Date.now();
    const rooms = st.flatMap(x => x.rooms.map(r => ({ stageId: x.id, classroomId: r.id })));
    setToday(t => ({ date: ymd(new Date()), rooms: t?.rooms || [], loading: true }));
    attCall('today', { rooms, date: ymd(new Date()) }, () => setToday(t => (t ? { ...t, loading: false } : t)), 90000);
  };
  const onAtt = (raw: string) => {
    let r: { action?: string; key?: string; error?: string; stages?: AttStage[]; rows?: AttRow[] & RecRow[]; sessionId?: number; taken?: boolean; ok?: boolean; date?: string; rooms?: { taken?: boolean; absent?: number; error?: boolean }[] };
    try {
      r = JSON.parse(raw);
    } catch {
      return;
    }
    if (attTimer.current) clearTimeout(attTimer.current);
    const a = attRef.current;
    if (r.action === 'classes') {
      if (r.error || !r.stages) return setAtt(x => ({ ...x, classesLoading: false, error: r.error || 'تعذّرت قراءة الصفوف' }));
      const stages = r.stages.filter(x => x.rooms.length);
      if (!stages.length) return setAtt(x => ({ ...x, classesLoading: false, error: 'لا توجد صفوف لهذه المدرسة في EMIS — اضغط لإعادة المحاولة' }));
      AsyncStorage.setItem(K_ATT_CLASSES, JSON.stringify(stages)).catch(() => {});
      setAtt(x => ({ ...x, classesLoading: false, stages }));
      setPeople(p => (p.one?.isNew && p.kind === 'students' ? { ...p, one: { ...p.one, rooms: roomsList(stages) } } : p));
      if (a.visible && stages[0]?.rooms[0]) {
        const keep = stages.find(x => x.id === a.stageId)?.rooms.find(x => x.id === a.roomId);
        attLoadDay(keep ? a.stageId! : stages[0].id, keep ? a.roomId! : stages[0].rooms[0].id, a.date);
      }
      if (showHomeRef.current) setTimeout(() => loadToday(true), 300);
      return;
    }
    if (r.action === 'day' || r.action === 'save') {
      if (r.key !== `${a.roomId}|${a.date}`) return;
      if (r.error) {
        if (r.action === 'save') Alert.alert('لم يُحفظ الغياب في EMIS', r.error);
        return setAtt(x => ({ ...x, loading: false, saving: false, error: r.action === 'day' ? r.error : x.error }));
      }
      const rows = (r.rows || []) as AttRow[];
      setAtt(x => ({ ...x, loading: false, saving: false, rows, orig: attMap(rows), taken: !!r.taken, sessionId: r.sessionId || 0, savedAt: r.action === 'save' ? Date.now() : x.savedAt }));
      if (r.action === 'save') {
        toast(`تم حفظ الغياب في EMIS (${rows.filter(x => x.absent).length} غائب)`);
        todayAt.current = 0;
      }
      return;
    }
    if (r.action === 'today') return setToday({ date: r.date || ymd(new Date()), rooms: r.rooms || [], loading: false });
    if (r.action === 'record') {
      if (r.error) return setAtt(x => ({ ...x, recLoading: false, recError: r.error }));
      return setAtt(x => ({ ...x, recLoading: false, record: (r.rows || []) as RecRow[] }));
    }
  };
  const showHomeRef = useRef(showHome);
  showHomeRef.current = showHome;
  useEffect(() => {
    if (showHome && emisOk) loadToday();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showHome, emisOk]);
  const sharePdf = async (html: string, name: string) => {
    const { uri } = await Print.printToFileAsync({ html, width: 595, height: 842 });
    const dest = (FileSystem.cacheDirectory || '') + name.replace(/[\\/:*?"<>|]/g, '-') + '.pdf';
    await FileSystem.deleteAsync(dest, { idempotent: true }).catch(() => {});
    await FileSystem.moveAsync({ from: uri, to: dest });
    await Sharing.shareAsync(dest, { mimeType: 'application/pdf', dialogTitle: name, UTI: 'com.adobe.pdf' });
  };
  const attLetters = async (who: RecRow | 'all') => {
    const a = attRef.current;
    const list = who === 'all' ? a.record.filter(r => r.absences >= a.threshold || r.fail).sort((x, y) => y.absences - x.absences) : [who];
    if (!list.length) return;
    setAtt(x => ({ ...x, busyLetter: who === 'all' ? 'all' : who.id }));
    try {
      const f = await loadFontsB64();
      await sharePdf(warningsHtml(list, schoolRef.current || '', archRef.current.style.theme, f.r, f.b), who === 'all' ? `إنذارات الغياب (${list.length})` : `إنذار غياب - ${who.name}`);
    } catch (e) {
      Alert.alert('تعذّر إنشاء الإنذار', (e as Error)?.message || '');
    } finally {
      setAtt(x => ({ ...x, busyLetter: undefined }));
    }
  };

  /* (v8.84) إدخال الدرجات الجماعي — نفس طلبات صفحة «إدخال الدرجات» في EMIS */
  const grdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const grdCall = (action: string, args: Record<string, unknown>, onTimeout: () => void, ms = 45000) => {
    if (grdTimer.current) clearTimeout(grdTimer.current);
    grdTimer.current = setTimeout(onTimeout, ms);
    emisRef.current?.injectJavaScript(`window.__emisGrades&&window.__emisGrades(${JSON.stringify(action)},${JSON.stringify(args)});true;`);
  };
  const grdClose = (go: () => void) => {
    if (grdRef.current.saving) return;
    if (gradeChanges(grdRef.current).length) {
      Alert.alert('درجات غير مُرسَلة', 'لديك درجات لم تُرسَل إلى EMIS. الخروج سيتجاهلها.', [
        { text: 'بقاء', style: 'cancel' },
        { text: 'خروج', style: 'destructive', onPress: go },
      ]);
    } else go();
  };
  const grdLoadStages = () => {
    setGrd(g => ({ ...g, loadingStages: true, error: undefined }));
    grdCall('stages', {}, () => setGrd(g => (g.loadingStages ? { ...g, loadingStages: false, error: 'EMIS لا يرد — سجّل الدخول وافتح المدرسة ثم أعد المحاولة' } : g)));
  };
  const grdMaybeStudents = () => {
    const g = grdRef.current;
    if (!(g.stageId && g.subjId && g.roomId && g.examId)) return;
    setGrd(x => ({ ...x, loadingStudents: true, rows: [], orig: {}, focus: undefined, error: undefined }));
    grdCall('students', { stageId: g.stageId, subjectId: g.subjId, roomId: g.roomId, examId: g.examId, key: `${g.roomId}|${g.examId}` }, () => setGrd(x => (x.loadingStudents ? { ...x, loadingStudents: false, error: 'EMIS لا يرد — أعد المحاولة' } : x)));
  };
  const grdPickStage = (stageId: number) => {
    setGrd(g => ({ ...g, stageId, subjId: undefined, roomId: undefined, examId: undefined, subjects: [], rooms: [], exams: [], rows: [], orig: {}, focus: undefined, loadingSubjects: true, error: undefined }));
    grdCall('subjects', { stageId }, () => setGrd(g => (g.loadingSubjects ? { ...g, loadingSubjects: false, error: 'EMIS لا يرد — أعد المحاولة' } : g)));
  };
  const grdPickSubject = (subjId: number) => {
    const g0 = grdRef.current;
    setGrd(g => ({ ...g, subjId, roomId: undefined, examId: undefined, rooms: [], exams: [], rows: [], orig: {}, focus: undefined, loadingMeta: true, error: undefined }));
    grdCall('meta', { stageId: g0.stageId, subjectId: subjId }, () => setGrd(g => (g.loadingMeta ? { ...g, loadingMeta: false, error: 'EMIS لا يرد — أعد المحاولة' } : g)));
  };
  const grdPickRoom = (roomId: number) => { setGrd(g => ({ ...g, roomId, rows: [], orig: {}, focus: undefined })); setTimeout(grdMaybeStudents, 0); };
  const grdPickExam = (examId: number) => { setGrd(g => ({ ...g, examId, rows: [], orig: {}, focus: undefined })); setTimeout(grdMaybeStudents, 0); };
  const grdSetGrade = (id: number, grade: string) => setGrd(g => ({ ...g, rows: g.rows.map(r => (r.id === id ? { ...r, grade } : r)) }));
  const grdFocus = (id?: number) => setGrd(g => ({ ...g, focus: id }));
  const grdSave = () => {
    const g = grdRef.current;
    const exam = g.exams.find(e => e.id === g.examId);
    const changed = gradeChanges(g);
    if (!exam || !changed.length || g.saving) return;
    const send = () => {
      setGrd(x => ({ ...x, saving: true, focus: undefined }));
      grdCall('save', { stageId: g.stageId, subjectId: g.subjId, roomId: g.roomId, examId: g.examId, max: exam.max, changes: changed.map(r => ({ id: r.id, grade: r.grade })), key: `${g.roomId}|${g.examId}` }, () => setGrd(x => (x.saving ? { ...x, saving: false, error: 'EMIS لا يرد — أعد المحاولة' } : x)), 120000);
    };
    Alert.alert('تأكيد الإرسال إلى EMIS', `سيتم إرسال ${changed.length} درجة إلى EMIS نهائياً. متابعة؟`, [
      { text: 'إلغاء', style: 'cancel' },
      { text: 'نعم، أرسِل', onPress: send },
    ]);
  };
  const onGrades = (raw: string) => {
    let r: { action?: string; key?: string; error?: string; stages?: GStage[]; subjects?: GSubject[]; rooms?: GRoom[]; exams?: GExam[]; rows?: GRow[]; ok?: number; failed?: number; failures?: string[]; stageId?: number; subjectId?: number };
    try { r = JSON.parse(raw); } catch { return; }
    if (grdTimer.current) clearTimeout(grdTimer.current);
    const g = grdRef.current;
    const mkOrig = (rows: GRow[]) => Object.fromEntries(rows.map(rr => [rr.id, rr.grade])) as Record<number, string>;
    if (r.action === 'stages') {
      if (r.error || !r.stages) return setGrd(x => ({ ...x, loadingStages: false, error: r.error || 'تعذّرت قراءة الصفوف' }));
      return setGrd(x => ({ ...x, loadingStages: false, stages: r.stages! }));
    }
    if (r.action === 'subjects') {
      if (r.stageId !== g.stageId) return;
      if (r.error || !r.subjects) return setGrd(x => ({ ...x, loadingSubjects: false, error: r.error || 'تعذّرت قراءة المواد' }));
      return setGrd(x => ({ ...x, loadingSubjects: false, subjects: r.subjects! }));
    }
    if (r.action === 'meta') {
      if (r.subjectId !== g.subjId) return;
      if (r.error) return setGrd(x => ({ ...x, loadingMeta: false, error: r.error }));
      return setGrd(x => ({ ...x, loadingMeta: false, rooms: r.rooms || [], exams: r.exams || [] }));
    }
    if (r.action === 'students') {
      if (r.key !== `${g.roomId}|${g.examId}`) return;
      if (r.error) return setGrd(x => ({ ...x, loadingStudents: false, error: r.error }));
      const rows = (r.rows || []) as GRow[];
      return setGrd(x => ({ ...x, loadingStudents: false, rows, orig: mkOrig(rows) }));
    }
    if (r.action === 'save') {
      if (r.error) { setGrd(x => ({ ...x, saving: false })); return void Alert.alert('لم تُحفظ الدرجات', r.error); }
      const rows = (r.rows || []) as GRow[];
      setGrd(x => ({ ...x, saving: false, savedAt: Date.now(), ...(rows.length ? { rows, orig: mkOrig(rows) } : {}) }));
      const okN = r.ok || 0, badN = r.failed || 0;
      if (badN) Alert.alert(`أُرسلت ${okN} · فشلت ${badN}`, (r.failures || []).join('\n') || 'بعض الدرجات لم تُقبل في EMIS');
      else toast(`تم حفظ ${okN} درجة في EMIS`);
      return;
    }
  };
  const openGrades = () => {
    setShowSettings(false);
    setGrd(g => ({ ...g, visible: true }));
    if (!grdRef.current.stages.length) grdLoadStages();
  };

  /* (v8.63) الإحصاء من بيانات المزامنة */
  const staffNames = useRef<Record<number, string>>({});
  useEffect(() => {
    afterStart(2000, () =>
      AsyncStorage.getItem(K_SNAP)
        .then(v => {
          const sn = v ? JSON.parse(v) : null;
          if (sn?.staff) staffNames.current = { ...sn.staff, ...staffNames.current };
        })
        .catch(() => {}),
    );
  }, []);
  const staffRecs = (): [number, Record<string, unknown>][] => {
    const m = new Map<number, unknown>();
    Object.entries(emisCache.current.staff).forEach(([id, r]) => m.set(Number(id), r));
    if (peopleRef.current.kind === 'staff')
      peopleRef.current.rows.forEach(r => {
        staffNames.current[r.id] = r.name;
        if (r.rec) m.set(r.id, r.rec);
      });
    return [...m].filter(([, r]) => r) as [number, Record<string, unknown>][];
  };
  const schoolStats = useMemo(() => {
    // (v8.81) لا يُحسب إلا عند فتح صفحة الإحصاء (كان يُحسب عند كل فتح للتطبيق)
    if (!statsOn) return { blocks: [] as StatBlock[], totals: [] as [string, number][], empty: true };
    const rows = (roster.rows || []).filter(r => !r.failed).sort(rosterOrder);
    const byStage = new Map<string, [number, number]>();
    const byRoom = new Map<string, number>();
    const ages = new Map<string, number>();
    // (v8.64) من في كل شريط (يظهر عند الضغط عليه)
    const who = new Map<string, StatPerson[]>();
    const addWho = (k: string, p: StatPerson) => (who.get(k) || who.set(k, []).get(k)!).push(p);
    const now = new Date();
    rows.forEach(r => {
      const nm = r.full || [r.name, r.father, r.gf, r.ggf].filter(Boolean).join(' ') || `#${r.id}`;
      const g = byStage.get(r.stage || 'بدون صف') || [0, 0];
      if (r.gender === 'f') g[1]++;
      else g[0]++;
      byStage.set(r.stage || 'بدون صف', g);
      addWho('st|' + (r.stage || 'بدون صف'), { name: nm, sub: r.room ? `شعبة ${r.room}` : '', s: r.gender === 'f' ? 1 : 0 });
      byRoom.set(`${r.stage} / ${r.room || '—'}`, (byRoom.get(`${r.stage} / ${r.room || '—'}`) || 0) + 1);
      addWho('rm|' + `${r.stage} / ${r.room || '—'}`, { name: nm, sub: r.gender === 'f' ? 'أنثى' : 'ذكر' });
      const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(r.dob || '');
      if (m) {
        let age = now.getFullYear() - Number(m[1]);
        if (now.getMonth() + 1 < Number(m[2]) || (now.getMonth() + 1 === Number(m[2]) && now.getDate() < Number(m[3]))) age--;
        if (age > 3 && age < 40) {
          ages.set(`${age} سنة`, (ages.get(`${age} سنة`) || 0) + 1);
          addWho('ag|' + `${age} سنة`, { name: nm, sub: [r.stage, r.room, (r.dob || '').slice(0, 10)].filter(Boolean).join(' · ') });
        }
      }
    });
    const staff = staffRecs();
    const tStr = (v: unknown) => (v == null ? '' : String(v)).trim();
    const isT = (r: Record<string, unknown>) => r.isTeacher === true || tStr(r.employeeCategory) === 'تدريسي';
    const edu = new Map<string, [number, number]>();
    const spec = new Map<string, number>();
    const sex: [string, [number, number]][] = [
      ['المعلمون', [0, 0]],
      ['الإداريون والموظفون', [0, 0]],
    ];
    staff.forEach(([id, r]) => {
      // (v8.83) الاسم من القائمة، وإلا من حقول السجل نفسه (name + الأب…)، وإلا الرقم
      const recName = [r.name, r.fatherName, r.grandFatherName, r.fathersGrandFatherName].map(tStr).filter(Boolean).join(' ');
      const nm = staffNames.current[id] || recName || tStr(r.fullName) || `#${id}`;
      const t = isT(r);
      const e = tStr(r.educationLevel) || 'غير محدد';
      const v = edu.get(e) || [0, 0];
      v[t ? 0 : 1]++;
      edu.set(e, v);
      const sp = tStr(r.specialization);
      addWho('ed|' + e, { name: nm, sub: [t ? 'معلم' : 'موظف', sp].filter(Boolean).join(' · '), s: t ? 0 : 1 });
      if (t && sp) {
        spec.set(sp, (spec.get(sp) || 0) + 1);
        addWho('sp|' + sp, { name: nm, sub: tStr(r.educationLevel) });
      }
      const female = Number(r.gender) === 2 || /انث|أنث/.test(tStr(r.gender));
      sex[t ? 0 : 1][1][female ? 1 : 0]++;
      addWho('sx|' + sex[t ? 0 : 1][0], { name: nm, sub: sp, s: female ? 1 : 0 });
    });
    const W = (k: string) => (who.get(k) || []).sort((a, b) => (a.s || 0) - (b.s || 0) || lc(a.name, b.name));
    const blocks: StatBlock[] = [];
    if (rows.length) {
      blocks.push({ title: 'الطلاب حسب الصف', legend: ['ذكور', 'إناث'], bars: [...byStage].map(([label, v]) => ({ label, values: v, people: W('st|' + label) })) });
      blocks.push({ title: 'عدد الطلاب في كل شعبة', legend: [], bars: [...byRoom].map(([label, n]) => ({ label, values: [n], people: W('rm|' + label) })) });
      if (ages.size) blocks.push({ title: 'أعمار الطلاب', legend: [], bars: [...ages].sort((x, y) => parseInt(x[0]) - parseInt(y[0])).map(([label, n]) => ({ label, values: [n], people: W('ag|' + label) })) });
    }
    if (staff.length) {
      blocks.push({ title: 'الكادر حسب الجنس', legend: ['ذكور', 'إناث'], bars: sex.map(([label, v]) => ({ label, values: v, people: W('sx|' + label) })) });
      blocks.push({ title: 'التحصيل الدراسي', legend: ['معلمون', 'إداريون'], bars: [...edu].sort((x, y) => y[1][0] + y[1][1] - x[1][0] - x[1][1]).map(([label, v]) => ({ label, values: v, people: W('ed|' + label) })) });
      if (spec.size) blocks.push({ title: 'المعلمون حسب الاختصاص', legend: [], bars: [...spec].sort((x, y) => y[1] - x[1]).map(([label, n]) => ({ label, values: [n], people: W('sp|' + label) })) });
    }
    const totals: [string, number][] = [
      ['طالب', rows.length],
      ['شعبة', byRoom.size],
      ['معلم', staff.filter(([, r]) => isT(r)).length || homeCounts.teachers || 0],
      ['موظف', staff.filter(([, r]) => !isT(r)).length || homeCounts.staff || 0],
    ];
    return { blocks, totals, empty: !rows.length && !staff.length };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roster.rows, people.rows, homeCounts, statsOn]);
  const exportSchoolStats = async () => {
    setStatsBusy(true);
    try {
      const f = await loadFontsB64();
      await sharePdf(schoolStatsHtml(schoolStats.blocks, schoolStats.totals, schoolRef.current || '', archRef.current.style.theme, f.r, f.b), 'التقرير الإحصائي للمدرسة');
    } catch (e) {
      Alert.alert('تعذّر إنشاء التقرير', (e as Error)?.message || '');
    } finally {
      setStatsBusy(false);
    }
  };

  /* (v8.63) مقارنة كل مزامنة بالسابقة (داخل الهاتف فقط) */
  type Snap = { t: number; stu: Record<number, [string, string, string]>; staff: Record<number, string> };
  const diffStudents = async (rows: RosterRow[]) => {
    const now: Snap['stu'] = {};
    rows.filter(r => !r.failed && r.id != null).forEach(r => (now[Number(r.id)] = [studentName(r, '4') || r.full || '', r.stage || '', r.room || '']));
    let prev: Snap | null = null;
    try {
      prev = JSON.parse((await AsyncStorage.getItem(K_SNAP)) || 'null');
    } catch {
      /* ignore */
    }
    const n = Object.keys(now).length;
    const snap: Snap = { t: Date.now(), stu: now, staff: prev?.staff || {} };
    if (prev && Object.keys(prev.stu).length && n >= Object.keys(prev.stu).length * 0.5) {
      const added: DiffPerson[] = [];
      const removed: DiffPerson[] = [];
      const moved: DiffPerson[] = [];
      Object.entries(now).forEach(([id, [name, st, rm]]) => {
        const o = prev!.stu[Number(id)];
        if (!o) added.push({ name, stage: st, room: rm });
        else if (o[1] !== st || o[2] !== rm) moved.push({ name, from: [o[1], o[2]].filter(Boolean).join(' / '), to: [st, rm].filter(Boolean).join(' / ') });
      });
      Object.entries(prev.stu).forEach(([id, [name, st, rm]]) => !now[Number(id)] && removed.push({ name, stage: st, room: rm }));
      const d: SyncDiff = { t: snap.t, prevT: prev.t, added, removed, moved, staffAdded: [], staffRemoved: [] };
      setDiff(d);
      AsyncStorage.setItem(K_DIFF, JSON.stringify(d)).catch(() => {});
    }
    if (n) AsyncStorage.setItem(K_SNAP, JSON.stringify(snap)).catch(() => {});
  };
  const diffStaff = async (list: { id: number; name: string }[]) => {
    let prev: Snap | null = null;
    try {
      prev = JSON.parse((await AsyncStorage.getItem(K_SNAP)) || 'null');
    } catch {
      /* ignore */
    }
    const now: Snap['staff'] = {};
    list.forEach(e => (now[e.id] = e.name));
    staffNames.current = { ...staffNames.current, ...now };
    if (prev && Object.keys(prev.staff || {}).length && list.length >= Object.keys(prev.staff).length * 0.5) {
      const staffAdded = list.filter(e => !prev!.staff[e.id]).map(e => ({ name: e.name }));
      const staffRemoved = Object.entries(prev.staff)
        .filter(([id]) => !now[Number(id)])
        .map(([, name]) => ({ name }));
      setDiff(d => {
        const base: SyncDiff = d && Date.now() - d.t < 30 * 60000 ? d : { t: Date.now(), prevT: prev!.t, added: [], removed: [], moved: [], staffAdded: [], staffRemoved: [] };
        const n = { ...base, staffAdded, staffRemoved };
        AsyncStorage.setItem(K_DIFF, JSON.stringify(n)).catch(() => {});
        return n;
      });
    }
    if (list.length) AsyncStorage.setItem(K_SNAP, JSON.stringify({ t: prev?.t || Date.now(), stu: prev?.stu || {}, staff: now })).catch(() => {});
  };

  /* (v8.62) خدمات EMIS: القائمة من EMIS نفسه حسب صلاحيات الحساب */
  useEffect(() => {
    AsyncStorage.multiGet([K_SERVICES, K_FAVS])
      .then(([[, a], [, b]]) => {
        if (a) setServices(x => ({ ...x, items: JSON.parse(a) }));
        if (b) setFavs(JSON.parse(b));
      })
      .catch(() => {});
  }, []);
  const loadMenu = () => {
    setServices(x => ({ ...x, loading: true, error: undefined }));
    if (menuTimer.current) clearTimeout(menuTimer.current);
    menuTimer.current = setTimeout(() => setServices(x => (x.loading ? { ...x, loading: false, error: 'EMIS لا يرد — افتح EMIS وسجّل الدخول ثم اضغط تحديث' } : x)), 20000);
    emisRef.current?.injectJavaScript('window.__emisMenu&&window.__emisMenu();true;');
  };
  const onMenu = (raw: string) => {
    let r: { error?: string; items?: EmisPage[] };
    try {
      r = JSON.parse(raw);
    } catch {
      return;
    }
    if (menuTimer.current) clearTimeout(menuTimer.current);
    if (r.error || !r.items?.length) return setServices(x => ({ ...x, loading: false, error: r.error || 'لم تُقرأ أي خدمة — افتح EMIS وسجّل الدخول' }));
    setServices(x => ({ ...x, loading: false, error: undefined, items: r.items!, t: Date.now() }));
    AsyncStorage.setItem(K_SERVICES, JSON.stringify(r.items)).catch(() => {});
  };
  const openServices = () => {
    setShowSettings(false);
    setShowTools(false);
    setServices(x => ({ ...x, visible: true }));
    loadMenu();
  };
  const toggleFav = (path: string) =>
    setFavs(f => {
      const n = f.includes(path) ? f.filter(x => x !== path) : [...f, path];
      AsyncStorage.setItem(K_FAVS, JSON.stringify(n)).catch(() => {});
      toast(f.includes(path) ? 'أُزيلت من المفضلة' : 'أُضيفت إلى المفضلة');
      return n;
    });
  const openEmisPage = (p: EmisPage) => {
    emisFromServices.current = true;
    setEmisTitle(p.title.replace(/ی/g, 'ي').replace(/أدخال/g, 'إدخال'));
    setServices(x => ({ ...x, visible: false }));
    setShowHome(false);
    setActive('emis');
    emisRef.current?.injectJavaScript(`window.__emisGo?window.__emisGo(${JSON.stringify(p.path)}):(location.href=${JSON.stringify(p.path)});true;`);
  };
  const backToServices = () => {
    emisFromServices.current = false;
    setEmisTitle('');
    setServices(x => ({ ...x, visible: true }));
  };

  /* (v8.58) التنقل بين الصفحات الرئيسية (الشريط السفلي والصفحة الرئيسية) */
  const goHome = (k: HomeKey | 'home') => {
    const hideAll = () => {
      setShowTools(false);
      setShowSettings(false);
      setPeople(p => (p.visible ? { ...p, visible: false, one: undefined } : p));
      setArch(a => (a.visible && !a.running ? { ...a, visible: false } : a));
      setServices(x => (x.visible ? { ...x, visible: false } : x));
      setAtt(a => (a.visible ? { ...a, visible: false } : a));
      setGrd(g => (g.visible ? { ...g, visible: false, focus: undefined } : g));
      setStatsOn(false);
      setTr(t => (t.visible ? { ...t, visible: false } : t));
    };
    if (k === 'settings') return setShowSettings(true);
    hideAll();
    if (k === 'home') return setShowHome(true);
    if (k === 'tools') {
      setShowHome(false);
      return setShowTools(true);
    }
    if (k === 'students') return openPeople('students');
    if (k === 'teachers') return openPeople('staff', 'teachers');
    if (k === 'staff') return openPeople('staff', 'admins');
    if (k === 'archive') {
      setArch(a => ({ ...a, doc: 'forms' }));
      return openArchive();
    }
    if (k === 'services') return openServices();
    if (k === 'attendance') return openAttendance();
    if (k === 'grades') return openGrades();
    if (k === 'stats') return setStatsOn(true);
    if (k === 'transfersIn' || k === 'transfersOut') {
      setTr(t => ({ ...t, visible: true, tab: k === 'transfersIn' ? 'in' : 'out' }));
      return loadTransfers();
    }
    if (k === 'cards') {
      setArch(a => ({ ...a, kind: 'students', doc: 'cards', scope: a.kind === 'students' ? a.scope : 'room' }));
      return openArchive();
    }
    emisFromServices.current = false;
    setEmisTitle('');
    setShowHome(false);
    if (k === 'emis' && emisStale.current) {
      emisStale.current = false;
      emisRef.current?.injectJavaScript('location.reload();true;');
    }
    setActive(k === 'emis' ? 'emis' : 'site');
  };
  goHomeRef.current = goHome;

  const renderPane = (p: Pane) => {
    const url = normUrl(p === 'site' ? settings.siteUrl : settings.emisUrl);
    const desktop = p === 'emis' && settings.desktopEmis;
    const on = split || active === p;
    return (
      <View
        key={p}
        // في وضع التبويبات تبقى النافذتان بحجمهما الكامل (حتى يعمل السكربت في الخلفية)
        // والنافذة غير النشطة تختفي خلف النشطة فقط
        style={split ? styles.splitPane : [styles.stacked, { zIndex: on ? 2 : 1, elevation: on ? 2 : 1 }]}
        pointerEvents={on ? 'auto' : 'none'}
      >
        <WebView
          key={`${p}-${reloadKey[p]}-${url}-${desktop ? 'd' : 'm'}-${p === 'emis' && settings.desktopUA ? 'u' : ''}-${rulesJson.length}`}
          ref={views[p]}
          source={{ uri: url }}
          style={styles.fill}
          injectedJavaScript={injection}
          injectedJavaScriptBeforeContentLoaded={desktop ? desktopViewportJs(DESKTOP_WIDTH) : undefined}
          userAgent={p === 'emis' && settings.desktopUA ? DESKTOP_UA : undefined}
          injectedJavaScriptForMainFrameOnly
          onMessage={onMessage(p)}
          onNavigationStateChange={onNav(p)}
          onLoadStart={() => setLoading(l => ({ ...l, [p]: true }))}
          onLoadEnd={() => {
            setLoading(l => ({ ...l, [p]: false }));
            if (p === 'emis') setTimeout(() => whereThen(() => {}), 1500);
          }}
          javaScriptEnabled
          domStorageEnabled
          sharedCookiesEnabled
          thirdPartyCookiesEnabled
          cacheEnabled
          incognito={false}
          setSupportMultipleWindows={false}
          originWhitelist={['*']}
          mixedContentMode="compatibility"
          scalesPageToFit
          setBuiltInZoomControls
          setDisplayZoomControls={false}
          webviewDebuggingEnabled
          onError={e => addError(p, 'error', `تعذّر فتح الصفحة: ${e.nativeEvent.description}`)}
        />
        {loading[p] ? <View style={styles.progress} /> : null}
      </View>
    );
  };

  // (v8.63) شاشة التحميل بعد كل الـ hooks (وضعها قبلها كان يُغلق التطبيق)
  if (!ready || !fontsLoaded) {
    return (
      <View style={[styles.fill, styles.center, { backgroundColor: colors.header }]}>
        <ActivityIndicator color={colors.gold} size="large" />
      </View>
    );
  }

  return (
    <SafeAreaView style={[styles.fill, { backgroundColor: page === 'web' || page === 'home' || page === 'tools' || page === 'settings' ? colors.header : colors.bg }]} edges={['top']}>
      <StatusBar style={page === 'web' || page === 'home' || page === 'tools' || page === 'settings' || themeName() === 'dark' ? 'light' : 'dark'} />

      {/* (v8.51) الرأس: الشعار والاسم واسم المدرسة وحالة EMIS */}
      {page === 'web' ? (
      <View style={styles.header}>
        <Pressable onPress={() => (emisTitle && active === 'emis' ? backToServices() : goHome('home'))} style={styles.logo} accessibilityLabel="رجوع">
          <Icon name="arrow-right" size={22} color="#fff" />
        </Pressable>
        {/* (v8.64) حُذف التبديل بين الشاشتين: عنوان الصفحة فقط، والتنقل من الرئيسية */}
        <View style={{ flex: 1 }}>
          <T bold style={{ color: '#fff', fontSize: 15.5 }} numberOfLines={1}>
            {emisTitle && active === 'emis' ? emisTitle : active === 'site' ? 'موقع الطلاب' : 'EMIS'}
          </T>
          {active === 'emis' ? (
            <View style={{ flexDirection: ROW, alignItems: 'center', gap: 5 }}>
              {emisOk ? <View style={styles.statusDot} /> : null}
              <T style={{ color: 'rgba(255,255,255,0.7)', fontSize: 11 }}>{emisOk ? 'متصل' : 'النظام الرسمي'}</T>
            </View>
          ) : null}
        </View>
        {page === 'web' ? (
          <IconButton
            icon="refresh"
            onPress={() => reload(active === 'excel' ? 'emis' : active)}
            onLongPress={() => {
              reload('site');
              reload('emis');
              toast('إعادة تحميل الشاشتين');
            }}
            accessibilityLabel="إعادة تحميل"
          />
        ) : null}
      </View>
      ) : null}

      <View style={[styles.fill, { backgroundColor: colors.bg }]}>
        <View style={[styles.fill, split ? { flexDirection: 'column' } : null]}>
          {IS_PUBLIC ? null : renderPane('site')}
          {split && <View style={styles.divider} />}
          {renderPane('emis')}
        </View>


        {/* (v8.51) صفحتا الأدوات والإعدادات داخل التطبيق (فوق الصفحات، تحت الشريط السفلي) */}
        {showHome ? (
          <View style={[styles.stacked, { zIndex: 19, elevation: 19, backgroundColor: colors.bg }]}>
            <HomeScreen transfers={trCounts(tr.data)} school={roster.school} counts={homeCounts} grades={homeGrades} emisOk={emisOk} sync={sync} onSync={syncAll} updateBadge={!!pendingUpdate} onGo={goHome} />
          </View>
        ) : null}
        {showTools ? (
          <View style={[styles.stacked, { zIndex: 20, elevation: 20, backgroundColor: colors.bg }]}>
            <ToolsScreen inline visible onClose={() => goHome('home')} onTool={onTool} opsCount={ops.length} recOn={recOn} backRef={toolsBack} />
          </View>
        ) : null}
        {att.visible ? (
          <View style={[styles.stacked, { zIndex: 20.4, elevation: 20.4, backgroundColor: colors.bg }]}>
            <AttendanceScreen
              state={att}
              school={roster.school}
              onBack={() => attGuard(() => goHome('home'))}
              onChange={c => setAtt(a => ({ ...a, ...c }))}
              onPickRoom={(st, rm) => attGuard(() => attLoadDay(st, rm, attRef.current.date))}
              onDate={d => attGuard(() => (attRef.current.roomId && attRef.current.stageId ? attLoadDay(attRef.current.stageId, attRef.current.roomId, d) : setAtt(a => ({ ...a, date: d }))))}
              onToggle={attToggle}
              onType={attType}
              onAllPresent={() =>
                Alert.alert('الكل حاضر', `تسجيل كل طلاب الشعبة (${att.rows.length}) حاضرين وحفظ الغياب في EMIS؟`, [
                  { text: 'إلغاء', style: 'cancel' },
                  {
                    text: 'نعم، احفظ',
                    onPress: () => {
                      setAtt(a => ({ ...a, rows: a.rows.map(r => ({ ...r, absent: false, type: '' })) }));
                      setTimeout(() => {
                        const a = attRef.current;
                        // الكل حاضر ومأخوذ مسبقاً بدون غائبين: لا شيء يُرسل
                        if (a.taken && !attChanges(a)) return toast('الكل حاضر — محفوظ مسبقاً في EMIS');
                        attSave();
                      }, 120);
                    },
                  },
                ])
              }
              onSave={attSave}
              onReloadClasses={attLoadClasses}
              onLoadRecord={attLoadRecord}
              onLetter={attLetters}
            />
          </View>
        ) : null}
        {grd.visible ? (
          <View style={[styles.stacked, { zIndex: 20.4, elevation: 20.4, backgroundColor: colors.bg }]}>
            <GradesScreen
              state={grd}
              school={roster.school}
              onBack={() => grdClose(() => goHome('home'))}
              onChange={c => setGrd(g => ({ ...g, ...c }))}
              onReloadStages={grdLoadStages}
              onPickStage={grdPickStage}
              onPickSubject={grdPickSubject}
              onPickRoom={grdPickRoom}
              onPickExam={grdPickExam}
              onSetGrade={grdSetGrade}
              onFocus={grdFocus}
              onSave={grdSave}
            />
          </View>
        ) : null}
        {tr.visible ? (
          <View style={[styles.stacked, { zIndex: 20.5, elevation: 20.5, backgroundColor: colors.bg }]}>
            <TransfersScreen st={tr} onBack={() => goHome('home')} onRefresh={loadTransfers} onTab={t => setTr(x => ({ ...x, tab: t }))} onOpenEmis={() => goHome('emis')} onDry={runDry} dryState={dryState} />
          </View>
        ) : null}
        {statsOn ? (
          <View style={[styles.stacked, { zIndex: 20.4, elevation: 20.4, backgroundColor: colors.bg }]}>
            <SchoolStatsScreen
              totals={schoolStats.totals}
              blocks={schoolStats.blocks}
              diff={diff}
              empty={schoolStats.empty}
              busy={statsBusy}
              onBack={() => goHome('home')}
              onExport={exportSchoolStats}
              onSync={() => {
                goHome('home');
                syncAll();
              }}
            />
          </View>
        ) : null}
        {services.visible ? (
          <View style={[styles.stacked, { zIndex: 20.3, elevation: 20.3, backgroundColor: colors.bg }]}>
            <ServicesScreen
              state={services}
              favs={favs}
              onToggleFav={toggleFav}
              onBack={() => goHome('home')}
              onRefresh={loadMenu}
              onOpen={openEmisPage}
            />
          </View>
        ) : null}
        {people.visible ? (
          <View style={[styles.stacked, { zIndex: 20.5, elevation: 20.5, backgroundColor: colors.bg }]}>
            <PeopleScreen
              state={people}
              onBack={() => setPeople(p => ({ ...p, visible: false, one: undefined }))}
              onRefresh={() => loadPeople(people.kind, people.only)}
              onOpen={openPerson}
              onCloseOne={() => setPeople(p => ({ ...p, one: undefined }))}
              onSave={savePerson}
              onPickImage={pickImage}
              onAdd={openNew}
              backRef={peopleBack}
            />
          </View>
        ) : null}
        {arch.visible ? (
          <View style={[styles.stacked, { zIndex: 20.7, elevation: 20.7, backgroundColor: colors.bg }]}>
            <ArchiveScreen
              state={arch}
              school={roster.school}
              onBack={() => {
                if (arch.running) emisRef.current?.injectJavaScript('window.__emisArchiveStop&&window.__emisArchiveStop();true;');
                setArch(a => ({ ...a, visible: false, running: false }));
                if (!showTools) setShowHome(true);
              }}
              onChange={archChange}
              onReload={() => (arch.kind === 'staff' ? archLoadStaff() : archLoadStudents(true))}
              onMake={archMake}
              onStop={() => {
                emisRef.current?.injectJavaScript('window.__emisArchiveStop&&window.__emisArchiveStop();true;');
                setArch(a => ({ ...a, running: false }));
              }}
            />
          </View>
        ) : null}
        {showSettings ? (
          <View style={[styles.stacked, { zIndex: 21, elevation: 21, backgroundColor: colors.bg }]}>
      <SettingsScreen
        inline
        nameMode={nameMode}
        onNameMode={setNameMode}
        pendingUpdate={pendingUpdate ? pendingUpdate.version : ''}
        onOpenUpdate={() => pendingUpdate && setUpdate(pendingUpdate)}
        owner={!!settings.owner}
        updatesOff={!!settings.updatesOff && !settings.owner}
        onToggleUpdates={() => {
          const off = !settingsRef.current.updatesOff;
          saveSettings({ ...settingsRef.current, updatesOff: off });
          if (off) {
            setPendingUpdate(null);
            toast('أُغلقت التحديثات على هذا الهاتف');
          } else {
            toast('فُعّلت التحديثات');
            setTimeout(() => checkUpdatesRef.current(true), 300);
          }
        }}
        onToggleOwner={() => {
          const on = !settingsRef.current.owner;
          saveSettings({ ...settingsRef.current, owner: on });
          toast(on ? 'وضع المالك: تصلك التحديثات قبل الجميع' : 'أُلغي وضع المالك');
          if (on) setTimeout(() => checkUpdatesRef.current(true), 300);
        }}
        visible={showSettings}
        settings={settings}
        errors={errors}
        onClose={() => setShowSettings(false)}
        onSave={s => {
          // المظهر ووضع المالك يُحفظان فوراً عند تغييرهما، فلا تُرجعهما نسخة الإعدادات المفتوحة
          saveSettings({ ...s, theme: settingsRef.current.theme, nameMode: settingsRef.current.nameMode, owner: settingsRef.current.owner, updatesOff: settingsRef.current.updatesOff });
          setShowSettings(false);
          toast('تم حفظ الإعدادات');
        }}
        onClearData={clearHelperData}
        onClearErrors={() => setErrors([])}
        onCopyLogs={() =>
          Clipboard.setStringAsync(buildLogText())
            .then(() => toast('تم نسخ السجل'))
            .catch(() => toast('تعذّر النسخ'))
        }
        onShareLogs={() => Share.share({ message: buildLogText() }).catch(() => {})}
        onCompare={() => {
          setShowSettings(false);
          startCompare();
        }}
        onShowOps={() => {
          setShowSettings(false);
          setShowOps(true);
        }}
        onAudit={src => {
          setShowSettings(false);
          startAudit(src);
        }}
        onStats={() => {
          setShowSettings(false);
          startStats();
        }}
        onTransfer={() => {
          setShowSettings(false);
          loadTransfer();
        }}
        onPlaceFix={() => {
          setShowSettings(false);
          startPlaceFix();
        }}
        onRoster={() => {
          setShowSettings(false);
          openRoster();
        }}
        onTools={() => {
          setShowSettings(false);
          setShowTools(true);
        }}
        onForm6={() => {
          setShowSettings(false);
          directForm6();
        }}
        opsCount={ops.length}
        onShowGuide={() => {
          setShowSettings(false);
          setShowGuide(true);
        }}
        onCheckUpdate={() => checkUpdates(true)}
        onShareApp={shareApp}
        sharing={sharing}
        theme={settings.theme || 'auto'}
        onTheme={t => saveSettings({ ...settings, theme: t })}
        versionText={`التطبيق v${installedVersion()} (بناء ${installedBuild()}) · السكربت v${script?.version || '?'}`}
      />
          </View>
        ) : null}

        {/* شريط صغير أثناء الفحص/الإرسال */}
        {busyText ? (
          <SafeAreaView edges={['bottom']} style={styles.busyWrap} pointerEvents="none">
            <View style={styles.busy}>
              <ActivityIndicator color="#fff" size="small" />
              <T bold style={{ color: '#fff', fontSize: 13, flex: 1 }} numberOfLines={1}>
                {busyText}
              </T>
            </View>
          </SafeAreaView>
        ) : null}
      </View>

      {/* (v8.60) بلا شريط سفلي: مساحة أسفل الشاشة فقط */}
      <SafeAreaView edges={['bottom']} style={{ backgroundColor: page === 'web' ? colors.card : colors.bg }} />

      <PreviewModal preview={preview} onCancel={previewCancel} onSend={previewSend} />


      <OpsScreen
        visible={showOps}
        ops={ops}
        onClose={() => setShowOps(false)}
        onExport={exportOps}
        onClear={() => {
          opsRef.current = [];
          setOpsState([]);
          AsyncStorage.removeItem(K_OPS_APP).catch(() => {});
        }}
      />
      <AuditScreen
        state={audit}
        onClose={() => {
          if (audit.running) emisRef.current?.injectJavaScript('window.__emisAuditStop=true;true;');
          if (auditTimer.current) clearTimeout(auditTimer.current);
          setAudit(a => ({ ...a, visible: false, running: false }));
        }}
        onStop={() => emisRef.current?.injectJavaScript('window.__emisAuditStop=true;true;')}
        onRestart={() => {
          auditForce.current = true;
          startAudit(audit.source);
        }}
        onExport={exportAudit}
        fixing={fixing}
        onFix={fixAudit}
      />
      <StatsScreen
        state={{ ...stats, school: roster.school || undefined }}
        onClose={() => {
          if (stats.emis.running) emisRef.current?.injectJavaScript('window.__emisStatsStop=true;true;');
          setStats(x => ({ ...x, visible: false }));
        }}
        onRefresh={() => {
          statsForce.current = true;
          startStats();
        }}
        onExport={exportStats}
      />
      <TransferScreen
        state={transfer}
        busyId={moving}
        onClose={() => setTransfer(t => ({ ...t, visible: false }))}
        onReload={loadTransfer}
        onMove={startMove}
      />
      <PlaceFixScreen
        state={placeFix}
        onClose={() => {
          if (placeFix.step === 'scan' || placeFix.step === 'apply') emisRef.current?.injectJavaScript('window.__emisPlaceStop=true;true;');
          if (placeTimer.current) clearTimeout(placeTimer.current);
          setPlaceFix(p => ({ ...p, visible: false }));
        }}
        onApply={applyPlaceFix}
        onStop={() => emisRef.current?.injectJavaScript('window.__emisPlaceStop=true;true;')}
        onRestart={startPlaceFix}
      />
      <RosterScreen
        state={roster}
        nameMode={nameMode}
        onNameMode={setNameMode}
        busy={rosterBusy}
        onClose={() => {
          if (roster.running) emisRef.current?.injectJavaScript('window.__emisRosterStop=true;true;');
          if (rosterTimer.current) clearTimeout(rosterTimer.current);
          setRoster(r => ({ ...r, visible: false, running: false }));
        }}
        onReload={() => loadRoster(true)}
        onStop={() => emisRef.current?.injectJavaScript('window.__emisRosterStop=true;true;')}
        onExport={exportRoster}
        onForm6={() => exportForm6()}
      />
      <DaftarScreen state={daftar} onClose={() => setDaftar(d => ({ ...d, visible: false }))} onReload={loadDaftarRows} />
      <QeedScreen
        state={qeed}
        nameMode={nameMode}
        onNameMode={setNameMode}
        onClose={() => !qeed.busy && setQeed(q => ({ ...q, visible: false }))}
        onImport={importQeed}
        onClear={clearQeed}
        onMake={makeQeed}
        previewHtml={qeedPreviewHtml}
        onPickToggle={qeedPickToggle}
        onPickAll={qeedPickAll}
        onPickNone={qeedPickNone}
        onPickClose={qeedPickClose}
        onPickMake={qeedPickMake}
        onPickLogo={pickQeedLogo}
        onFetchLogo={fetchQeedLogo}
        onClearLogo={clearQeedLogo}
        onPreview={previewQeed}
        onStyle={st => {
          setQeed(q => ({ ...q, style: st }));
          AsyncStorage.setItem(K_QEED_STYLE, JSON.stringify(st)).catch(() => {});
        }}
        onShareReport={() => qeed.report && Share.share({ message: qeed.report.text }).catch(() => {})}
      />
      <SheetPicker
        visible={!!sheetPick}
        title={sheetPick ? SHEET_TITLE[sheetPick.kind] : ''}
        options={sheetPick?.options || []}
        busy={sheetBusy}
        onPick={pickSheet}
        nameMode={nameMode}
        onNameMode={setNameMode}
        onClose={() => !sheetBusy && setSheetPick(null)}
      />
      <UpdateModal manifest={update} onClose={() => setUpdate(null)} />
      <CompareScreen
        state={cmp}
        onClose={() => {
          compareStep.current = 'none';
          setCmp(c => ({ ...c, visible: false }));
        }}
        onRefresh={() => {
          compareStep.current = 'none';
          startCompare();
        }}
        onMarkAll={markAllReviewed}
        onCopy={t =>
          Clipboard.setStringAsync(t)
            .then(() => toast('نُسخ التقرير'))
            .catch(() => {})
        }
      />

      <Onboarding
        visible={showGuide}
        onDone={() => {
          setShowGuide(false);
          if (!settingsRef.current.onboarded) saveSettings({ ...settingsRef.current, onboarded: true });
        }}
      />
    </SafeAreaView>
  );
}

const styles = themed(() =>
  StyleSheet.create({
  fill: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  header: { flexDirection: ROW, alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingTop: 6, paddingBottom: 10, backgroundColor: colors.header },
  logo: { width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' },
  seg: { flex: 1, flexDirection: ROW, backgroundColor: 'rgba(255,255,255,0.14)', borderRadius: 14, padding: 3 },
  segItem: { flex: 1, flexDirection: ROW, alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 7, borderRadius: 11 },
  segOn: { backgroundColor: '#fff' },
  status: { flexDirection: ROW, alignItems: 'center', gap: 5, paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999, backgroundColor: 'rgba(30,142,90,0.18)', borderWidth: 1, borderColor: 'rgba(127,224,176,0.35)' },
  statusDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#43C08A' },
  stacked: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#fff' },
  splitPane: { flex: 1, backgroundColor: '#fff' },
  divider: { height: 3, backgroundColor: colors.gold },
  progress: { position: 'absolute', top: 0, left: 0, right: 0, height: 3, backgroundColor: colors.gold },
  busyWrap: { position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 30, elevation: 30, padding: 10 },
  busy: { flexDirection: ROW, alignItems: 'center', gap: 10, backgroundColor: colors.header, borderWidth: 1, borderColor: colors.headerLine, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10 },
  }),
);
