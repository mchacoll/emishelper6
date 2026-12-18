/* (v8.91) «الدفتر الإلكتروني» (edustd.ur.gov.iq): الثالث المتوسط والسادس الإعدادي.
   - الموقع يُفتح داخل التطبيق، ويدخل المستخدم بنفسه برمز المدرسة والرقم السري من تطبيق المدرسة.
   - إبقاء الدخول: كل دقيقة طلب خفيف للموقع (لا يُعاد تحميل الصفحة) حتى لا يخرج بعد 10 دقائق بلا نشاط.
   - الجنس والفرع من المدرسة والصف في EMIS (قابلة للتغيير)، ثم «معلومات الطلبة» تلقائياً.
   - التعبئة من EMIS: الأسماء الستة وسنة التولد (السنة فقط) والشعبة، والجنسية والديانة إن طابقتا القائمة،
     و«خيارات» لكل طالب (أو للمحددين معاً بعد «تحديد الكل»): البصر ولديه رسوب وسبب لا يحق له،
     والافتراضي «سليم» و«لا يوجد رسوب» و«يحق له الاشتراك». اللغة والانتساب لا تُلمس.
   - «حفظ البيانات» يبقى للمستخدم: التطبيق لا يحفظ شيئاً في الدفتر. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Modal, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import WebView, { type WebViewMessageEvent } from 'react-native-webview';

import { isThirdMiddle } from './qeed';
import { arCompare, lc, type RosterRow, studentName } from './roster';
import { colors, ROW } from './theme';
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
var pick=function(sel,txt){if(!sel||!txt)return false;var w=N(txt);var o=[].slice.call(sel.options);var m=o.find(function(x){return N(x.text)===w;})||o.find(function(x){var t=N(x.text);return t&&(t.indexOf(w)===0||w.indexOf(t)===0);});if(!m)return false;setV(sel,m.value);return true;};
`;

const prepJs = (gender: Gender, branch: Branch) => `(function(){try{${HELPERS}
var g=byLabel('الجنس','select'),b=byLabel('الفرع','select');
if(!g||!b){post({t:'prep',ok:false,msg:'افتح صفحة «معلومات الطلاب» في الدفتر أولاً'});return;}
var ok=pick(g,${JSON.stringify(gender)})&&pick(b,${JSON.stringify(branch)});
var btn=[].slice.call(document.querySelectorAll('button')).find(function(x){return N(x.textContent).indexOf('معلومات الطلبه')>=0;});
if(ok&&btn){btn.click();post({t:'prep',ok:true});}else post({t:'prep',ok:false,msg:'لم أجد الجنس أو الفرع أو زر «معلومات الطلبة»'});
}catch(e){post({t:'prep',ok:false,msg:String(e&&e.message||e)});}})();true;`;

type FillData = { name: string; father: string; gf: string; ggf: string; m1: string; m2: string; year: string; room: string; vision: string; fail: string; reason: string; nat: string; rel: string };
const fillJs = (d: FillData) => `(function(d){try{${HELPERS}
var yr=byLabel('سنة التولد','select');
if(!yr){post({t:'fill',ok:false,msg:'افتح صفحة «معلومات الطلاب» في الدفتر أولاً'});return;}
if(yr.options.length<2){post({t:'fill',ok:false,msg:'اضغط «تجهيز الصفحة» أولاً حتى تمتلئ القوائم'});return;}
var miss=[];
[['أدخل الاسم الأول','اسم الطالب',d.name],['اسم الأب','اسم الأب',d.father],['اسم الجد','اسم الجد',d.gf],['اسم أب الجد','اسم أب الجد',d.ggf],['اسم الأم','اسم الأم',d.m1],['اسم أب الأم','اسم أب الأم',d.m2]].forEach(function(f){var el=input(f[0],f[1]);if(el)setV(el,f[2]||'');else miss.push(f[1]);if(!f[2])miss.push(f[1]+' (فارغ في EMIS)');});
if(!pick(yr,d.year))miss.push('سنة التولد'+(d.year?' '+d.year:''));
if(!pick(byLabel('الشعبة','select'),d.room))miss.push('الشعبة'+(d.room?' '+d.room:''));
if(!pick(byLabel('لديه رسوب','select'),d.fail))miss.push('لديه رسوب');
if(!pick(byLabel('البصر','select'),d.vision))miss.push('البصر');
if(!pick(byLabel('سبب لا يحق له','select'),d.reason))miss.push('سبب لا يحق له');
if(d.nat)pick(byLabel('الجنسية','select'),d.nat);
if(d.rel)pick(byLabel('الديانة','select'),d.rel);
var sv=[].slice.call(document.querySelectorAll('button')).find(function(x){return N(x.textContent).indexOf('حفظ البيانات')>=0;});
if(sv)sv.scrollIntoView({block:'center'});
post({t:'fill',ok:true,miss:miss});
}catch(e){post({t:'fill',ok:false,msg:String(e&&e.message||e)});}})(${JSON.stringify(d)});true;`;

/* إبقاء الدخول: طلب خفيف بنفس الجلسة + حركة وهمية لمؤقت الخمول في الصفحة (إن وُجد). لا يُعاد تحميل الصفحة فلا يضيع ما كُتب */
const KEEP_ALIVE_JS = `(function(){try{
var post=function(o){try{window.ReactNativeWebView.postMessage(JSON.stringify(Object.assign({__daftar:1},o)))}catch(e){}};
if(/login/i.test(location.pathname)){post({t:'alive',out:true});return;}
fetch('/studentssch',{credentials:'include',cache:'no-store'}).then(function(r){post({t:'alive',out:!!(r.redirected&&/login/i.test(r.url))||r.status===401||r.status===419});}).catch(function(){post({t:'alive',net:true});});
['mousemove','keydown','touchstart'].forEach(function(t){try{document.dispatchEvent(new Event(t,{bubbles:true}))}catch(e){}});
}catch(e){}})();true;`;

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
  const [panel, setPanel] = useState(true);
  const [msg, setMsg] = useState('');
  const [alive, setAlive] = useState<number>(0);
  const [out, setOut] = useState(false);

  useEffect(() => setGender(/بنات/.test(an(s.school)) ? 'أنثى' : 'ذكر'), [s.school]);
  useEffect(() => {
    if (!s.visible) return;
    const iv = setInterval(() => web.current?.injectJavaScript(KEEP_ALIVE_JS), KEEP_ALIVE_MS);
    return () => clearInterval(iv);
  }, [s.visible]);

  const chooseGrade = (g: Grade) => {
    setGrade(g);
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

  const onMessage = (e: WebViewMessageEvent) => {
    let m: { __daftar?: number; t?: string; ok?: boolean; msg?: string; miss?: string[]; out?: boolean; net?: boolean };
    try {
      m = JSON.parse(e.nativeEvent.data);
    } catch {
      return;
    }
    if (!m || !m.__daftar) return;
    if (m.t === 'alive') {
      if (m.out) setOut(true);
      else if (!m.net) {
        setOut(false);
        setAlive(Date.now());
      }
      return;
    }
    if (m.t === 'prep') setMsg(m.ok ? 'تم اختيار الجنس والفرع والضغط على «معلومات الطلبة»' : m.msg || 'تعذّر التجهيز');
    if (m.t === 'fill') setMsg(m.ok ? (m.miss?.length ? `عُبّئ — تحقّق من: ${m.miss.join('، ')}` : 'عُبّئ الطالب — راجع الحقول ثم اضغط «حفظ البيانات»') : m.msg || 'تعذّرت التعبئة');
  };

  const fill = (r: RosterRow) => {
    web.current?.injectJavaScript(
      fillJs({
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
    setFilled(f => new Set(f).add(r.id));
    setMsg('جارٍ التعبئة…');
  };

  const chip = (on: boolean, label: string, onPress: () => void) => (
    <Pressable key={label} onPress={onPress} style={[styles.chip, on && styles.chipOn]}>
      <T bold style={{ fontSize: 12, color: on ? '#fff' : colors.navy }}>
        {label}
      </T>
    </Pressable>
  );

  return (
    <Modal visible={s.visible} animationType="slide" onRequestClose={props.onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.header }} edges={['top', 'bottom']}>
        <View style={styles.head}>
          <IconButton icon="close" onPress={props.onClose} accessibilityLabel="إغلاق" />
          <T bold style={{ color: '#fff', fontSize: 16, flex: 1 }} numberOfLines={1}>
            الدفتر الإلكتروني
          </T>
          <IconButton icon="refresh" onPress={() => web.current?.reload()} accessibilityLabel="تحديث الصفحة" />
          <IconButton icon={panel ? 'chevron-down' : 'chevron-up'} onPress={() => setPanel(p => !p)} accessibilityLabel="إظهار الطلاب" />
        </View>
        <View style={{ flex: 1, backgroundColor: colors.bg }}>
          <WebView
            ref={web}
            source={{ uri: DAFTAR_URL }}
            style={{ flex: 1 }}
            onMessage={onMessage}
            onNavigationStateChange={n => {
              if (/\/login/i.test(n.url || '')) setOut(true);
              else if (/studentssch/i.test(n.url || '')) setOut(false);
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
          {out ? (
            <View style={styles.out}>
              <T bold style={{ color: '#fff', fontSize: 13, flex: 1 }}>
                خرجت الجلسة من الدفتر — سجّل الدخول من جديد برمز المدرسة والرقم السري
              </T>
              <Button compact kind="gold" label="تسجيل الدخول" onPress={() => web.current?.injectJavaScript("location.href='/login';true;")} />
            </View>
          ) : null}
          {panel ? (
            <View style={styles.panel}>
              <View style={{ flexDirection: ROW, gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                {chip(grade === '3', 'الثالث المتوسط', () => chooseGrade('3'))}
                {chip(grade === '6', 'السادس الإعدادي', () => chooseGrade('6'))}
                <View style={{ width: 8 }} />
                {chip(gender === 'ذكر', 'ذكر', () => setGender('ذكر'))}
                {chip(gender === 'أنثى', 'أنثى', () => setGender('أنثى'))}
                <View style={{ width: 8 }} />
                {(grade === '3' ? (['متوسط'] as Branch[]) : (['علمي', 'أدبي'] as Branch[])).map(b => chip(branch === b, b, () => setBranch(b)))}
              </View>
              <Button compact icon="play" label={`تجهيز الصفحة: ${gender} · ${branch}`} onPress={() => web.current?.injectJavaScript(prepJs(gender, branch))} />
              {msg ? <T style={{ fontSize: 12, color: colors.navy }}>{msg}</T> : null}
              <View style={{ flexDirection: ROW, gap: 6 }}>
                <Button
                  compact
                  kind="soft"
                  style={{ flex: 1 }}
                  label={list.length && list.every(r => sel.has(r.id)) ? 'إلغاء الكل' : 'تحديد الكل'}
                  onPress={() => setSel(list.length && list.every(r => sel.has(r.id)) ? new Set() : new Set(list.map(r => r.id)))}
                />
                <Button compact kind="soft" style={{ flex: 1 }} disabled={!sel.size} label={`خيارات المحددين (${sel.size})`} onPress={() => setOptFor('sel')} />
              </View>
              <TextInput value={q} onChangeText={setQ} placeholder="ابحث عن طالب…" placeholderTextColor={colors.muted} style={styles.search} />
              {s.loading ? (
                <ActivityIndicator color={colors.navy} />
              ) : s.error ? (
                <View style={{ gap: 6 }}>
                  <T style={{ fontSize: 12, color: colors.red }}>{s.error}</T>
                  <Button compact kind="soft" icon="refresh" label="قراءة الطلاب من EMIS" onPress={props.onReload} />
                </View>
              ) : (
                <FlatList
                  data={list}
                  keyExtractor={r => String(r.id)}
                  style={{ maxHeight: 230 }}
                  keyboardShouldPersistTaps="handled"
                  ListEmptyComponent={<T style={{ fontSize: 12, color: colors.muted }}>لا يوجد طلاب لهذا الاختيار في نسخة EMIS المحفوظة.</T>}
                  renderItem={({ item: r }) => (
                    <View style={styles.row}>
                      <Pressable
                        hitSlop={8}
                        onPress={() =>
                          setSel(x => {
                            const n = new Set(x);
                            if (n.has(r.id)) n.delete(r.id);
                            else n.add(r.id);
                            return n;
                          })
                        }
                      >
                        <T style={{ fontSize: 20, color: colors.navy }}>{sel.has(r.id) ? '☑' : '☐'}</T>
                      </Pressable>
                      <View style={{ flex: 1 }}>
                        <T bold style={{ fontSize: 13 }} numberOfLines={1}>
                          {filled.has(r.id) ? '✓ ' : ''}
                          {studentName(r, true)}
                        </T>
                        <T style={{ fontSize: 11, color: colors.muted }} numberOfLines={1}>
                          {[r.room && `شعبة ${r.room}`, yearOf(r.dob), r.m1 && `الأم: ${r.m1} ${r.m2 || ''}`].filter(Boolean).join(' · ')}
                        </T>
                      </View>
                      <Pressable onPress={() => setOptFor(r)} style={[styles.reason, !isDef(optOf(r.id)) && styles.reasonOn]}>
                        <T style={{ fontSize: 10, color: !isDef(optOf(r.id)) ? '#fff' : colors.navy }} numberOfLines={2}>
                          {isDef(optOf(r.id)) ? 'خيارات' : [optOf(r.id).vision, optOf(r.id).fail, optOf(r.id).reason].filter((v, i) => v !== [DEF.vision, DEF.fail, DEF.reason][i]).join(' · ')}
                        </T>
                      </Pressable>
                      <Button compact label="تعبئة" onPress={() => fill(r)} />
                    </View>
                  )}
                />
              )}
              <T style={{ fontSize: 10, color: colors.muted }}>
                {list.length} طالب · الجلسة تُحدَّث كل دقيقة ما دام الدفتر مفتوحاً{alive ? ` (آخر تحديث ${new Date(alive).toLocaleTimeString('ar-IQ', { hour: '2-digit', minute: '2-digit' })})` : ''} · الحفظ في الدفتر بيدك
              </T>
            </View>
          ) : null}
        </View>
      </SafeAreaView>
      <Modal visible={!!optFor} transparent animationType="fade" onRequestClose={() => setOptFor(null)}>
        <Pressable style={styles.dim} onPress={() => setOptFor(null)}>
          <Pressable style={styles.sheet} onPress={() => {}}>
            <T bold style={{ fontSize: 14 }} numberOfLines={1}>
              {optFor === 'sel' ? `خيارات ${sel.size} طالب` : optFor ? studentName(optFor, true) : ''}
            </T>
            {(
              [
                ['البصر', 'vision', VISION],
                ['لديه رسوب', 'fail', FAILS],
                ['سبب لا يحق له', 'reason', REASONS],
              ] as [string, keyof Opts, string[]][]
            ).map(([title, k, list]) => (
              <View key={k} style={{ gap: 4, marginTop: 6 }}>
                <T bold style={{ fontSize: 12, color: colors.muted }}>{title}</T>
                <View style={{ flexDirection: ROW, flexWrap: 'wrap', gap: 6 }}>{list.map(o => chip(panelOpts[k] === o, o, () => setOpt(k, o)))}</View>
              </View>
            ))}
            <Button compact label="تم" onPress={() => setOptFor(null)} style={{ marginTop: 10 }} />
          </Pressable>
        </Pressable>
      </Modal>
    </Modal>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: ROW, alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 8 },
  panel: { backgroundColor: colors.card, borderTopWidth: 1, borderColor: colors.border, padding: 10, gap: 6 },
  chip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.bg },
  chipOn: { backgroundColor: colors.navy, borderColor: colors.navy },
  search: { borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 6, color: colors.text, textAlign: 'right', fontSize: 13 },
  out: { flexDirection: ROW, alignItems: 'center', gap: 8, backgroundColor: colors.red, padding: 10 },
  reason: { width: 74, paddingHorizontal: 4, paddingVertical: 4, borderRadius: 8, borderWidth: 1, borderColor: colors.border, alignItems: 'center' },
  reasonOn: { backgroundColor: colors.red, borderColor: colors.red },
  dim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', padding: 24 },
  sheet: { backgroundColor: colors.card, borderRadius: 16, padding: 14, gap: 4 },
  row: { flexDirection: ROW, alignItems: 'center', gap: 8, paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
});
