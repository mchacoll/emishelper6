/* (v8.60) إدارة الطلاب والمعلمين والموظفين من EMIS بالتصميم «ب».
   الملف صفحة واحدة بأقسام استمارة EMIS، والتعديل في نفس الصفحة: كتابة وحذف واختيار من قوائم EMIS،
   وزر «حفظ» يحفظ في EMIS مباشرة (شخص واحد في كل مرة) */
import { memo, type MutableRefObject, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Image, Modal, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { checkValue, editPath, fieldOptions, fieldText, rawValue, sectionsFor, type FieldSpec, type Opts, ID_REQUIRED, ID_SUB_PATHS, ID_TYPE_PATH, idTypeOf } from './emisFields';
import { colors, ROW, TEXT_START, themed } from './theme';
import { Icon, T } from './ui';

export type PersonRow = {
  id: number;
  name: string;
  sub: string;
  group: string;
  tags: string[];
  /** للطلاب: الشعبة (والصف في group) */
  room?: string;
  /** للموظفين: من سجل EMIS الكامل */
  rec?: unknown;
  miss?: number;
  hasImage?: boolean;
  teacher?: boolean;
};
export type PeopleKind = 'staff' | 'students';
export type OneState = {
  id: number;
  loading: boolean;
  error?: string;
  data?: unknown;
  opts?: Opts;
  image?: string;
  hasImage?: boolean;
  saving?: boolean;
  saveError?: string;
  savedAt?: number;
  /** (v8.66) إضافة شخص جديد (id = 0): الصفوف والشعب للطالب [«stageId|roomId»، «الصف / الشعبة»] */
  isNew?: boolean;
  rooms?: [string, string][];
};
export type PeopleState = {
  visible: boolean;
  kind: PeopleKind;
  /** للموظفين: المعلمون فقط أو الإداريون فقط */
  only?: 'teachers' | 'admins';
  loading: boolean;
  details?: boolean;
  syncing?: boolean;
  error?: string;
  rows: PersonRow[];
  school?: string;
  one?: OneState;
};
export type SaveChange = { path: string; label: string; from: string; to: string; value: string | boolean };

const norm = (t: string) => t.replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/\s+/g, ' ').trim();
const initials = (n: string) =>
  n
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(w => w[0])
    .join(' ');
const AV: [string, string][] = [
  ['#EEF0FF', '#4F46E5'],
  ['#FFF0EB', '#FF7A59'],
  ['#E6FAF7', '#0F9488'],
  ['#FFF6E3', '#D97706'],
  ['#E6F6FD', '#0284C7'],
  ['#FDECF5', '#DB2777'],
];
const SEC_SHORT = ['الاسم والنسب', 'الهوية', 'الدراسة', 'السكن'];
/** (v8.66) الإضافة: الحقول التي لا يقبل EMIS الإضافة بدونها */
const ROOM_FIELD: FieldSpec = { label: 'الصف والشعبة', get: ['_room'], ed: { list: '_room' }, important: true };
const NEW_REQUIRED = new Set(['_room', 'address.countryStructureId', 'name', 'fatherName', 'grandFatherName', 'dateOfBirth', 'identification.idNumber', 'gender', 'employmentType', 'employeeCategory', 'jobDesignation', 'initiateDate', 'educationLevel']);
const SEC_SHORT_STAFF = ['الاسم والنسب', 'الهوية', 'الوظيفة', 'السكن والاتصال'];

function BackBtn({ onPress }: { onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.back, pressed && { opacity: 0.7 }]} accessibilityLabel="رجوع" hitSlop={6}>
      <Icon name="arrow-right" size={22} color={colors.text} />
    </Pressable>
  );
}

export function PeopleScreen(props: {
  state: PeopleState;
  onBack?: () => void;
  onRefresh: () => void;
  onOpen: (id: number) => void;
  onCloseOne: () => void;
  onSave: (changes: SaveChange[], image: string | null) => void;
  onPickImage: () => Promise<string | null>;
  onAdd?: () => void;
  backRef?: MutableRefObject<(() => boolean) | null>;
}) {
  const s = props.state;
  const staff = s.kind === 'staff';
  const [q, setQ] = useState('');
  // الطلاب: الصفوف ← الشعب ← الطلاب
  const [lvStage, setLvStage] = useState<string | null>(null);
  const [lvRoom, setLvRoom] = useState<string | null>(null);
  useEffect(() => {
    setLvStage(null);
    setLvRoom(null);
    setQ('');
  }, [s.kind, s.only]);
  useEffect(() => {
    if (!props.backRef) return;
    props.backRef.current = () => {
      if (lvRoom != null) return (setLvRoom(null), true);
      if (lvStage != null) return (setLvStage(null), true);
      return false;
    };
  });
  const base = staff ? s.rows.filter(r => (s.only === 'teachers' ? r.teacher : s.only === 'admins' ? !r.teacher : true)) : s.rows;
  const nq = norm(q);
  const shown = base.filter(r => !nq || norm(`${r.name} ${r.sub} ${r.tags.join(' ')}`).includes(nq));
  const drill = !staff && !nq;
  const stageList = useMemo(() => {
    const m = new Map<string, { n: number; rooms: Map<string, number> }>();
    s.rows.forEach(r => {
      const g = m.get(r.group) || { n: 0, rooms: new Map() };
      g.n++;
      const rm = r.room || 'بدون شعبة';
      g.rooms.set(rm, (g.rooms.get(rm) || 0) + 1);
      m.set(r.group, g);
    });
    return [...m.entries()];
  }, [s.rows]);
  const curStage = stageList.find(([g]) => g === lvStage);
  type Lv = { key: string; title: string; sub: string; n: number; onPress: () => void };
  const levelItems: Lv[] | null = !drill
    ? null
    : lvStage == null
      ? stageList.map(([g, v]) => ({ key: g, title: g, sub: [...v.rooms.keys()].join(' · '), n: v.n, onPress: () => setLvStage(g) }))
      : lvRoom == null && curStage
        ? [...curStage[1].rooms.entries()].map(([r, n]) => ({ key: r, title: r === 'بدون شعبة' ? r : `شعبة ${r}`, sub: lvStage, n, onPress: () => setLvRoom(r) }))
        : null;
  const listRows = drill && lvStage != null && lvRoom != null ? shown.filter(r => r.group === lvStage && (r.room || 'بدون شعبة') === lvRoom) : shown;

  if (s.one) {
    const row = s.rows.find(r => r.id === s.one?.id);
    return (
      <Profile
        key={s.one.id}
        kind={s.kind}
        one={s.one}
        name={s.one.isNew ? (staff ? (s.only === 'admins' ? 'موظف جديد' : 'معلم جديد') : 'طالب جديد') : row?.name || ''}
        sub={staff ? row?.sub || '' : [row?.group, row?.room ? `شعبة ${row.room}` : ''].filter(Boolean).join(' · ')}
        onClose={props.onCloseOne}
        onRetry={() => props.onOpen(s.one!.id)}
        onSave={props.onSave}
        onPickImage={props.onPickImage}
      />
    );
  }

  const title = staff ? (s.only === 'teachers' ? 'المعلمون' : s.only === 'admins' ? 'الموظفون' : 'الموظفون والمعلمون') : drill && lvStage != null ? lvStage : 'الطلاب';
  const subtitle = staff
    ? `${base.length} ${s.only === 'teachers' ? 'معلماً' : 'موظفاً'}${s.school ? ' · ' + s.school : ''}`
    : drill && lvStage != null
      ? lvRoom != null
        ? lvRoom === 'بدون شعبة'
          ? lvRoom
          : `شعبة ${lvRoom}`
        : `${curStage?.[1].n || 0} طالباً`
      : `${s.rows.length} طالباً · ${stageList.length} صفوف`;
  const onBack = drill && lvStage != null ? () => (lvRoom != null ? setLvRoom(null) : setLvStage(null)) : props.onBack;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={styles.top}>
        {onBack ? <BackBtn onPress={onBack} /> : null}
        <View style={{ flex: 1 }}>
          <T bold style={{ fontSize: 18, color: colors.text }} numberOfLines={1}>
            {title}
          </T>
          <T style={{ fontSize: 12, color: colors.muted }} numberOfLines={1}>
            {subtitle}
          </T>
        </View>
        {props.onAdd ? (
          <Pressable onPress={props.onAdd} style={({ pressed }) => [styles.addBtn, pressed && { opacity: 0.85 }]} accessibilityLabel="إضافة">
            <Icon name="plus" size={18} color="#fff" />
            <T bold style={{ color: '#fff', fontSize: 13.5 }}>
              إضافة
            </T>
          </Pressable>
        ) : null}
        <Pressable onPress={props.onRefresh} disabled={s.loading || s.syncing} style={styles.syncBtn} accessibilityLabel="مزامنة">
          {s.loading || s.syncing || s.details ? <ActivityIndicator size="small" color={colors.navy} /> : <Icon name="sync" size={20} color={colors.navy} />}
        </Pressable>
      </View>
      <View style={{ paddingHorizontal: 16, paddingBottom: 10 }}>
        <View style={styles.search}>
          <Icon name="magnify" size={20} color={colors.muted} />
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder={staff ? 'ابحث بالاسم أو الاختصاص…' : 'ابحث باسم الطالب في كل الصفوف…'}
            placeholderTextColor={colors.muted}
            style={styles.input}
          />
          {q ? (
            <Pressable onPress={() => setQ('')} hitSlop={10}>
              <Icon name="close-circle" size={18} color={colors.muted} />
            </Pressable>
          ) : null}
        </View>
      </View>
      {s.loading && !s.rows.length ? (
        <View style={{ padding: 30, alignItems: 'center', gap: 8 }}>
          <ActivityIndicator color={colors.navy} />
          <T style={{ color: colors.muted, fontSize: 12 }}>جارٍ القراءة من EMIS…</T>
        </View>
      ) : s.error ? (
        <View style={[styles.card, { margin: 16, padding: 14 }]}>
          <T style={{ color: colors.red }}>{s.error}</T>
        </View>
      ) : levelItems ? (
        <FlatList
          data={levelItems}
          keyExtractor={x => x.key}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 30, gap: 10 }}
          ListEmptyComponent={<T style={{ textAlign: 'center', color: colors.muted, padding: 20 }}>اضغط زر المزامنة للقراءة من EMIS</T>}
          renderItem={({ item, index }) => {
            const [soft, c] = AV[index % AV.length];
            return (
              <Pressable onPress={item.onPress} style={({ pressed }) => [styles.card, styles.rowCard, pressed && { opacity: 0.85 }]}>
                <View style={[styles.sq, { backgroundColor: soft }]}>
                  <Icon name={lvStage == null ? 'google-classroom' : 'account-group'} size={24} color={c} />
                </View>
                <View style={{ flex: 1 }}>
                  <T bold style={{ fontSize: 15, color: colors.text }}>
                    {item.title}
                  </T>
                  <T style={{ fontSize: 12, color: colors.muted }} numberOfLines={1}>
                    {item.sub}
                  </T>
                </View>
                <View style={styles.countPill}>
                  <T bold style={{ fontSize: 15, color: colors.text }}>
                    {item.n}
                  </T>
                  <T style={{ fontSize: 10, color: colors.muted }}>طالب</T>
                </View>
                <Icon name="chevron-left" size={20} color={colors.track} />
              </Pressable>
            );
          }}
        />
      ) : (
        <FlatList
          data={listRows}
          keyExtractor={r => String(r.id)}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 30, gap: 10 }}
          ListEmptyComponent={<T style={{ textAlign: 'center', color: colors.muted, padding: 20 }}>{s.rows.length ? 'لا توجد نتائج' : 'اضغط زر المزامنة للقراءة من EMIS'}</T>}
          renderItem={({ item, index }) => <PersonCard r={item} n={index + 1} onPress={() => props.onOpen(item.id)} />}
        />
      )}
    </View>
  );
}

function PersonCard({ r, n, onPress }: { r: PersonRow; n: number; onPress: () => void }) {
  const [soft, c] = AV[r.id % AV.length];
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.card, styles.rowCard, pressed && { opacity: 0.85 }]}>
      {/* (v8.64) التسلسل */}
      <T bold style={{ minWidth: 26, textAlign: 'center', fontSize: 13, color: colors.muted }}>
        {n}
      </T>
      <View style={[styles.sq, { backgroundColor: soft, borderRadius: 25 }]}>
        <T bold style={{ color: c, fontSize: 15 }}>
          {initials(r.name)}
        </T>
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <T bold style={{ fontSize: 14.5, color: colors.text }} numberOfLines={1}>
          {r.name}
        </T>
        {r.sub ? (
          <T style={{ fontSize: 12, color: colors.muted }} numberOfLines={1}>
            {r.sub}
          </T>
        ) : null}
        {r.tags.length ? (
          <View style={{ flexDirection: ROW, gap: 5, flexWrap: 'wrap', marginTop: 3 }}>
            {r.tags.map(t => (
              <View key={t} style={[styles.tag, { backgroundColor: soft }]}>
                <T style={{ fontSize: 10.5, color: c }}>{t}</T>
              </View>
            ))}
          </View>
        ) : null}
      </View>
      <Icon name="chevron-left" size={20} color={colors.track} />
    </Pressable>
  );
}

function Profile(props: {
  kind: PeopleKind;
  one: OneState;
  name: string;
  sub: string;
  onClose: () => void;
  onRetry: () => void;
  onSave: (changes: SaveChange[], image: string | null) => void;
  onPickImage: () => Promise<string | null>;
}) {
  const o = props.one;
  const isNew = !!o.isNew;
  // (v8.66) الإضافة: بدون الحقول التي يملؤها EMIS نفسه، ومع «الصف والشعبة» للطالب
  const sections = useMemo(() => {
    const base = sectionsFor(props.kind);
    if (!isNew) return base;
    const cut = base.map(x => ({ ...x, fields: x.fields.filter(f => f.ed !== 'ro') }));
    return props.kind === 'students' ? [{ title: 'الصف والشعبة', fields: [ROOM_FIELD] }, ...cut] : cut;
  }, [props.kind, isNew]);
  const short = isNew && props.kind === 'students' ? ['الصف', ...SEC_SHORT] : props.kind === 'staff' ? SEC_SHORT_STAFF : SEC_SHORT;
  const opts = useMemo(() => (isNew && o.rooms ? { ...(o.opts || {}), _room: o.rooms } : o.opts || {}), [isNew, o.opts, o.rooms]);
  const [editing, setEditing] = useState(isNew);
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [img, setImg] = useState<string | null>(null);
  const [pick, setPick] = useState<FieldSpec | null>(null);
  const [sec, setSec] = useState(0);
  const scroll = useRef<ScrollView>(null);
  const secY = useRef<number[]>([]);
  // بعد الحفظ الناجح: العرض بالقيم الجديدة من EMIS
  useEffect(() => {
    if (o.savedAt) {
      setEdits({});
      setImg(null);
      setEditing(false);
    }
  }, [o.savedAt]);

  const all = sections.flatMap(x => x.fields);
  /* (v8.75) حقول الهوية حسب نوعها (كما في EMIS)، والإضافة تعرض المطلوب فقط حتى يُطلب الباقي */
  const [showAll, setShowAll] = useState(false);
  const idFs = all.find(fs => fs.get[0] === ID_TYPE_PATH);
  const idt = idFs && o.data ? idTypeOf(rawValue(o.data, idFs, edits)) : 0;
  const idReq = ID_REQUIRED[idt] || [];
  const shown = useMemo(() => {
    const vis = (fs: FieldSpec) => {
      const p = fs.get[0];
      if (fs.idTypes && idt && !fs.idTypes.includes(idt)) return false;
      if (!isNew || showAll) return true;
      return p === '_room' || p === ID_TYPE_PATH || NEW_REQUIRED.has(p) || !!fs.important || idReq.includes(p);
    };
    const lab = (fs: FieldSpec) => (fs.labels && fs.labels[idt] ? { ...fs, label: fs.labels[idt] } : fs);
    return sections
      .map((x, i) => ({ ...x, short: short[i], fields: x.fields.filter(vis).map(lab) }))
      .filter(x => x.fields.length);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sections, idt, isNew, showAll]);
  const hidden = isNew && !showAll ? all.filter(fs => fs.ed !== 'ro' && !shown.some(x => x.fields.some(f => f.get[0] === fs.get[0]))).length : 0;
  const shownAll = shown.flatMap(x => x.fields);
  const changes: SaveChange[] = o.data
    ? all
        .filter(fs => fs.ed !== 'ro')
        .map(fs => {
          const path = editPath(o.data, fs);
          if (!(path in edits)) return null;
          const after = edits[path].trim();
          if (after === rawValue(o.data, fs)) return null;
          return { path, label: fs.label, from: fieldText(o.data, fs, opts) || '—', to: fieldText(o.data, fs, opts, edits) || '—', value: fs.ed === 'bool' ? after === 'true' : after } as SaveChange;
        })
        .filter((x): x is SaveChange => !!x)
    : [];
  const changed = new Set(changes.map(c => c.path));
  const idChanged = isNew || changed.has(ID_TYPE_PATH);
  const errOf = (fs: FieldSpec) => {
    const p = fs.get[0];
    const v = rawValue(o.data, fs, edits).trim();
    if (idChanged && idReq.includes(p) && !v) return 'مطلوب';
    if (p === 'identification.idNumber' && idt === 12 && v && (idChanged || changed.has(p)) && !/^\d{12}$/.test(v)) return 'رقم البطاقة الموحدة 12 رقماً';
    return changed.has(editPath(o.data, fs)) ? checkValue(fs, v) : isNew && NEW_REQUIRED.has(p) && !v ? 'مطلوب' : '';
  };
  const hasErr = shownAll.some(fs => fs.ed !== 'ro' && errOf(fs));
  const count = changes.length + (img ? 1 : 0);
  // (v8.65) دوال ثابتة حتى لا يُعاد رسم كل الحقول مع كل حرف أو تمرير
  const dataRef = useRef(o.data);
  dataRef.current = o.data;
  const onTextFs = useCallback((fs: FieldSpec, v: string) => setEdits(e => ({ ...e, [editPath(dataRef.current, fs)]: v })), []);
  const onPickFs = useCallback((fs: FieldSpec) => (fs.ed === 'date' ? setDatePick(fs) : setPick(fs)), []);
  // (v8.67) «التالي» في لوحة المفاتيح: ينتقل للحقل التالي مباشرة (كتابة ← تركيز، قائمة أو تاريخ ← تُفتح)
  const [datePick, setDatePick] = useState<FieldSpec | null>(null);
  const inputs = useRef(new Map<string, TextInput | null>());
  const order = useRef<{ fs: FieldSpec; list: boolean }[]>([]);
  const reg = useCallback((fs: FieldSpec, r: TextInput | null) => void inputs.current.set(fs.label, r), []);
  const onNext = useCallback((fs: FieldSpec) => {
    const i = order.current.findIndex(x => x.fs.label === fs.label);
    const nx = order.current[i + 1];
    if (!nx) return void inputs.current.get(fs.label)?.blur();
    if (nx.fs.ed === 'date' || nx.list) inputs.current.get(fs.label)?.blur();
    if (nx.fs.ed === 'date') return void setTimeout(() => setDatePick(nx.fs), 250);
    if (nx.list) return void setTimeout(() => setPick(nx.fs), 250);
    inputs.current.get(nx.fs.label)?.focus();
  }, []);
  const shownImage = img || o.image;
  order.current = editing
    ? shownAll.flatMap(fs => {
        if (fs.ed === 'ro' || fs.ed === 'bool') return [];
        const n = o.data ? fieldOptions(o.data, fs, opts, edits) : null;
        if (fs.ed === 'classification' && !n?.length) return [];
        if (fs.get[0] === 'address.countryStructureId' && !n) return [];
        return [{ fs, list: !!n }];
      })
    : [];
  const cancel = () => {
    setEdits({});
    setImg(null);
    setEditing(false);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={styles.top}>
        <BackBtn onPress={editing && !o.saving && !isNew ? cancel : props.onClose} />
        <T bold style={{ flex: 1, fontSize: 17, color: colors.text }} numberOfLines={1}>
          {isNew ? `إضافة ${props.name.replace(/ جديد$/, '')}` : editing ? 'تعديل الملف' : props.kind === 'staff' ? 'ملف الموظف' : 'ملف الطالب'}
        </T>
        {o.loading ? <ActivityIndicator color={colors.navy} /> : null}
        {o.data && !editing ? (
          <Pressable onPress={() => setEditing(true)} style={({ pressed }) => [styles.editBtn, pressed && { opacity: 0.85 }]}>
            <Icon name="pencil" size={16} color="#fff" />
            <T bold style={{ color: '#fff', fontSize: 14 }}>
              تعديل
            </T>
          </Pressable>
        ) : null}
      </View>
      {o.error && !o.data ? (
        <View style={[styles.card, { margin: 16, padding: 14, gap: 8 }]}>
          <T style={{ color: colors.red }}>{o.error}</T>
          <Pressable onPress={props.onRetry}>
            <T bold style={{ color: colors.navy }}>إعادة المحاولة</T>
          </Pressable>
        </View>
      ) : !o.data ? (
        <View style={{ padding: 30, alignItems: 'center' }}>
          <ActivityIndicator color={colors.navy} />
        </View>
      ) : (
        <>
          <ScrollView
            ref={scroll}
            contentContainerStyle={{ paddingBottom: editing ? 120 : 40 }}
            keyboardShouldPersistTaps="handled"
            stickyHeaderIndices={[1]}
            onScroll={e => {
              const y = e.nativeEvent.contentOffset.y + 70;
              let i = 0;
              secY.current.forEach((sy, k) => (y >= sy ? (i = k) : null));
              if (i !== sec) setSec(i);
            }}
            scrollEventThrottle={64}
          >
            <View style={{ alignItems: 'center', paddingTop: 4, paddingBottom: 14 }}>
              <Pressable
                disabled={!editing}
                onPress={async () => {
                  const d = await props.onPickImage();
                  if (d) setImg(d);
                }}
              >
                <View style={styles.photo}>{shownImage ? <Image source={{ uri: shownImage }} style={{ width: '100%', height: '100%' }} /> : <Icon name="account" size={50} color={colors.navy} />}</View>
                {editing ? (
                  <View style={styles.cam}>
                    <Icon name="camera" size={16} color="#fff" />
                  </View>
                ) : null}
              </Pressable>
              <T bold style={{ fontSize: 19, color: colors.text, marginTop: 10, textAlign: 'center', paddingHorizontal: 16 }}>
                {props.name || fieldText(o.data, all[0], opts)}
              </T>
              {props.sub ? <T style={{ fontSize: 13, color: colors.muted }}>{props.sub}</T> : null}
              {img ? <T style={{ fontSize: 12, color: colors.gold, marginTop: 4 }}>صورة جديدة — تُرفع عند الحفظ</T> : null}
            </View>
            <View style={{ backgroundColor: colors.bg }}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 7, paddingHorizontal: 16, paddingBottom: 10, flexDirection: ROW }}>
                {shown.map((x, i) => (
                  <Pressable
                    key={x.title}
                    onPress={() => {
                      setSec(i);
                      scroll.current?.scrollTo({ y: Math.max(0, (secY.current[i] || 0) - 60), animated: true });
                    }}
                    style={[styles.pill, sec === i && { backgroundColor: colors.text }]}
                  >
                    <T bold={sec === i} style={{ fontSize: 12.5, color: sec === i ? colors.card : colors.muted }}>
                      {x.short || x.title}
                    </T>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
            {o.saveError ? (
              <View style={[styles.card, { marginHorizontal: 16, marginBottom: 10, padding: 12, backgroundColor: colors.redSoft }]}>
                <T style={{ color: colors.red, fontSize: 13 }}>لم يُحفظ في EMIS: {o.saveError}</T>
              </View>
            ) : null}
            {shown.map((x, si) => (
              <View key={x.title} onLayout={e => (secY.current[si] = e.nativeEvent.layout.y)} style={{ paddingHorizontal: 16, marginBottom: 12 }}>
                <T bold style={{ fontSize: 13, color: colors.navy, marginBottom: 8, marginHorizontal: 4 }}>
                  {x.title}
                </T>
                <View style={[styles.card, { overflow: 'hidden' }]}>
                  {x.fields.map((fs, i) => (
                    <FieldRow
                      key={fs.label}
                      fs={fs}
                      first={i === 0}
                      editing={editing}
                      text={fieldText(o.data, fs, opts, edits)}
                      raw={rawValue(o.data, fs, edits)}
                      changed={changed.has(editPath(o.data, fs))}
                      error={errOf(fs)}
                      optN={fieldOptions(o.data, fs, opts, edits)?.length ?? null}
                      onPick={onPickFs}
                      onText={onTextFs}
                      onNext={onNext}
                      reg={reg}
                    />
                  ))}
                </View>
              </View>
            ))}
            {hidden ? (
              <Pressable onPress={() => setShowAll(true)} style={({ pressed }) => [styles.moreBtn, pressed && { opacity: 0.8 }]}>
                <Icon name="chevron-down" size={18} color={colors.navy} />
                <T bold style={{ color: colors.navy, fontSize: 14 }}>
                  حقول اختيارية ({hidden}) — اضغط لعرضها
                </T>
              </Pressable>
            ) : null}
          </ScrollView>
          {editing ? (
            <View style={styles.bar}>
              <View style={{ flex: 1 }}>
                <T bold style={{ color: '#fff', fontSize: 15 }}>
                  {o.saving ? (isNew ? 'جارٍ الإضافة في EMIS…' : 'جارٍ الحفظ في EMIS…') : isNew ? props.name : count ? `${count} ${count > 2 && count < 11 ? 'تغييرات' : 'تغيير'}` : 'لا توجد تغييرات'}
                </T>
                <T style={{ color: 'rgba(255,255,255,0.7)', fontSize: 11.5 }}>
                  {hasErr ? (isNew ? 'املأ الحقول المؤشرة بالأحمر' : 'صحّح الحقل المؤشر بالأحمر') : isNew ? 'يُضاف إلى EMIS عند الضغط' : count ? 'لم تُحفظ في EMIS بعد' : 'اكتب أو اختر لتعديل الحقول'}
                </T>
              </View>
              {isNew ? null : (
                <Pressable disabled={o.saving} onPress={cancel} hitSlop={8}>
                  <T style={{ color: 'rgba(255,255,255,0.85)', fontSize: 14 }}>تراجع</T>
                </Pressable>
              )}
              <Pressable
                disabled={!count || hasErr || o.saving}
                onPress={() => props.onSave(changes, img)}
                style={[styles.saveBtn, (!count || hasErr) && { opacity: 0.45 }]}
              >
                {o.saving ? <ActivityIndicator color="#fff" size="small" /> : <Icon name={isNew ? 'account-plus' : 'check'} size={18} color="#fff" />}
                <T bold style={{ color: '#fff', fontSize: 15 }}>
                  {isNew ? 'إضافة' : 'حفظ'}
                </T>
              </Pressable>
            </View>
          ) : null}
        </>
      )}
      <OptionSheet
        fs={pick}
        options={pick && o.data ? fieldOptions(o.data, pick, opts, edits) || [] : []}
        value={pick && o.data ? rawValue(o.data, pick, edits) : ''}
        onClose={() => setPick(null)}
        onPick={v => {
          const fs = pick;
          setPick(null);
          if (!fs) return;
          const p = editPath(o.data, fs);
          // تغيير نوع التوظيف يفرغ التصنيف، وتغيير نوع الهوية يفرغ حقولها (كما في EMIS)
          setEdits(e => {
            const same = v === rawValue(o.data, fs, e);
            const clearId = p === ID_TYPE_PATH && !same ? Object.fromEntries(ID_SUB_PATHS.map(q => [q, ''])) : {};
            return { ...e, [p]: v, ...(p === 'employmentType' && !same ? { classification: '' } : {}), ...clearId };
          });
          if (isNew && v) setTimeout(() => onNext(fs), p === ID_TYPE_PATH ? 300 : 0);
        }}
      />
      <DateSheet
        fs={datePick}
        value={datePick && o.data ? rawValue(o.data, datePick, edits) : ''}
        staff={props.kind === 'staff'}
        onClose={() => setDatePick(null)}
        onPick={v => {
          const fs = datePick;
          setDatePick(null);
          if (!fs) return;
          onTextFs(fs, v);
          if (isNew) onNext(fs);
        }}
      />
    </View>
  );
}

const FieldRow = memo(function FieldRow(props: {
  fs: FieldSpec;
  first: boolean;
  editing: boolean;
  text: string;
  raw: string;
  changed: boolean;
  error: string;
  optN: number | null; // عدد خيارات القائمة (null = حقل كتابة)
  onPick: (fs: FieldSpec) => void;
  onText: (fs: FieldSpec, v: string) => void;
  onNext: (fs: FieldSpec) => void;
  reg: (fs: FieldSpec, r: TextInput | null) => void;
}) {
  const { fs } = props;
  // المكان يُختار من شجرة EMIS فقط (لا يُكتب رقمه يدوياً)
  const ro = fs.ed === 'ro' || (fs.ed === 'classification' && !props.optN) || (fs.get[0] === 'address.countryStructureId' && props.optN == null);
  const ed = props.editing && !ro;
  const border = props.error ? colors.red : props.changed ? colors.gold : 'transparent';
  let body;
  if (!ed) {
    body = (
      <T bold={!!props.text} selectable style={{ fontSize: 15, color: props.text ? colors.text : colors.track, marginTop: 2, textAlign: TEXT_START }}>
        {props.text || '—'}
      </T>
    );
  } else if (props.optN != null) {
    body = (
      <Pressable onPress={() => props.onPick(fs)} style={[styles.box, { borderColor: border }, props.changed && { backgroundColor: colors.card }]}>
        <T bold style={{ flex: 1, fontSize: 15, color: props.text ? colors.text : colors.muted, textAlign: TEXT_START }} numberOfLines={1}>
          {props.text || 'اختر…'}
        </T>
        <Icon name="chevron-down" size={20} color={colors.muted} />
      </Pressable>
    );
  } else if (fs.ed === 'date') {
    // (v8.67) التاريخ بالتقويم
    body = (
      <Pressable onPress={() => props.onPick(fs)} style={[styles.box, { borderColor: border }, props.changed && { backgroundColor: colors.card }]}>
        <Icon name="calendar-month" size={19} color={colors.navy} />
        <T bold style={{ flex: 1, fontSize: 15, color: props.raw ? colors.text : colors.muted, textAlign: TEXT_START, marginHorizontal: 8 }}>
          {props.raw || 'اختر التاريخ…'}
        </T>
        <Icon name="chevron-down" size={20} color={colors.muted} />
      </Pressable>
    );
  } else {
    const kb = fs.ed === 'phone' || fs.ed === 'num' || fs.ed === 'year' ? 'number-pad' : 'default';
    body = (
      <View style={[styles.box, { borderColor: border }, props.changed && { backgroundColor: colors.card }]}>
        <TextInput
          value={props.raw}
          onChangeText={v => props.onText(fs, v)}
          ref={r => props.reg(fs, r)}
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => props.onNext(fs)}
          keyboardType={kb}
          maxLength={fs.ed === 'phone' ? 11 : undefined}
          placeholder={fs.ed === 'year' ? '2010' : fs.ed === 'phone' ? '07xxxxxxxxx' : ''}
          placeholderTextColor={colors.track}
          style={styles.input2}
        />
        {props.raw ? (
          <Pressable onPress={() => props.onText(fs, '')} hitSlop={10} accessibilityLabel="حذف">
            <Icon name="close-circle" size={20} color={colors.muted} />
          </Pressable>
        ) : null}
      </View>
    );
  }
  return (
    <View style={[styles.frow, !props.first && { borderTopWidth: 1, borderTopColor: colors.border }, props.changed && { backgroundColor: colors.goldSoft }]}>
      <T style={{ fontSize: 12, color: colors.muted, textAlign: TEXT_START }}>
        {fs.label}
        {props.changed ? <T style={{ color: colors.gold }}> • معدَّل</T> : null}
      </T>
      {body}
      {props.error ? <T style={{ fontSize: 11.5, color: colors.red, marginTop: 4 }}>{props.error}</T> : null}
    </View>
  );
});

/** (v8.67) تقويم سهل: السنة ثم الشهر ثم اليوم */
const MONTHS = ['كانون الثاني', 'شباط', 'آذار', 'نيسان', 'أيار', 'حزيران', 'تموز', 'آب', 'أيلول', 'تشرين الأول', 'تشرين الثاني', 'كانون الأول'];
function DateSheet(props: { fs: FieldSpec | null; value: string; staff: boolean; onClose: () => void; onPick: (v: string) => void }) {
  const now = new Date();
  const birth = /ولادة|تولد/.test(props.fs?.label || '');
  const def = birth ? (props.staff ? 1985 : now.getFullYear() - 13) : now.getFullYear();
  const [y, setY] = useState(def);
  const [m, setM] = useState(1);
  const [d, setD] = useState(1);
  useEffect(() => {
    const mm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(props.value || '');
    setY(mm ? +mm[1] : def);
    setM(mm ? +mm[2] : 1);
    setD(mm ? +mm[3] : 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.fs]);
  const years = useMemo(() => Array.from({ length: now.getFullYear() - 1939 }, (_, i) => now.getFullYear() - i), [now.getFullYear()]);
  const days = new Date(y, m, 0).getDate();
  const yl = useRef<FlatList<number>>(null);
  const p2 = (n: number) => String(n).padStart(2, '0');
  return (
    <Modal visible={!!props.fs} transparent animationType="slide" onRequestClose={props.onClose}>
      <Pressable style={styles.dim} onPress={props.onClose}>
        <Pressable style={[styles.sheet, { maxHeight: '88%' }]} onPress={() => {}}>
          <SafeAreaView edges={['bottom']} style={{ gap: 10 }}>
            <View style={styles.grab} />
            <View style={{ flexDirection: ROW, alignItems: 'center' }}>
              <T bold style={{ flex: 1, fontSize: 16, color: colors.text }}>
                {props.fs?.label}
              </T>
              <T bold style={{ fontSize: 17, color: colors.navy }}>
                {`${y}-${p2(m)}-${p2(Math.min(d, days))}`}
              </T>
            </View>
            <T style={{ fontSize: 12, color: colors.muted }}>السنة</T>
            <FlatList
              ref={yl}
              horizontal
              inverted
              data={years}
              keyExtractor={x => String(x)}
              showsHorizontalScrollIndicator={false}
              getItemLayout={(_, i) => ({ length: 70, offset: 70 * i, index: i })}
              initialScrollIndex={Math.max(0, years.indexOf(y) - 2)}
              renderItem={({ item }) => (
                <Pressable onPress={() => setY(item)} style={[styles.dChip, { width: 64, marginHorizontal: 3 }, item === y && styles.dOn]}>
                  <T bold={item === y} style={{ fontSize: 15, color: item === y ? '#fff' : colors.text }}>
                    {item}
                  </T>
                </Pressable>
              )}
            />
            <T style={{ fontSize: 12, color: colors.muted }}>الشهر</T>
            <View style={{ flexDirection: ROW, flexWrap: 'wrap', gap: 6 }}>
              {MONTHS.map((t, i) => (
                <Pressable key={t} onPress={() => setM(i + 1)} style={[styles.dChip, { width: '23.5%' }, m === i + 1 && styles.dOn]}>
                  <T bold={m === i + 1} style={{ fontSize: 12, color: m === i + 1 ? '#fff' : colors.text }} numberOfLines={1}>
                    {i + 1} · {t}
                  </T>
                </Pressable>
              ))}
            </View>
            <T style={{ fontSize: 12, color: colors.muted }}>اليوم</T>
            <View style={{ flexDirection: ROW, flexWrap: 'wrap', gap: 5 }}>
              {Array.from({ length: days }, (_, i) => i + 1).map(n => (
                <Pressable key={n} onPress={() => setD(n)} style={[styles.dChip, { width: '12.6%', paddingVertical: 8 }, Math.min(d, days) === n && styles.dOn]}>
                  <T bold={Math.min(d, days) === n} style={{ fontSize: 13.5, color: Math.min(d, days) === n ? '#fff' : colors.text }}>
                    {n}
                  </T>
                </Pressable>
              ))}
            </View>
            <Pressable onPress={() => props.onPick(`${y}-${p2(m)}-${p2(Math.min(d, days))}`)} style={styles.dOk}>
              <Icon name="check" size={18} color="#fff" />
              <T bold style={{ color: '#fff', fontSize: 15 }}>
                تم
              </T>
            </Pressable>
          </SafeAreaView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function OptionSheet(props: { fs: FieldSpec | null; options: [string, string][]; value: string; onClose: () => void; onPick: (v: string) => void }) {
  const [q, setQ] = useState('');
  useEffect(() => setQ(''), [props.fs]);
  const nq = norm(q);
  const list = props.options.filter(([, t]) => !nq || norm(t).includes(nq));
  return (
    <Modal visible={!!props.fs} transparent animationType="slide" onRequestClose={props.onClose}>
      <Pressable style={styles.dim} onPress={props.onClose}>
        <Pressable style={styles.sheet} onPress={() => {}}>
          <SafeAreaView edges={['bottom']} style={{ gap: 8, flexShrink: 1 }}>
            <View style={styles.grab} />
            <T bold style={{ fontSize: 16, color: colors.text }}>
              {props.fs?.label}
            </T>
            <T style={{ fontSize: 12, color: colors.muted, marginTop: -4 }}>الخيارات كما هي في EMIS</T>
            {props.options.length > 8 ? (
              <View style={styles.search}>
                <Icon name="magnify" size={18} color={colors.muted} />
                <TextInput value={q} onChangeText={setQ} placeholder="بحث…" placeholderTextColor={colors.muted} style={styles.input} />
              </View>
            ) : null}
            {/* (v8.67) قائمة سريعة (المكان فيه مئات الخيارات) */}
            <FlatList
              data={list}
              keyExtractor={([k]) => k}
              keyboardShouldPersistTaps="handled"
              style={{ flexShrink: 1 }}
              initialNumToRender={20}
              renderItem={({ item: [k, t] }) => (
                <Pressable onPress={() => props.onPick(k)} style={[styles.opt, k === props.value && { backgroundColor: colors.indigoSoft }]}>
                  <T bold={k === props.value} style={{ flex: 1, fontSize: 15, color: k === props.value ? colors.navy : colors.text }}>
                    {t}
                  </T>
                  {k === props.value ? <Icon name="check" size={20} color={colors.navy} /> : null}
                </Pressable>
              )}
              ListFooterComponent={
                props.fs?.ed !== 'bool' && props.value ? (
                  <Pressable onPress={() => props.onPick('')} style={styles.opt}>
                    <Icon name="close-circle" size={18} color={colors.red} />
                    <T style={{ flex: 1, fontSize: 14.5, color: colors.red, marginHorizontal: 8 }}>حذف القيمة</T>
                  </Pressable>
                ) : null
              }
            />
          </SafeAreaView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const shadowS = { shadowColor: '#1E1B3A', shadowOpacity: 0.05, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 2 };
const styles = themed(() =>
  StyleSheet.create({
    top: { flexDirection: ROW, alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 12 },
    back: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', ...shadowS, shadowOpacity: 0.08 },
    moreBtn: { flexDirection: ROW, alignItems: 'center', justifyContent: 'center', gap: 6, marginHorizontal: 16, marginBottom: 16, paddingVertical: 13, borderRadius: 14, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.navy },
  addBtn: { flexDirection: ROW, alignItems: 'center', gap: 4, backgroundColor: colors.navy, borderRadius: 14, paddingHorizontal: 12, height: 40 },
    syncBtn: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.indigoSoft, alignItems: 'center', justifyContent: 'center' },
    search: { flexDirection: ROW, alignItems: 'center', gap: 8, backgroundColor: colors.card, borderRadius: 16, paddingHorizontal: 14, ...shadowS },
    input: { flex: 1, paddingVertical: 11, fontSize: 14, color: colors.text, textAlign: 'right' },
    card: { backgroundColor: colors.card, borderRadius: 20, ...shadowS },
    rowCard: { flexDirection: ROW, alignItems: 'center', gap: 12, padding: 12 },
    sq: { width: 50, height: 50, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
    countPill: { alignItems: 'center', paddingHorizontal: 12, paddingVertical: 3, borderRadius: 12, backgroundColor: colors.bg },
    tag: { paddingHorizontal: 8, paddingVertical: 1, borderRadius: 7 },
    editBtn: { flexDirection: ROW, alignItems: 'center', gap: 6, backgroundColor: colors.navy, paddingHorizontal: 15, paddingVertical: 9, borderRadius: 13 },
    photo: { width: 100, height: 100, borderRadius: 50, borderWidth: 4, borderColor: colors.card, backgroundColor: colors.indigoSoft, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', ...shadowS, shadowColor: colors.shadow, shadowOpacity: 0.15 },
    cam: { position: 'absolute', bottom: 2, left: 2, width: 34, height: 34, borderRadius: 17, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: colors.card },
    pill: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: colors.card },
    frow: { paddingHorizontal: 14, paddingVertical: 11 },
    box: { flexDirection: ROW, alignItems: 'center', gap: 8, marginTop: 6, backgroundColor: colors.bg, borderRadius: 13, borderWidth: 1.5, paddingHorizontal: 13, minHeight: 46 },
    input2: { flex: 1, paddingVertical: 9, fontSize: 15, fontWeight: '700', color: colors.text, textAlign: 'right' },
    bar: { position: 'absolute', left: 16, right: 16, bottom: 18, flexDirection: ROW, alignItems: 'center', gap: 14, backgroundColor: '#1E1B3A', borderRadius: 20, paddingVertical: 12, paddingHorizontal: 14, shadowColor: '#1E1B3A', shadowOpacity: 0.3, shadowRadius: 18, shadowOffset: { width: 0, height: 10 }, elevation: 12 },
    saveBtn: { flexDirection: ROW, alignItems: 'center', gap: 6, backgroundColor: '#FF7A59', borderRadius: 13, paddingHorizontal: 18, paddingVertical: 10 },
    dim: { flex: 1, backgroundColor: 'rgba(15,13,36,0.5)', justifyContent: 'flex-end' },
    sheet: { backgroundColor: colors.card, borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 16, paddingTop: 10, maxHeight: '75%' },
    grab: { width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border, alignSelf: 'center', marginBottom: 6 },
    dChip: { alignItems: 'center', justifyContent: 'center', paddingVertical: 9, borderRadius: 12, backgroundColor: colors.bg },
    dOn: { backgroundColor: colors.navy },
    dOk: { flexDirection: ROW, alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: colors.navy, borderRadius: 14, paddingVertical: 12, marginTop: 4 },
    opt: { flexDirection: ROW, alignItems: 'center', paddingVertical: 13, paddingHorizontal: 12, borderRadius: 12 },
  }),
);
