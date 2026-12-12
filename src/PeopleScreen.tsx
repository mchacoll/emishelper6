/* (v8.58) «الموظفون» و«ملفات الطلاب» من EMIS: قائمة، وصفحة واحدة لكل شخص بأقسام استمارة EMIS، والتعديل:
   الاختيار من قوائم EMIS نفسها، والكتابة للحقول النصية، ثم مراجعة القديم ← الجديد قبل الحفظ (شخص واحد في كل مرة) */
import { type MutableRefObject, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Image, Modal, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { checkValue, editPath, fieldOptions, fieldText, rawValue, sectionsFor, type FieldSpec, type Opts } from './emisFields';
import { colors, radius, ROW, TEXT_START, themed } from './theme';
import { Icon, IconButton, SyncButton, T } from './ui';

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
};
export type PeopleState = {
  visible: boolean;
  kind: PeopleKind;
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
// لون ثابت لكل شخص (هادئ، بدون تدرّج)
const AV = ['#2F6F6A', '#7A5C3A', '#3F5E8C', '#6B4E7A', '#4E6E3A', '#8A4B4B'];
const isBad = (r: PersonRow) => !!r.rec && ((r.miss || 0) > 0 || r.hasImage === false);

export function PeopleScreen(props: {
  state: PeopleState;
  onBack?: () => void;
  onRefresh: () => void;
  onOpen: (id: number) => void;
  onCloseOne: () => void;
  onSave: (changes: SaveChange[], image: string | null) => void;
  onPickImage: () => Promise<string | null>;
  backRef?: MutableRefObject<(() => boolean) | null>;
}) {
  const s = props.state;
  const staff = s.kind === 'staff';
  const [q, setQ] = useState('');
  const [grp, setGrp] = useState('');
  // (v8.59) الطلاب: الصفوف ← الشعب ← الطلاب
  const [lvStage, setLvStage] = useState<string | null>(null);
  const [lvRoom, setLvRoom] = useState<string | null>(null);
  useEffect(() => {
    setGrp('');
    setLvStage(null);
    setLvRoom(null);
  }, [s.kind]);
  useEffect(() => {
    if (!props.backRef) return;
    props.backRef.current = () => {
      if (lvRoom != null) return (setLvRoom(null), true);
      if (lvStage != null) return (setLvStage(null), true);
      return false;
    };
  });
  const groups = useMemo(() => {
    if (staff) {
      const t = s.rows.filter(r => r.teacher).length;
      const list: [string, string][] = [
        ['', `الكل ${s.rows.length}`],
        ['معلمون', `معلمون ${t}`],
        ['إداريون', `إداريون ${s.rows.length - t}`],
      ];
      if (s.rows.some(r => r.rec)) list.push(['ناقص', `ناقص ${s.rows.filter(isBad).length}`]);
      return list;
    }
    const m = new Map<string, number>();
    s.rows.forEach(r => m.set(r.group, (m.get(r.group) || 0) + 1));
    return [['', `الكل ${s.rows.length}`] as [string, string], ...[...m.entries()].map(([g, n]) => [g, `${g} ${n}`] as [string, string])];
  }, [s.rows, staff]);
  const nq = norm(q);
  const shown = s.rows.filter(
    r =>
      (!grp || (grp === 'ناقص' ? isBad(r) : grp === 'معلمون' ? r.teacher : grp === 'إداريون' ? staff && !r.teacher : r.group === grp)) &&
      (!nq || norm(`${r.name} ${r.sub} ${r.tags.join(' ')}`).includes(nq)),
  );
  const withRec = s.rows.filter(r => r.rec);
  const drill = !staff && !nq;
  const stageList = useMemo(() => {
    const m = new Map<string, { n: number; rooms: Map<string, number> }>();
    s.rows.forEach(r => {
      const g = m.get(r.group) || { n: 0, rooms: new Map() };
      g.n++;
      g.rooms.set(r.room || 'بدون شعبة', (g.rooms.get(r.room || 'بدون شعبة') || 0) + 1);
      m.set(r.group, g);
    });
    return [...m.entries()];
  }, [s.rows]);
  const curStage = stageList.find(([g]) => g === lvStage);
  type Lv = { key: string; title: string; sub: string; n: number; onPress: () => void };
  const levelItems: Lv[] | null = !drill
    ? null
    : lvStage == null
      ? stageList.map(([g, v]) => ({ key: g, title: g, sub: `${v.rooms.size} ${v.rooms.size > 2 ? 'شعب' : 'شعبة'}`, n: v.n, onPress: () => setLvStage(g) }))
      : lvRoom == null && curStage
        ? [...curStage[1].rooms.entries()].map(([r, n]) => ({ key: r, title: r === 'بدون شعبة' ? r : `شعبة ${r}`, sub: lvStage, n, onPress: () => setLvRoom(r) }))
        : null;
  const drillRows = drill && lvStage != null && lvRoom != null ? shown.filter(r => r.group === lvStage && (r.room || 'بدون شعبة') === lvRoom) : shown;
  if (s.one) {
    const row = s.rows.find(r => r.id === s.one?.id);
    return <Profile key={s.one.id} kind={s.kind} one={s.one} name={row?.name || ''} onClose={props.onCloseOne} onRetry={() => props.onOpen(s.one!.id)} onSave={props.onSave} onPickImage={props.onPickImage} />;
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={styles.top}>
        {drill && lvStage != null ? (
          <IconButton icon="arrow-right" onPress={() => (lvRoom != null ? setLvRoom(null) : setLvStage(null))} accessibilityLabel="رجوع" color={colors.text} bg={colors.card} />
        ) : props.onBack ? (
          <IconButton icon="arrow-right" onPress={props.onBack} accessibilityLabel="رجوع" color={colors.text} bg={colors.card} />
        ) : null}
        <View style={{ flex: 1 }}>
          <T bold style={{ fontSize: 18, color: colors.text }} numberOfLines={1}>
            {staff ? 'إدارة الموظفين' : drill && lvStage != null ? `${lvStage}${lvRoom != null ? ' · ' + (lvRoom === 'بدون شعبة' ? lvRoom : 'شعبة ' + lvRoom) : ''}` : 'إدارة الطلاب'}
          </T>
          <T style={{ fontSize: 12, color: colors.muted }} numberOfLines={1}>
            {s.school || 'من EMIS'}
            {s.details ? ' · قراءة التفاصيل…' : ''}
          </T>
        </View>
        <SyncButton onPress={props.onRefresh} syncing={s.syncing || s.loading || s.details} />
      </View>
      <View style={{ paddingHorizontal: 14, gap: 10, paddingBottom: 8 }}>
        <View style={styles.search}>
          <Icon name="magnify" size={20} color={colors.muted} />
          <TextInput value={q} onChangeText={setQ} placeholder={staff ? 'ابحث بالاسم أو الاختصاص…' : 'ابحث بالاسم…'} placeholderTextColor={colors.muted} style={styles.input} />
          {q ? (
            <Pressable onPress={() => setQ('')} hitSlop={10}>
              <Icon name="close-circle" size={18} color={colors.muted} />
            </Pressable>
          ) : null}
        </View>
        {s.rows.length ? (
          <View style={{ flexDirection: ROW, gap: 8 }}>
            <Stat n={s.rows.length} label={staff ? 'موظف' : 'طالب'} />
            {!staff ? (
              <>
                <Stat n={stageList.length} label="صف" />
                <Stat n={stageList.reduce((a, [, v]) => a + v.rooms.size, 0)} label="شعبة" />
              </>
            ) : null}
            {staff && withRec.length ? (
              <>
                <Stat n={withRec.filter(r => r.hasImage).length} label="بصورة" />
                <Stat n={withRec.filter(r => (r.miss || 0) > 0).length} label="معلومات ناقصة" warn />
              </>
            ) : null}
          </View>
        ) : null}
        {staff ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, flexDirection: ROW }}>
          {groups.map(([g, label]) => (
            <Chip key={g || 'all'} on={grp === g} label={label} warn={g === 'ناقص'} onPress={() => setGrp(g)} />
          ))}
        </ScrollView>
        ) : null}
      </View>
      {s.loading && !s.rows.length ? (
        <View style={{ padding: 30, alignItems: 'center', gap: 8 }}>
          <ActivityIndicator color={colors.navy} />
          <T style={{ color: colors.muted, fontSize: 12 }}>جارٍ القراءة من EMIS…</T>
        </View>
      ) : s.error ? (
        <View style={[styles.note, { margin: 14 }]}>
          <T style={{ color: colors.red }}>{s.error}</T>
        </View>
      ) : levelItems ? (
        <FlatList
          data={levelItems}
          keyExtractor={x => x.key}
          contentContainerStyle={{ paddingHorizontal: 14, paddingBottom: 30, gap: 8 }}
          ListEmptyComponent={<T style={{ textAlign: 'center', color: colors.muted, padding: 20 }}>اضغط زر المزامنة للقراءة من EMIS</T>}
          renderItem={({ item }) => (
            <Pressable onPress={item.onPress} style={({ pressed }) => [styles.card, pressed && { backgroundColor: colors.bg }]}>
              <View style={[styles.av, { backgroundColor: colors.blueSoft }]}>
                <Icon name={lvStage == null ? 'google-classroom' : 'account-group-outline'} size={24} color={colors.blue} />
              </View>
              <View style={{ flex: 1 }}>
                <T bold style={{ fontSize: 15, color: colors.text }}>
                  {item.title}
                </T>
                <T style={{ fontSize: 12, color: colors.muted }}>{item.sub}</T>
              </View>
              <View style={styles.countPill}>
                <T bold style={{ fontSize: 13, color: colors.text }}>
                  {item.n}
                </T>
                <T style={{ fontSize: 10, color: colors.muted }}>طالب</T>
              </View>
              <Icon name="chevron-left" size={20} color={colors.track} />
            </Pressable>
          )}
        />
      ) : (
        <FlatList
          data={drillRows}
          keyExtractor={r => String(r.id)}
          contentContainerStyle={{ paddingHorizontal: 14, paddingBottom: 30, gap: 8 }}
          ListEmptyComponent={<T style={{ textAlign: 'center', color: colors.muted, padding: 20 }}>{s.rows.length ? 'لا توجد نتائج' : 'اضغط زر المزامنة للقراءة من EMIS'}</T>}
          renderItem={({ item }) => <PersonCard r={item} onPress={() => props.onOpen(item.id)} />}
        />
      )}
    </View>
  );
}

function PersonCard({ r, onPress }: { r: PersonRow; onPress: () => void }) {
  const bad = isBad(r);
  const warn = [r.hasImage === false ? 'بدون صورة' : '', r.miss ? `${r.miss} ناقص` : ''].filter(Boolean).join(' · ');
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.card, pressed && { backgroundColor: colors.bg }]}>
      <View style={[styles.av, { backgroundColor: AV[r.id % AV.length] }]}>
        <T bold style={{ color: '#fff', fontSize: 15 }}>
          {initials(r.name)}
        </T>
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        <T bold style={{ fontSize: 14.5, color: colors.text }} numberOfLines={1}>
          {r.name}
        </T>
        {r.sub ? (
          <T style={{ fontSize: 12, color: colors.muted }} numberOfLines={1}>
            {r.sub}
          </T>
        ) : null}
        {r.tags.length || bad ? (
          <View style={{ flexDirection: ROW, gap: 5, flexWrap: 'wrap', marginTop: 2 }}>
            {r.tags.map(t => (
              <View key={t} style={styles.tag}>
                <T style={{ fontSize: 10.5, color: colors.muted }}>{t}</T>
              </View>
            ))}
            {bad ? (
              <View style={[styles.tag, { backgroundColor: colors.redSoft, borderColor: colors.redSoft }]}>
                <T style={{ fontSize: 10.5, color: colors.red }}>{warn}</T>
              </View>
            ) : null}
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
  onClose: () => void;
  onRetry: () => void;
  onSave: (changes: SaveChange[], image: string | null) => void;
  onPickImage: () => Promise<string | null>;
}) {
  const sections = sectionsFor(props.kind);
  const o = props.one;
  const opts = o.opts || {};
  const [editing, setEditing] = useState(false);
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [img, setImg] = useState<string | null>(null);
  const [pick, setPick] = useState<FieldSpec | null>(null);
  const [review, setReview] = useState(false);
  // بعد الحفظ الناجح: نرجع للعرض بالقيم الجديدة من EMIS
  useEffect(() => {
    if (o.savedAt) {
      setEdits({});
      setImg(null);
      setEditing(false);
      setReview(false);
    }
  }, [o.savedAt]);

  const all = sections.flatMap(s => s.fields);
  const changes: SaveChange[] = o.data
    ? all
        .filter(fs => fs.ed !== 'ro')
        .map(fs => {
          const path = editPath(o.data, fs);
          if (!(path in edits)) return null;
          const after = edits[path].trim();
          if (after === rawValue(o.data, fs)) return null;
          return {
            path,
            label: fs.label,
            from: fieldText(o.data, fs, opts) || '—',
            to: fieldText(o.data, fs, opts, edits) || '—',
            value: fs.ed === 'bool' ? after === 'true' : after,
          } as SaveChange;
        })
        .filter((x): x is SaveChange => !!x)
    : [];
  const changedPaths = new Set(changes.map(c => c.path));
  const errors = all
    .filter(fs => fs.ed !== 'ro' && changedPaths.has(editPath(o.data, fs)))
    .map(fs => [fs.label, checkValue(fs, rawValue(o.data, fs, edits))] as const)
    .filter(([, e]) => e);
  const count = changes.length + (img ? 1 : 0);
  const setVal = (fs: FieldSpec, v: string) => setEdits(e => ({ ...e, [editPath(o.data, fs)]: v }));
  const missing = o.data ? all.filter(fs => fs.important && !rawValue(o.data, fs)).length : 0;
  const shownImage = img || o.image;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={styles.top}>
        <IconButton icon="arrow-right" onPress={props.onClose} accessibilityLabel="رجوع" color={colors.text} bg={colors.card} />
        <T bold style={{ flex: 1, fontSize: 16, color: colors.text }} numberOfLines={1}>
          {props.kind === 'staff' ? 'ملف الموظف' : 'ملف الطالب'}
        </T>
        {o.loading ? <ActivityIndicator color={colors.navy} /> : null}
        {o.data && !editing ? (
          <Pressable onPress={() => setEditing(true)} style={styles.editBtn}>
            <Icon name="pencil-outline" size={16} color="#fff" />
            <T bold style={{ color: '#fff', fontSize: 13 }}>
              تعديل
            </T>
          </Pressable>
        ) : null}
      </View>
      {o.error && !o.data ? (
        <View style={[styles.note, { margin: 14, gap: 8 }]}>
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
          <ScrollView contentContainerStyle={{ paddingHorizontal: 14, paddingBottom: editing ? 110 : 40, gap: 10 }} keyboardShouldPersistTaps="handled">
            <View style={styles.idCard}>
              <Pressable
                disabled={!editing}
                onPress={async () => {
                  const d = await props.onPickImage();
                  if (d) setImg(d);
                }}
                style={styles.photo}
              >
                {shownImage ? <Image source={{ uri: shownImage }} style={{ width: '100%', height: '100%' }} /> : <Icon name="account" size={44} color={colors.track} />}
                {editing ? (
                  <View style={styles.photoEdit}>
                    <Icon name="camera-outline" size={14} color="#fff" />
                    <T style={{ color: '#fff', fontSize: 10 }}>{shownImage ? 'تغيير' : 'إضافة'}</T>
                  </View>
                ) : null}
              </Pressable>
              <View style={{ flex: 1, gap: 4 }}>
                <T bold style={{ fontSize: 16, color: colors.text }}>
                  {props.name || fieldText(o.data, all[0], opts)}
                </T>
                <T style={{ fontSize: 12, color: missing ? colors.red : colors.green }}>{missing ? `${missing} حقول مهمة فارغة` : 'الحقول المهمة مكتملة'}</T>
                {!o.image && !img ? <T style={{ fontSize: 12, color: colors.muted }}>{o.hasImage ? 'تعذّر عرض الصورة' : 'لا توجد صورة في EMIS'}</T> : null}
                {img ? <T style={{ fontSize: 12, color: colors.orange }}>صورة جديدة — تُرفع عند الحفظ</T> : null}
              </View>
            </View>
            {o.saveError && !review ? (
              <View style={[styles.note, { backgroundColor: colors.redSoft, borderColor: colors.redSoft }]}>
                <T style={{ color: colors.red, fontSize: 13 }}>لم يُحفظ: {o.saveError}</T>
              </View>
            ) : null}
            {sections.map(sec => (
              <View key={sec.title} style={{ gap: 6 }}>
                <T bold style={styles.secTitle}>
                  {sec.title}
                </T>
                <View style={styles.sec}>
                  {sec.fields.map((fs, i) => (
                    <FieldRow
                      key={fs.label}
                      fs={fs}
                      last={i === sec.fields.length - 1}
                      editing={editing}
                      text={fieldText(o.data, fs, opts, edits)}
                      raw={rawValue(o.data, fs, edits)}
                      changed={changedPaths.has(editPath(o.data, fs))}
                      options={fieldOptions(o.data, fs, opts, edits)}
                      onPick={() => setPick(fs)}
                      onText={v => setVal(fs, v)}
                    />
                  ))}
                </View>
              </View>
            ))}
          </ScrollView>
          {editing ? (
            <View style={styles.bar}>
              <Pressable
                onPress={() => {
                  setEdits({});
                  setImg(null);
                  setEditing(false);
                }}
                style={[styles.barBtn, { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border }]}
              >
                <T bold style={{ color: colors.text }}>إلغاء</T>
              </Pressable>
              <Pressable disabled={!count} onPress={() => setReview(true)} style={[styles.barBtn, { flex: 2, backgroundColor: count ? colors.navy : colors.track }]}>
                <T bold style={{ color: '#fff' }}>{count ? `مراجعة وحفظ (${count})` : 'لا توجد تغييرات'}</T>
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
          // تغيير نوع التوظيف يفرغ التصنيف (كما في EMIS)
          setEdits(e => ({ ...e, [p]: v, ...(p === 'employmentType' && v !== rawValue(o.data, fs, e) ? { classification: '' } : {}) }));
        }}
      />
      <Modal visible={review} transparent animationType="fade" onRequestClose={() => !o.saving && setReview(false)}>
        <View style={styles.dim}>
          <View style={styles.sheet}>
            <T bold style={{ fontSize: 16, color: colors.text }}>
              مراجعة قبل الحفظ في EMIS
            </T>
            <T style={{ fontSize: 12, color: colors.muted }}>{props.name}</T>
            <ScrollView style={{ maxHeight: 360 }} contentContainerStyle={{ gap: 6, paddingVertical: 6 }}>
              {img ? <ReviewRow label="الصورة" from={o.hasImage ? 'الحالية' : 'لا توجد'} to="صورة جديدة" /> : null}
              {changes.map(c => (
                <ReviewRow key={c.path} label={c.label} from={c.from} to={c.to} />
              ))}
            </ScrollView>
            {errors.length ? (
              <View style={[styles.note, { backgroundColor: colors.redSoft, borderColor: colors.redSoft }]}>
                {errors.map(([l, e]) => (
                  <T key={l} style={{ color: colors.red, fontSize: 12.5 }}>
                    {l}: {e}
                  </T>
                ))}
              </View>
            ) : null}
            {o.saveError ? <T style={{ color: colors.red, fontSize: 12.5 }}>لم يُحفظ: {o.saveError}</T> : null}
            <View style={{ flexDirection: ROW, gap: 8 }}>
              <Pressable disabled={o.saving} onPress={() => setReview(false)} style={[styles.barBtn, { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border }]}>
                <T bold style={{ color: colors.text }}>رجوع</T>
              </Pressable>
              <Pressable
                disabled={o.saving || !!errors.length}
                onPress={() => props.onSave(changes, img)}
                style={[styles.barBtn, { flex: 2, backgroundColor: errors.length ? colors.track : colors.green, flexDirection: ROW, gap: 8 }]}
              >
                {o.saving ? <ActivityIndicator color="#fff" size="small" /> : <Icon name="content-save-outline" size={18} color="#fff" />}
                <T bold style={{ color: '#fff' }}>{o.saving ? 'جارٍ الحفظ…' : 'حفظ في EMIS'}</T>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function FieldRow(props: { fs: FieldSpec; last: boolean; editing: boolean; text: string; raw: string; changed: boolean; options: [string, string][] | null; onPick: () => void; onText: (v: string) => void }) {
  const { fs } = props;
  const ro = fs.ed === 'ro' || (fs.ed === 'classification' && !props.options?.length);
  const empty = !props.text;
  const valueColor = empty ? (fs.important ? colors.red : colors.track) : colors.text;
  let body;
  if (!props.editing || ro) {
    body = (
      <T bold={!empty} selectable style={{ fontSize: 13.5, color: valueColor, flex: 1.25, textAlign: TEXT_START }}>
        {props.text || (fs.important ? 'غير مدخل' : '—')}
      </T>
    );
  } else if (props.options) {
    body = (
      <Pressable onPress={props.onPick} style={[styles.select, props.changed && styles.changed]}>
        <T style={{ flex: 1, fontSize: 13.5, color: empty ? colors.muted : colors.text, textAlign: TEXT_START }} numberOfLines={1}>
          {props.text || 'اختر…'}
        </T>
        <Icon name="chevron-down" size={18} color={colors.muted} />
      </Pressable>
    );
  } else {
    const kb = fs.ed === 'phone' || fs.ed === 'num' || fs.ed === 'year' ? 'number-pad' : fs.ed === 'date' ? 'numbers-and-punctuation' : 'default';
    body = (
      <TextInput
        value={props.raw}
        onChangeText={props.onText}
        keyboardType={kb}
        placeholder={fs.ed === 'date' ? '2014-06-01' : fs.ed === 'year' ? '2010' : ''}
        placeholderTextColor={colors.track}
        style={[styles.field, props.changed && styles.changed]}
      />
    );
  }
  return (
    <View style={[styles.row, props.last && { borderBottomWidth: 0 }]}>
      <T style={{ color: colors.muted, fontSize: 12.5, flex: 1 }}>
        {fs.label}
        {fs.important ? <T style={{ color: colors.red }}> *</T> : null}
      </T>
      {body}
    </View>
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
        <Pressable style={[styles.sheet, { maxHeight: '75%' }]} onPress={() => {}}>
          <SafeAreaView edges={['bottom']} style={{ gap: 8, flexShrink: 1 }}>
            <T bold style={{ fontSize: 15, color: colors.text }}>
              {props.fs?.label}
            </T>
            {props.options.length > 8 ? (
              <View style={styles.search}>
                <Icon name="magnify" size={18} color={colors.muted} />
                <TextInput value={q} onChangeText={setQ} placeholder="بحث…" placeholderTextColor={colors.muted} style={styles.input} />
              </View>
            ) : null}
            <ScrollView keyboardShouldPersistTaps="handled" style={{ flexShrink: 1 }}>
              {!props.fs?.important && props.fs?.ed !== 'bool' ? (
                <Pressable onPress={() => props.onPick('')} style={styles.opt}>
                  <T style={{ color: colors.muted }}>— بدون —</T>
                </Pressable>
              ) : null}
              {list.map(([k, t]) => (
                <Pressable key={k} onPress={() => props.onPick(k)} style={[styles.opt, k === props.value && { backgroundColor: colors.blueSoft }]}>
                  <T style={{ flex: 1, color: colors.text }}>{t}</T>
                  {k === props.value ? <Icon name="check" size={18} color={colors.navy} /> : null}
                </Pressable>
              ))}
            </ScrollView>
          </SafeAreaView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function ReviewRow(props: { label: string; from: string; to: string }) {
  return (
    <View style={styles.rev}>
      <T bold style={{ fontSize: 12.5, color: colors.text }}>
        {props.label}
      </T>
      <View style={{ flexDirection: ROW, alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
        <T style={{ fontSize: 12.5, color: colors.muted, textDecorationLine: 'line-through' }}>{props.from}</T>
        <Icon name="arrow-left" size={14} color={colors.muted} />
        <T bold style={{ fontSize: 13, color: colors.green }}>
          {props.to}
        </T>
      </View>
    </View>
  );
}

function Stat(props: { n: number; label: string; warn?: boolean }) {
  return (
    <View style={styles.stat}>
      <T bold style={{ fontSize: 20, color: props.warn && props.n ? colors.red : colors.text }}>
        {props.n}
      </T>
      <T style={{ fontSize: 11, color: colors.muted }} numberOfLines={1}>
        {props.label}
      </T>
    </View>
  );
}

function Chip(props: { label: string; on?: boolean; warn?: boolean; onPress: () => void }) {
  const c = props.warn ? colors.red : colors.navy;
  return (
    <Pressable onPress={props.onPress} style={[styles.chip, props.on && { backgroundColor: c, borderColor: c }]}>
      <T bold={props.on} style={{ fontSize: 12.5, color: props.on ? '#fff' : props.warn ? colors.red : colors.muted }}>
        {props.label}
      </T>
    </Pressable>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    top: { flexDirection: ROW, alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 10 },
    search: { flexDirection: ROW, alignItems: 'center', gap: 8, backgroundColor: colors.card, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12 },
    input: { flex: 1, paddingVertical: 9, fontSize: 14, color: colors.text, textAlign: 'right' },
    chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
    card: { flexDirection: ROW, alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border, padding: 11 },
    av: { width: 46, height: 46, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
    stat: { flex: 1, paddingVertical: 8, paddingHorizontal: 10, backgroundColor: colors.card, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border },
    tag: { paddingHorizontal: 7, paddingVertical: 1, borderRadius: 5, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.bg },
    note: { padding: 12, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
    editBtn: { flexDirection: ROW, alignItems: 'center', gap: 5, backgroundColor: colors.navy, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 8 },
    idCard: { flexDirection: ROW, alignItems: 'center', gap: 14, backgroundColor: colors.card, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border, padding: 12 },
    photo: { width: 84, height: 104, borderRadius: 8, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
    photoEdit: { position: 'absolute', bottom: 0, left: 0, right: 0, flexDirection: ROW, gap: 4, justifyContent: 'center', alignItems: 'center', paddingVertical: 3, backgroundColor: 'rgba(0,0,0,0.55)' },
    secTitle: { fontSize: 13, color: colors.navy, marginTop: 6 },
    sec: { backgroundColor: colors.card, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12 },
    row: { flexDirection: ROW, alignItems: 'center', gap: 10, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: colors.border, minHeight: 46 },
    select: { flex: 1.25, flexDirection: ROW, alignItems: 'center', gap: 4, borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 7, backgroundColor: colors.bg },
    field: { flex: 1.25, borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, fontSize: 13.5, color: colors.text, backgroundColor: colors.bg, textAlign: 'right' },
    changed: { borderColor: colors.orange, backgroundColor: colors.orangeSoft },
    bar: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: ROW, gap: 8, padding: 12, backgroundColor: colors.card, borderTopWidth: 1, borderTopColor: colors.border },
    barBtn: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 12, borderRadius: 10 },
    dim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
    sheet: { backgroundColor: colors.card, borderTopLeftRadius: 16, borderTopRightRadius: 16, padding: 16, gap: 10 },
    opt: { flexDirection: ROW, alignItems: 'center', paddingVertical: 12, paddingHorizontal: 10, borderRadius: 8 },
    countPill: { alignItems: 'center', paddingHorizontal: 10, paddingVertical: 2, borderRadius: 8, backgroundColor: colors.bg },
    rev: { padding: 10, borderRadius: 8, backgroundColor: colors.bg, gap: 3 },
  }),
);
