/* (v8.91–8.93) «الدفتر الإلكتروني» (edustd.ur.gov.iq): الثالث المتوسط والسادس الإعدادي.
   - الموقع يُفتح داخل التطبيق، ويدخل المستخدم بنفسه برمز المدرسة والرقم السري من تطبيق المدرسة.
   - إبقاء الدخول: كل دقيقة طلب خفيف للموقع (لا يُعاد تحميل الصفحة) حتى لا يخرج بعد 10 دقائق بلا نشاط.
   - الجنس والفرع من المدرسة والصف في EMIS (قابلة للتغيير)، ثم «معلومات الطلبة» تلقائياً.
   - التعبئة من EMIS: الأسماء الستة وسنة التولد (السنة فقط) والشعبة، والجنسية والديانة إن طابقتا القائمة،
     و«خيارات» لكل طالب (أو للمحددين معاً بعد «تحديد الكل»): البصر ولديه رسوب وسبب لا يحق له،
     والافتراضي «سليم» و«لا يوجد رسوب» و«يحق له الاشتراك». اللغة والانتساب لا تُلمس.
   - (8.93) تسجيل الدخول أولاً في صفحة الموقع، ثم شاشة «التجهيز» في التطبيق (الموقع مخفي خلفها وجلسته حيّة)،
     وأيقونة «الموقع الرسمي» تفتح الدفتر نفسه، وشريط الموقع العلوي مخفي.
   - (8.94) «إضافة» تعبّئ ثم تضغط «حفظ البيانات» مباشرة بطلب المستخدم، ولا تحفظ إن لم يثبت حقل مطلوب؛
     والضغطة المطوّلة تعبئة فقط مع فتح الموقع للمراجعة. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Modal, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import WebView, { type WebViewMessageEvent } from 'react-native-webview';

import { isThirdMiddle } from './qeed';
import { arCompare, lc, type RosterRow, studentName } from './roster';
import { colors, ROW, themed } from './theme';
import { Button, IconButton, T } from './ui';

export const DAFTAR_URL = 'https://edustd.ur.gov.iq/studentssch';
const KEEP_ALIVE_MS = 60 * 1000;
/* خيارات «سبب لا يحق له» كما في الدفتر (2026-12) */
export const VISION = ['سليم', 'بصير'];
export const FAILS = ['لا يوجد رسوب', 'راسب مسبقاً'];
type Opts = { vision: string; fail: string; reason: string };
export const REASONS = ['يحق له الاشتراك', 'راسب سعي سنوي', 'راسب بالغياب', 'تارك', 'منقول', 'مؤجل', 'المواليد', 'محاولات', 'ادرج سهواً', 'انتساب لم يمتحن', 'مفصول'];

export type DaftarState = { visible: boolean; loading: boolean; error?: string; rows: RosterRow[]; school: string };
type Grade = '3' | '6';
type Gender = 'ذكر' | 'أنثى';
type Branch = 'متوسط' | 'علمي' | 'أدبي';

const an = (s?: string) =>
  String(s || '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[ـ\u064B-\u0652]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
export const isSixthPrep = (stage?: string) => {
  const t = an(stage);
  return /السادس|6/.test(t) && !/ابتدا/.test(t) && /اعداد|علمي|ادبي|احيائي|تطبيقي/.test(t);
};
export const branchOf = (stage?: string): Branch | '' => {
  const t = an(stage);
  if (/ادبي/.test(t)) return 'أدبي';
  if (/علمي|احيائي|تطبيقي/.test(t)) return 'علمي';
  return '';
};
export const yearOf = (dob?: string) => (String(dob || '').match(/(19|20)\d{2}/) || [''])[0];

/* مساعدات تُحقن في صفحة الدفتر: البحث عن الحقل بعنوانه أو بالنص داخله، وتعيين القيمة كما يفعل المستخدم */
const HELPERS = `
var N=function(s){return String(s||'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/[ـ\u064B-\u0652\uE000-\uF8FF]/g,'').replace(/\\s+/g,' ').trim();};
var post=function(o){try{window.ReactNativeWebView.postMessage(JSON.stringify(Object.assign({__daftar:1},o)))}catch(e){}};
var setV=function(el,v){var p=el.tagName==='SELECT'?HTMLSelectElement.prototype:(el.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype);var d=Object.getOwnPropertyDescriptor(p,'value');d&&d.set?d.set.call(el,v):(el.value=v);el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));};
var byLabel=function(lbl,tag){var w=N(lbl);var all=document.querySelectorAll('label,span,div,h5,h6,p,b,strong');for(var i=0;i<all.length;i++){var e=all[i];if(e.querySelector('select,input,textarea,button'))continue;if(N(e.textContent)!==w)continue;var fs=document.querySelectorAll(tag);for(var j=0;j<fs.length;j++){if(e.compareDocumentPosition(fs[j])&4)return fs[j];}}return null;};
var input=function(ph,lbl){return document.querySelector('input[placeholder="'+ph+'"]')||byLabel(lbl,'input');};
var opt=function(sel,txt){if(!sel||!txt)return null;var w=N(txt);var o=[].slice.call(sel.options);return o.find(function(x){return N(x.text)===w;})||o.find(function(x){var t=N(x.text);return t&&(t.indexOf(w)===0||w.indexOf(t)===0);})||null;};
var pick=function(sel,txt){var m=opt(sel,txt);if(!m)return false;if(sel.value!==m.value)setV(sel,m.value);return true;};
var STATE=function(){var nav=[].slice.call(document.querySelectorAll('nav,header,div')).find(function(e){return N(e.textContent).indexOf('مشروع الدفتر الالكتروني')===0&&!e.querySelector('main')&&e.querySelector('input[type=checkbox],button');});if(nav)nav.style.display='none';post({t:'state',signed:!!document.querySelector('a[href*="logout"]'),login:/login/i.test(location.pathname)||!!document.querySelector('input[type=password]')});};
`;

const prepJs = (gender: Gender, branch: Branch) => `(function(){try{${HELPERS}
var g=byLabel('الجنس','select'),b=byLabel('الفرع','select');
if(!g||!b){if(!/studentssch/i.test(location.pathname)){post({t:'prep',nav:true});location.href='/studentssch';return;}post({t:'prep',ok:false,msg:'لم أجد حقلي الجنس والفرع في صفحة الدفتر'});return;}
var ok=pick(g,${JSON.stringify(gender)})&&pick(b,${JSON.stringify(branch)});
var btn=[].slice.call(document.querySelectorAll('button')).find(function(x){return N(x.textContent).indexOf('معلومات الطلبه')>=0;});
if(ok&&btn){btn.click();post({t:'prep',ok:true});}else post({t:'prep',ok:false,msg:'لم أجد الجنس أو الفرع أو زر «معلومات الطلبة»'});
}catch(e){post({t:'prep',ok:false,msg:String(e&&e.message||e)});}})();true;`;

type FillData = { save: boolean; name: string; father: string; gf: string; ggf: string; m1: string; m2: string; year: string; room: string; vision: string; fail: string; reason: string; nat: string; rel: string };
/* (8.93) الموقع يعيد رسم النموذج بعد كل تغيير فقد يرجع بعض الحقول (مثل سنة التولد) إلى قيمتها الافتراضية،
   لذا تُعاد التعبئة على مراحل ويُعاد ضبط أي حقل تغيّر، وسنة التولد آخراً. */
const fillJs = (d: FillData) => `(function(d){try{${HELPERS}
var yr=byLabel('سنة التولد','select');
if(!yr){post({t:'fill',ok:false,msg:'اضغط «تجهيز الصفحة» أولاً'});return;}
if(yr.options.length<2){post({t:'fill',ok:false,msg:'اضغط «تجهيز الصفحة» أولاً حتى تمتلئ القوائم'});return;}
var spec=[];
[['أدخل الاسم الأول','اسم الطالب',d.name],['اسم الأب','اسم الأب',d.father],['اسم الجد','اسم الجد',d.gf],['اسم أب الجد','اسم أب الجد',d.ggf],['اسم الأم','اسم الأم',d.m1],['اسم أب الأم','اسم أب الأم',d.m2]].forEach(function(f){spec.push({l:f[1],v:f[2]||'',g:function(){return input(f[0],f[1]);}});});
[['الشعبة',d.room,1],['لديه رسوب',d.fail,1],['البصر',d.vision,1],['سبب لا يحق له',d.reason,1],['الجنسية',d.nat,0],['الديانة',d.rel,0],['سنة التولد',d.year,1]].forEach(function(f){if(f[1]||f[2])spec.push({l:f[0],t:f[1],s:1,need:f[2],g:function(){return byLabel(f[0],'select');}});});
var run=function(){var miss=[];spec.forEach(function(x){var el=x.g();if(!el){miss.push(x.l);return;}if(x.s){var m=opt(el,x.t);if(!m){if(x.need)miss.push(x.l+(x.t?' '+x.t:''));return;}if(el.value!==m.value)setV(el,m.value);}else if(el.value!==x.v)setV(el,x.v);});return miss;};
run();setTimeout(run,600);setTimeout(run,1400);
setTimeout(function(){var miss=run();var empty=[];spec.forEach(function(x){if(!x.s&&!x.v)empty.push(x.l+' (فارغ في EMIS)');});
var sv=[].slice.call(document.querySelectorAll('button')).find(function(x){return N(x.textContent).indexOf('حفظ البيانات')>=0;});
if(sv)sv.scrollIntoView({block:'center'});
if(!d.save){post({t:'fill',ok:true,miss:miss.concat(empty)});return;}
/* (8.94) الإضافة مباشرة: لا يُضغط الحفظ إلا إذا ثبتت كل الحقول المطلوبة */
if(miss.length||empty.length){post({t:'fill',ok:true,saved:false,miss:miss.concat(empty),msg:'لم يُضف: '+miss.concat(empty).join('، ')});return;}
if(!sv||sv.disabled){post({t:'fill',ok:false,saved:false,msg:'عُبّئ ولم يُضف: الحفظ غير مفتوح في الدفتر الآن (أو اضغط «تجهيز الصفحة» أولاً)'});return;}
var lastP=function(){var p=[].slice.call(document.querySelectorAll('p,div,span')).find(function(e){return !e.children.length&&N(e.textContent).indexOf('اخر طالب مضاف')>=0;});return p?N(p.textContent):'';};
var rows=function(){return document.querySelectorAll('table tbody tr').length;};
var swal=function(){var t=document.querySelector('.swal2-popup .swal2-title,.swal2-title,.toast-message,.alert-danger,.alert-success');return t&&t.offsetParent!==null?N(t.textContent):'';};
var b0=lastP(),r0=rows(),confirmed=false;
sv.click();
var n=0;var iv=setInterval(function(){n++;var sw=swal();var cb=document.querySelector('.swal2-confirm');
if(sw&&cb&&cb.offsetParent!==null&&!confirmed&&/متاكد|تاكيد|هل تريد/.test(sw)){confirmed=true;cb.click();return;}
var nm=N(d.name);var changed=(lastP()&&lastP()!==b0&&lastP().indexOf(nm)>=0)||rows()>r0;
if(changed||/تم|نجاح|بنجاح/.test(sw)){clearInterval(iv);if(cb&&cb.offsetParent!==null)cb.click();post({t:'fill',ok:true,saved:true,miss:[]});return;}
if(sw&&/خطا|فشل|موجود|مسبق|يرجى|مطلوب/.test(sw)){clearInterval(iv);if(cb&&cb.offsetParent!==null)cb.click();post({t:'fill',ok:false,saved:false,msg:'الموقع: '+sw});return;}
if(n>=16){clearInterval(iv);post({t:'fill',ok:true,saved:null,msg:sw?'الموقع: '+sw:'ضُغط الحفظ ولم أتأكد من الإضافة — راجعه في «الموقع الرسمي»'});}
},500);},2400);
}catch(e){post({t:'fill',ok:false,msg:String(e&&e.message||e)});}})(${JSON.stringify(d)});true;`;

/* حالة الدخول وإخفاء شريط الموقع العلوي: عند كل تحميل للصفحة */
const STATE_JS = `(function(){try{${HELPERS}STATE();}catch(e){}})();true;`;

/* إبقاء الدخول: طلب خفيف بنفس الجلسة + حركة وهمية لمؤقت الخمول في الصفحة (إن وُجد). لا يُعاد تحميل الصفحة فلا يضيع ما كُتب */
const KEEP_ALIVE_JS = `(function(){try{${HELPERS}
STATE();
if(/login/i.test(location.pathname))return;
fetch('/studentssch',{credentials:'include',cache:'no-store'}).then(function(r){var out=/\\/login/i.test(r.url||'')||r.status===401||r.status===419;post({t:'alive',out:out});}).catch(function(){post({t:'alive',net:true});});
['mousemove','keydown','touchstart'].forEach(function(t){try{document.dispatchEvent(new Event(t,{bubbles:true}))}catch(e){}});
}catch(e){}})();true;`;

type Msg = { __daftar?: number; t?: string; ok?: boolean; saved?: boolean | null; nav?: boolean; msg?: string; miss?: string[]; out?: boolean; net?: boolean; signed?: boolean; login?: boolean };
type Mode = 'prep' | 'site';

export function DaftarScreen(props: { state: DaftarState; onClose: () => void; onReload: () => void }) {
  const s = props.state;
  const web = useRef<WebView>(null);
  const girls = /بنات/.test(an(s.school));
  const [grade, setGrade] = useState<Grade>('3');
  const [gender, setGender] = useState<Gender>(girls ? 'أنثى' : 'ذكر');
  const [branch, setBranch] = useState<Branch>('متوسط');
  const [opts, setOpts] = useState<Record<number, Opts>>({});
  const [sel, setSel] = useState<Set<number>>(new Set());
  const [optFor, setOptFor] = useState<RosterRow | 'sel' | null>(null);
  const DEF: Opts = { vision: VISION[0], fail: FAILS[0], reason: REASONS[0] };
  const optOf = (id: number) => opts[id] || DEF;
  const isDef = (o: Opts) => o.vision === DEF.vision && o.fail === DEF.fail && o.reason === DEF.reason;
  const optText = (o: Opts) => [o.vision, o.fail, o.reason].filter((v, i) => v !== [DEF.vision, DEF.fail, DEF.reason][i]).join(' · ');
  const panelOpts: Opts = optFor === 'sel' ? (sel.size ? optOf([...sel][0]) : DEF) : optFor ? optOf(optFor.id) : DEF;
  const setOpt = (k: keyof Opts, v: string) => {
    const ids = optFor === 'sel' ? [...sel] : optFor ? [optFor.id] : [];
    setOpts(m => {
      const n = { ...m };
      ids.forEach(id => (n[id] = { ...(n[id] || DEF), [k]: v }));
      return n;
    });
  };
  const [filled, setFilled] = useState<Set<number>>(new Set());
  const [q, setQ] = useState('');
  const [mode, setMode] = useState<Mode>('site');
  const [signed, setSigned] = useState<boolean | null>(null);
  const [prepared, setPrepared] = useState('');
  const [prepMsg, setPrepMsg] = useState('');
  const [last, setLast] = useState<{ name: string; msg: string; ok: boolean } | null>(null);
  const [alive, setAlive] = useState<number>(0);
  const pendingPrep = useRef(false);
  const fillId = useRef<number | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const autoPrep = useRef(false);
  const st = styles;

  useEffect(() => setGender(/بنات/.test(an(s.school)) ? 'أنثى' : 'ذكر'), [s.school]);
  useEffect(() => {
    if (!s.visible) return;
    const iv = setInterval(() => web.current?.injectJavaScript(KEEP_ALIVE_JS), KEEP_ALIVE_MS);
    return () => clearInterval(iv);
  }, [s.visible]);
  useEffect(() => {
    if (!s.visible) {
      setMode('site');
      setSigned(null);
      autoPrep.current = false;
    }
  }, [s.visible]);

  const chooseGrade = (g: Grade) => {
    setGrade(g);
    setPrepared('');
    if (g === '3') setBranch('متوسط');
    else if (branch === 'متوسط') setBranch('علمي');
  };

  const list = useMemo(() => {
    const want = gender === 'أنثى' ? 'f' : 'm';
    const nq = an(q);
    return s.rows
      .filter(r => !r.failed && r.id != null)
      .filter(r => (grade === '3' ? isThirdMiddle(r.stage) : isSixthPrep(r.stage)))
      .filter(r => grade === '3' || !branchOf(r.stage) || branchOf(r.stage) === branch)
      .filter(r => !r.gender || r.gender === want)
      .filter(r => !nq || an(studentName(r, true)).includes(nq))
      .sort((a, b) => lc(a.room, b.room) || arCompare(studentName(a, true), studentName(b, true)));
  }, [s.rows, grade, branch, gender, q]);
  const allSel = list.length > 0 && list.every(r => sel.has(r.id));
  const doneCount = list.filter(r => filled.has(r.id)).length;

  const prep = () => {
    setPrepMsg('جارٍ تجهيز الصفحة…');
    web.current?.injectJavaScript(prepJs(gender, branch));
  };

  const onMessage = (e: WebViewMessageEvent) => {
    let m: Msg;
    try {
      m = JSON.parse(e.nativeEvent.data);
    } catch {
      return;
    }
    if (!m || !m.__daftar) return;
    if (m.t === 'state') {
      if (m.signed) {
        setSigned(true);
        if (!autoPrep.current) {
          // أول دخول: تنتقل الشاشة إلى «التجهيز» ويُخفى الموقع خلفها
          autoPrep.current = true;
          setMode('prep');
        }
      } else if (m.login) {
        setSigned(false);
        setMode('site');
        autoPrep.current = false;
        setPrepared('');
      }
      return;
    }
    if (m.t === 'alive') {
      if (m.out) {
        setSigned(false);
        setMode('site');
        autoPrep.current = false;
      } else if (!m.net) {
        setSigned(true);
        setAlive(Date.now());
      }
      return;
    }
    if (m.t === 'prep') {
      if (m.nav) {
        pendingPrep.current = true;
        return;
      }
      setPrepMsg(m.ok ? '' : m.msg || 'تعذّر التجهيز');
      setPrepared(m.ok ? `${gender} · ${branch}` : '');
    }
    if (m.t === 'fill') {
      const id = fillId.current;
      if (m.saved === true && id != null) setFilled(f => new Set(f).add(id));
      setLast(l => ({
        name: l?.name || '',
        ok: m.saved === true || (m.saved === undefined && !!m.ok),
        msg:
          m.saved === true
            ? 'أُضيف إلى الدفتر'
            : m.msg || (m.ok ? (m.miss?.length ? `تحقّق من: ${m.miss.join('، ')}` : 'راجع الحقول ثم اضغط «حفظ البيانات»') : 'تعذّرت التعبئة'),
      }));
      setBusy(null);
    }
  };

  /* (8.94) «إضافة»: تعبئة ثم حفظ مباشرة وأنت في شاشة التجهيز؛ ضغطة مطوّلة = تعبئة فقط وفتح الموقع للمراجعة */
  const fill = (r: RosterRow, save = true) => {
    if (busy != null) return;
    if (save && filled.has(r.id)) {
      Alert.alert('أُضيف من قبل', `${studentName(r, true)} أُضيف إلى الدفتر. إضافته مرة ثانية؟`, [
        { text: 'لا', style: 'cancel' },
        { text: 'إضافة', onPress: () => doFill(r, true) },
      ]);
      return;
    }
    doFill(r, save);
  };
  const doFill = (r: RosterRow, save: boolean) => {
    fillId.current = r.id;
    setBusy(save ? r.id : null);
    web.current?.injectJavaScript(
      fillJs({
        save,
        name: r.name || '',
        father: r.father || '',
        gf: r.gf || '',
        ggf: r.ggf || '',
        m1: r.m1 || '',
        m2: r.m2 || '',
        year: yearOf(r.dob),
        room: r.room || '',
        ...optOf(r.id),
        nat: r.natText || '',
        rel: r.relText || '',
      }),
    );
    setLast({ name: studentName(r, true), msg: save ? 'جارٍ التعبئة والإضافة…' : 'جارٍ التعبئة…', ok: true });
    if (!save) setMode('site');
  };

  const toggle = (id: number) =>
    setSel(x => {
      const n = new Set(x);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const seg = (on: boolean, label: string, onPress: () => void) => (
    <Pressable key={label} onPress={onPress} style={[st.seg, on && st.segOn]}>
      <T bold style={{ fontSize: 12, color: on ? '#fff' : colors.text }}>
        {label}
      </T>
    </Pressable>
  );
  const chip = (on: boolean, label: string, onPress: () => void) => (
    <Pressable key={label} onPress={onPress} style={[st.chip, on && st.chipOn]}>
      <T bold style={{ fontSize: 12, color: on ? '#fff' : colors.navy }}>
        {label}
      </T>
    </Pressable>
  );
  const tab = (m: Mode, icon: 'clipboard-list-outline' | 'web', label: string) => (
    <Pressable onPress={() => setMode(m)} style={[st.tab, mode === m && st.tabOn]}>
      <MaterialCommunityIcons name={icon} size={18} color={mode === m ? colors.navy : '#fff'} />
      <T bold style={{ fontSize: 13, color: mode === m ? colors.navy : '#fff' }}>
        {label}
      </T>
    </Pressable>
  );
  const stat = (n: number, label: string, tone: string) => (
    <View style={st.stat}>
      <T bold style={{ fontSize: 18, color: tone, textAlign: 'center' }}>
        {n}
      </T>
      <T style={{ fontSize: 11, color: colors.muted, textAlign: 'center' }}>{label}</T>
    </View>
  );
  const time = alive ? new Date(alive).toLocaleTimeString('ar-IQ', { hour: '2-digit', minute: '2-digit' }) : '';

  return (
    <Modal visible={s.visible} animationType="slide" onRequestClose={props.onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.header }} edges={['top', 'bottom']}>
        <View style={st.head}>
          <IconButton icon="close" onPress={props.onClose} accessibilityLabel="إغلاق" />
          <T bold style={{ color: '#fff', fontSize: 16, flex: 1 }} numberOfLines={1}>
            الدفتر الإلكتروني
          </T>
          <IconButton icon="refresh" onPress={() => web.current?.reload()} accessibilityLabel="تحديث صفحة الموقع" />
        </View>
        {signed ? (
          <View style={st.tabs}>
            {tab('prep', 'clipboard-list-outline', 'التجهيز')}
            {tab('site', 'web', 'الموقع الرسمي')}
          </View>
        ) : null}
        <View style={{ flex: 1, backgroundColor: colors.bg }}>
          {signed === false ? (
            <View style={st.hint}>
              <MaterialCommunityIcons name="login" size={18} color={colors.navy} />
              <T style={{ fontSize: 12, color: colors.navy, flex: 1 }}>سجّل الدخول برمز المدرسة والرقم السري، ثم تنتقل إلى شاشة التجهيز</T>
            </View>
          ) : null}
          <WebView
            ref={web}
            source={{ uri: DAFTAR_URL }}
            style={{ flex: 1 }}
            onMessage={onMessage}
            onLoadEnd={() => {
              web.current?.injectJavaScript(STATE_JS);
              if (pendingPrep.current) {
                pendingPrep.current = false;
                setTimeout(prep, 700);
              }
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
          />
          {mode === 'site' && last && signed ? (
            <View style={st.lastBar}>
              <MaterialCommunityIcons name={last.ok ? 'check-circle' : 'alert-circle'} size={20} color={last.ok ? colors.green : colors.red} />
              <View style={{ flex: 1 }}>
                <T bold style={{ fontSize: 13 }} numberOfLines={1}>
                  {last.name}
                </T>
                <T style={{ fontSize: 11, color: colors.muted }} numberOfLines={2}>
                  {last.msg}
                </T>
              </View>
              <Button compact kind="soft" icon="arrow-right" label="رجوع للتجهيز" onPress={() => setMode('prep')} />
            </View>
          ) : null}
          {mode === 'prep' && signed ? (
            <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.bg }]}>
              <View style={st.top}>
                <View style={{ flexDirection: ROW, alignItems: 'center', gap: 6 }}>
                  <View style={[st.dot, { backgroundColor: colors.green }]} />
                  <T style={{ fontSize: 11, color: colors.muted, flex: 1 }} numberOfLines={1}>
                    متصل بالدفتر · الجلسة تُحدَّث كل دقيقة{time ? ` · آخر تحديث ${time}` : ''}
                  </T>
                </View>
                <View style={st.segs}>
                  {seg(grade === '3', 'الثالث المتوسط', () => chooseGrade('3'))}
                  {seg(grade === '6', 'السادس الإعدادي', () => chooseGrade('6'))}
                </View>
                <View style={{ flexDirection: ROW, alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  {chip(gender === 'ذكر', 'ذكر', () => (setGender('ذكر'), setPrepared('')))}
                  {chip(gender === 'أنثى', 'أنثى', () => (setGender('أنثى'), setPrepared('')))}
                  <View style={{ width: 6 }} />
                  {(grade === '3' ? (['متوسط'] as Branch[]) : (['علمي', 'أدبي'] as Branch[])).map(b => chip(branch === b, b, () => (setBranch(b), setPrepared(''))))}
                </View>
                <Button
                  compact
                  kind={prepared ? 'soft' : 'primary'}
                  icon={prepared ? 'check-circle-outline' : 'play'}
                  label={prepared ? `الصفحة جاهزة: ${prepared} · إعادة التجهيز` : `تجهيز الصفحة: ${gender} · ${branch}`}
                  onPress={prep}
                />
                {prepMsg ? <T style={{ fontSize: 12, color: prepMsg.startsWith('جارٍ') ? colors.navy : colors.red }}>{prepMsg}</T> : null}
                <View style={{ flexDirection: ROW, gap: 8 }}>
                  {stat(list.length, 'طالب', colors.navy)}
                  {stat(sel.size, 'محدد', colors.purple)}
                  {stat(doneCount, 'أُضيف', colors.green)}
                </View>
              </View>
              {s.loading ? (
                <ActivityIndicator color={colors.navy} style={{ marginTop: 20 }} />
              ) : s.error ? (
                <View style={{ gap: 6, padding: 12 }}>
                  <T style={{ fontSize: 12, color: colors.red }}>{s.error}</T>
                  <Button compact kind="soft" icon="refresh" label="قراءة الطلاب من EMIS" onPress={props.onReload} />
                </View>
              ) : (
                <FlatList
                  data={list}
                  keyExtractor={r => String(r.id)}
                  keyboardShouldPersistTaps="handled"
                  stickyHeaderIndices={[0]}
                  contentContainerStyle={{ paddingBottom: 24 }}
                  ListHeaderComponent={
                    <View style={st.bar}>
                      <View style={st.searchBox}>
                        <MaterialCommunityIcons name="magnify" size={18} color={colors.muted} />
                        <TextInput value={q} onChangeText={setQ} placeholder="ابحث عن طالب…" placeholderTextColor={colors.muted} style={st.search} />
                      </View>
                      <Pressable onPress={() => setSel(allSel ? new Set() : new Set(list.map(r => r.id)))} style={st.barBtn}>
                        <MaterialCommunityIcons name={allSel ? 'checkbox-multiple-marked' : 'checkbox-multiple-blank-outline'} size={20} color={colors.navy} />
                        <T bold style={{ fontSize: 11, color: colors.navy }}>
                          {allSel ? 'إلغاء الكل' : 'تحديد الكل'}
                        </T>
                      </Pressable>
                      <Pressable disabled={!sel.size} onPress={() => setOptFor('sel')} style={[st.barBtn, !sel.size && { opacity: 0.4 }]}>
                        <MaterialCommunityIcons name="tune-variant" size={20} color={colors.navy} />
                        <T bold style={{ fontSize: 11, color: colors.navy }}>
                          خيارات ({sel.size})
                        </T>
                      </Pressable>
                    </View>
                  }
                  ListEmptyComponent={<T style={{ fontSize: 12, color: colors.muted, padding: 16 }}>لا يوجد طلاب لهذا الاختيار في نسخة EMIS المحفوظة.</T>}
                  renderItem={({ item: r, index }) => {
                    const on = sel.has(r.id);
                    const done = filled.has(r.id);
                    const o = optOf(r.id);
                    return (
                      <Pressable onPress={() => toggle(r.id)} style={[st.card, on && st.cardOn]}>
                        <View style={[st.num, done && { backgroundColor: colors.greenSoft }]}>
                          {done ? (
                            <MaterialCommunityIcons name="check" size={16} color={colors.green} />
                          ) : (
                            <T bold style={{ fontSize: 12, color: colors.navy, textAlign: 'center' }}>
                              {index + 1}
                            </T>
                          )}
                        </View>
                        <View style={{ flex: 1, gap: 2 }}>
                          <T bold style={{ fontSize: 14 }} numberOfLines={1}>
                            {studentName(r, true)}
                          </T>
                          <T style={{ fontSize: 11, color: colors.muted }} numberOfLines={1}>
                            {[r.room && `شعبة ${r.room}`, yearOf(r.dob) && `مواليد ${yearOf(r.dob)}`, r.m1 && `الأم: ${r.m1} ${r.m2 || ''}`].filter(Boolean).join(' · ')}
                          </T>
                          {!isDef(o) ? (
                            <View style={st.tag}>
                              <T bold style={{ fontSize: 10, color: colors.red }} numberOfLines={1}>
                                {optText(o)}
                              </T>
                            </View>
                          ) : null}
                        </View>
                        <Pressable hitSlop={6} onPress={() => setOptFor(r)} style={st.iconBtn} accessibilityLabel="خيارات الطالب">
                          <MaterialCommunityIcons name="tune-variant" size={18} color={isDef(o) ? colors.navy : colors.red} />
                        </Pressable>
                        <Pressable onPress={() => fill(r)} onLongPress={() => fill(r, false)} disabled={busy != null} style={[st.fillBtn, done && st.fillDone, busy != null && busy !== r.id && { opacity: 0.5 }]}>
                          {busy === r.id ? (
                            <ActivityIndicator size="small" color="#fff" />
                          ) : (
                            <T bold style={{ fontSize: 12, color: done ? colors.green : '#fff' }}>
                              {done ? 'أُضيف ✓' : 'إضافة'}
                            </T>
                          )}
                        </Pressable>
                        <MaterialCommunityIcons name={on ? 'checkbox-marked-circle' : 'checkbox-blank-circle-outline'} size={22} color={on ? colors.navy : colors.track} />
                      </Pressable>
                    );
                  }}
                />
              )}
              {last ? (
                <View style={st.lastBar}>
                  {busy != null ? <ActivityIndicator size="small" color={colors.navy} /> : <MaterialCommunityIcons name={last.ok ? 'check-circle' : 'alert-circle'} size={20} color={last.ok ? colors.green : colors.red} />}
                  <View style={{ flex: 1 }}>
                    <T bold style={{ fontSize: 13 }} numberOfLines={1}>
                      {last.name}
                    </T>
                    <T style={{ fontSize: 11, color: last.ok ? colors.muted : colors.red }} numberOfLines={3}>
                      {last.msg}
                    </T>
                  </View>
                  <Button compact kind="ghost" icon="web" label="مراجعة" onPress={() => setMode('site')} />
                </View>
              ) : null}
              <T style={{ fontSize: 10, color: colors.muted, textAlign: 'center', padding: 6 }}>«إضافة» تعبّئ الطالب وتحفظه في الدفتر مباشرة · ضغطة مطوّلة: تعبئة فقط للمراجعة</T>
            </View>
          ) : null}
        </View>
      </SafeAreaView>
      <Modal visible={!!optFor} transparent animationType="fade" onRequestClose={() => setOptFor(null)}>
        <Pressable style={st.dim} onPress={() => setOptFor(null)}>
          <Pressable style={st.sheet} onPress={() => {}}>
            <T bold style={{ fontSize: 14 }} numberOfLines={1}>
              {optFor === 'sel' ? `خيارات ${sel.size} طالب` : optFor ? studentName(optFor, true) : ''}
            </T>
            {(
              [
                ['البصر', 'vision', VISION],
                ['لديه رسوب', 'fail', FAILS],
                ['سبب لا يحق له', 'reason', REASONS],
              ] as [string, keyof Opts, string[]][]
            ).map(([title, k, items]) => (
              <View key={k} style={{ gap: 4, marginTop: 6 }}>
                <T bold style={{ fontSize: 12, color: colors.muted }}>{title}</T>
                <View style={{ flexDirection: ROW, flexWrap: 'wrap', gap: 6 }}>{items.map(o => chip(panelOpts[k] === o, o, () => setOpt(k, o)))}</View>
              </View>
            ))}
            <Button compact label="تم" onPress={() => setOptFor(null)} style={{ marginTop: 10 }} />
          </Pressable>
        </Pressable>
      </Modal>
    </Modal>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    head: { flexDirection: ROW, alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 8 },
    tabs: { flexDirection: ROW, gap: 8, paddingHorizontal: 12, paddingBottom: 10 },
    tab: { flex: 1, flexDirection: ROW, alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 8, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.12)' },
    tabOn: { backgroundColor: '#fff' },
    hint: { flexDirection: ROW, alignItems: 'center', gap: 8, padding: 10, backgroundColor: colors.indigoSoft },
    top: { backgroundColor: colors.card, padding: 12, gap: 8, borderBottomWidth: 1, borderColor: colors.border },
    dot: { width: 8, height: 8, borderRadius: 4 },
    segs: { flexDirection: ROW, backgroundColor: colors.bg, borderRadius: 12, padding: 3, gap: 3 },
    seg: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 10 },
    segOn: { backgroundColor: colors.navy },
    chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.bg },
    chipOn: { backgroundColor: colors.navy, borderColor: colors.navy },
    stat: { flex: 1, backgroundColor: colors.bg, borderRadius: 12, paddingVertical: 6 },
    bar: { flexDirection: ROW, alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: colors.bg, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
    searchBox: { flex: 1, flexDirection: ROW, alignItems: 'center', gap: 4, borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 8, backgroundColor: colors.card },
    search: { flex: 1, paddingVertical: 6, color: colors.text, textAlign: 'right', fontSize: 13 },
    barBtn: { alignItems: 'center', paddingHorizontal: 6 },
    card: { flexDirection: ROW, alignItems: 'center', gap: 8, marginHorizontal: 12, marginTop: 8, padding: 10, borderRadius: 14, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
    cardOn: { borderColor: colors.navy, backgroundColor: colors.indigoSoft },
    num: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.indigoSoft, alignItems: 'center', justifyContent: 'center' },
    tag: { alignSelf: 'flex-start', backgroundColor: colors.redSoft, borderRadius: 8, paddingHorizontal: 6, paddingVertical: 1 },
    iconBtn: { width: 34, height: 34, borderRadius: 10, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
    fillBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10, backgroundColor: colors.navy },
    fillDone: { backgroundColor: colors.greenSoft },
    lastBar: { flexDirection: ROW, alignItems: 'center', gap: 8, padding: 10, backgroundColor: colors.card, borderTopWidth: 1, borderColor: colors.border },
    dim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', padding: 24 },
    sheet: { backgroundColor: colors.card, borderRadius: 16, padding: 14, gap: 4 },
  }),
);
