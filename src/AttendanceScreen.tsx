/* (v8.63) الغياب اليومي: إدخال سريع لغياب شعبة واحدة وحفظه في EMIS بنفس طريقة صفحة EMIS،
   وسجل الغياب من EMIS مع إنذارات جاهزة (PDF) لولي الأمر */
import { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { colors, ROW, themed } from './theme';
import { Icon, T } from './ui';

export type AttRoom = { id: number; name: string };
export type AttStage = { id: number; name: string; rooms: AttRoom[] };
export type AttRow = { id: number; name: string; absent: boolean; leave: boolean; type: string; sessions: number };
export type RecRow = { id: number; name: string; stage: string; absences: number; leaves: number; fail: boolean; status: string };
export type AttState = {
  visible: boolean;
  tab: 'take' | 'record';
  classesLoading?: boolean;
  stages: AttStage[];
  stageId?: number;
  roomId?: number;
  date: string;
  loading?: boolean;
  saving?: boolean;
  error?: string;
  sessionId?: number;
  taken?: boolean;
  rows: AttRow[];
  orig: Record<number, string>;
  savedAt?: number;
  recLoading?: boolean;
  recError?: string;
  record: RecRow[];
  threshold: number;
  busyLetter?: number | 'all';
};

export const ABS_NO = 'غائب بدون عذر';
export const ABS_YES = 'غائب بعذر';
const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const MONTHS = ['كانون الثاني', 'شباط', 'آذار', 'نيسان', 'أيار', 'حزيران', 'تموز', 'آب', 'أيلول', 'تشرين الأول', 'تشرين الثاني', 'كانون الأول'];
export const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const parse = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const dateLabel = (s: string) => {
  const d = parse(s);
  return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
};
const stateKey = (r: AttRow) => (r.absent ? r.type || ABS_NO : '');
export const attChanges = (s: AttState) => s.rows.filter(r => (s.orig[r.id] ?? '') !== stateKey(r)).length;
const norm = (t: string) => t.replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/[یى]/g, 'ي').replace(/\s+/g, ' ').trim();

export function AttendanceScreen(props: {
  state: AttState;
  school?: string;
  onBack: () => void;
  onChange: (p: Partial<AttState>) => void;
  onPickRoom: (stageId: number, roomId: number) => void;
  onDate: (date: string) => void;
  onToggle: (id: number) => void;
  onType: (id: number) => void;
  onAllPresent: () => void;
  onSave: () => void;
  onReloadClasses: () => void;
  onLoadRecord: () => void;
  onLetter: (r: RecRow | 'all') => void;
}) {
  const s = props.state;
  const [q, setQ] = useState('');
  const stage = s.stages.find(x => x.id === s.stageId);
  const room = stage?.rooms.find(x => x.id === s.roomId);
  const absent = s.rows.filter(r => r.absent).length;
  const changes = attChanges(s);
  const today = ymd(new Date());
  const shift = (n: number) => {
    const d = parse(s.date);
    d.setDate(d.getDate() + n);
    const v = ymd(d);
    if (v <= today) props.onDate(v);
  };
  const nq = norm(q);
  const rows = nq ? s.rows.filter(r => norm(r.name).includes(nq)) : s.rows;
  const rec = useMemo(() => s.record.filter(r => r.absences >= s.threshold || r.fail).sort((a, b) => b.absences - a.absences), [s.record, s.threshold]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={styles.top}>
        <Pressable onPress={props.onBack} style={styles.back} accessibilityLabel="رجوع" hitSlop={6}>
          <Icon name="arrow-right" size={22} color={colors.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <T bold style={{ fontSize: 18, color: colors.text }}>
            الغياب اليومي
          </T>
          <T style={{ fontSize: 12, color: colors.muted }} numberOfLines={1}>
            {props.school || 'الطلاب'}
          </T>
        </View>
      </View>
      <View style={styles.seg}>
        {(
          [
            ['take', 'إدخال الغياب', 'clipboard-check-outline'],
            ['record', 'السجل والإنذارات', 'alert-octagon-outline'],
          ] as const
        ).map(([k, t, ic]) => (
          <Pressable
            key={k}
            onPress={() => {
              props.onChange({ tab: k });
              if (k === 'record' && !s.record.length && !s.recLoading) props.onLoadRecord();
            }}
            style={[styles.segItem, s.tab === k && styles.segOn]}
          >
            <Icon name={ic} size={17} color={s.tab === k ? colors.navy : colors.muted} />
            <T bold={s.tab === k} style={{ fontSize: 13.5, color: s.tab === k ? colors.navy : colors.muted }}>
              {t}
            </T>
          </Pressable>
        ))}
      </View>

      {s.tab === 'take' ? (
        <>
          {/* التاريخ */}
          <View style={styles.dateRow}>
            <Pressable onPress={() => shift(-1)} style={styles.dBtn} hitSlop={6} accessibilityLabel="اليوم السابق">
              <Icon name="chevron-right" size={24} color={colors.text} />
            </Pressable>
            <View style={{ flex: 1, alignItems: 'center' }}>
              <T bold style={{ fontSize: 16, color: colors.text }}>
                {dateLabel(s.date)}
              </T>
              <T style={{ fontSize: 11.5, color: s.date === today ? colors.green : colors.muted }}>{s.date === today ? 'اليوم' : s.date}</T>
            </View>
            <Pressable onPress={() => shift(1)} disabled={s.date >= today} style={[styles.dBtn, s.date >= today && { opacity: 0.3 }]} hitSlop={6} accessibilityLabel="اليوم التالي">
              <Icon name="chevron-left" size={24} color={colors.text} />
            </Pressable>
          </View>
          {/* الصف والشعبة */}
          {s.classesLoading && !s.stages.length ? (
            <View style={{ padding: 20, alignItems: 'center' }}>
              <ActivityIndicator color={colors.navy} />
            </View>
          ) : !s.stages.length ? (
            <Pressable onPress={props.onReloadClasses} style={[styles.card, { margin: 16, padding: 14 }]}>
              <T style={{ color: colors.red, fontSize: 13.5 }}>{s.error || 'تعذّرت قراءة الصفوف — اضغط لإعادة المحاولة'}</T>
            </Pressable>
          ) : (
            <View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
                {s.stages.map(st => (
                  <Pressable key={st.id} onPress={() => st.rooms[0] && props.onPickRoom(st.id, st.rooms[0].id)} style={[styles.chip, s.stageId === st.id && styles.chipOn]}>
                    <T bold={s.stageId === st.id} style={{ fontSize: 13, color: s.stageId === st.id ? '#fff' : colors.text }}>
                      {st.name}
                    </T>
                  </Pressable>
                ))}
              </ScrollView>
              {stage ? (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.chips, { paddingTop: 0 }]}>
                  {stage.rooms.map(r => (
                    <Pressable key={r.id} onPress={() => props.onPickRoom(stage.id, r.id)} style={[styles.rchip, s.roomId === r.id && styles.rchipOn]}>
                      <T bold style={{ fontSize: 13, color: s.roomId === r.id ? colors.navy : colors.muted }}>
                        شعبة {r.name}
                      </T>
                    </Pressable>
                  ))}
                </ScrollView>
              ) : null}
            </View>
          )}
          {room ? (
            <View style={styles.sumRow}>
              <View style={[styles.sum, { backgroundColor: colors.greenSoft }]}>
                <T bold style={{ fontSize: 20, color: colors.green }}>
                  {s.rows.length - absent}
                </T>
                <T style={{ fontSize: 11.5, color: colors.green }}>حاضر</T>
              </View>
              <View style={[styles.sum, { backgroundColor: colors.redSoft }]}>
                <T bold style={{ fontSize: 20, color: colors.red }}>
                  {absent}
                </T>
                <T style={{ fontSize: 11.5, color: colors.red }}>غائب</T>
              </View>
              <View style={[styles.sum, { flex: 1.6, backgroundColor: s.taken ? colors.indigoSoft : colors.orangeSoft, alignItems: 'flex-start', paddingHorizontal: 12 }]}>
                <View style={{ flexDirection: ROW, alignItems: 'center', gap: 5 }}>
                  <Icon name={s.taken ? 'check-decagram' : 'clock-outline'} size={16} color={s.taken ? colors.navy : colors.orange} />
                  <T bold style={{ fontSize: 12.5, color: s.taken ? colors.navy : colors.orange }}>
                    {s.taken ? 'أُخذ الغياب' : 'لم يُؤخذ بعد'}
                  </T>
                </View>
              </View>
            </View>
          ) : null}
          {/* (v8.69) زر واضح: كل طلاب الشعبة حاضرون ويُحفظ في EMIS */}
          {room && s.rows.length && !s.loading ? (
            <Pressable onPress={props.onAllPresent} disabled={s.saving} style={({ pressed }) => [styles.allBtn, pressed && { opacity: 0.85 }]}>
              <Icon name="check-all" size={20} color="#fff" />
              <T bold style={{ color: '#fff', fontSize: 15 }}>
                الكل حاضر
              </T>
              <T style={{ color: 'rgba(255,255,255,0.85)', fontSize: 11.5 }}>وحفظ في EMIS</T>
            </Pressable>
          ) : null}
          {s.rows.length > 12 ? (
            <View style={{ paddingHorizontal: 16, paddingBottom: 8 }}>
              <View style={styles.search}>
                <Icon name="magnify" size={18} color={colors.muted} />
                <TextInput value={q} onChangeText={setQ} placeholder="ابحث في الشعبة…" placeholderTextColor={colors.muted} style={styles.input} />
              </View>
            </View>
          ) : null}
          {s.loading ? (
            <View style={{ padding: 30, alignItems: 'center', gap: 8 }}>
              <ActivityIndicator color={colors.navy} />
              <T style={{ color: colors.muted, fontSize: 12 }}>جارٍ قراءة الشعبة من EMIS…</T>
            </View>
          ) : s.error && room ? (
            <View style={[styles.card, { marginHorizontal: 16, padding: 14 }]}>
              <T style={{ color: colors.red, fontSize: 13.5 }}>{s.error}</T>
            </View>
          ) : (
            <FlatList
              data={rows}
              keyExtractor={r => String(r.id)}
              contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 110, gap: 8 }}
              ListHeaderComponent={room && s.rows.length ? <T style={{ fontSize: 12, color: colors.muted, marginBottom: 2 }}>اضغط على اسم الطالب الغائب</T> : null}
              renderItem={({ item, index }) => {
                const changed = (s.orig[item.id] ?? '') !== stateKey(item);
                return (
                  <Pressable onPress={() => props.onToggle(item.id)} style={({ pressed }) => [styles.row, item.absent && styles.rowAbs, changed && styles.rowChg, pressed && { opacity: 0.85 }]}>
                    <View style={[styles.num, item.absent && { backgroundColor: colors.red }]}>
                      {item.absent ? <Icon name="close" size={16} color="#fff" /> : <T style={{ fontSize: 12, color: colors.muted }}>{index + 1}</T>}
                    </View>
                    <View style={{ flex: 1 }}>
                      <T bold style={{ fontSize: 14.5, color: colors.text }} numberOfLines={1}>
                        {item.name}
                      </T>
                      {item.leave || item.sessions ? (
                        <T style={{ fontSize: 11, color: colors.muted }}>
                          {[item.leave ? 'لديه إجازة اليوم' : '', item.sessions ? `غياب حصص: ${item.sessions}` : ''].filter(Boolean).join(' · ')}
                        </T>
                      ) : null}
                    </View>
                    {item.absent ? (
                      <Pressable onPress={() => props.onType(item.id)} style={[styles.type, item.type === ABS_YES && { backgroundColor: colors.orangeSoft, borderColor: colors.orange }]} hitSlop={6}>
                        <T bold style={{ fontSize: 11.5, color: item.type === ABS_YES ? colors.orange : colors.red }}>
                          {item.type === ABS_YES ? 'بعذر' : 'بدون عذر'}
                        </T>
                      </Pressable>
                    ) : (
                      <Icon name="check-circle" size={20} color={colors.greenSoft} />
                    )}
                  </Pressable>
                );
              }}
              ListEmptyComponent={room && !s.loading ? <T style={{ textAlign: 'center', color: colors.muted, padding: 20 }}>لا يوجد طلاب في هذه الشعبة</T> : null}
            />
          )}
          {room && s.rows.length ? (
            <View style={styles.bar}>
              <View style={{ flex: 1 }}>
                <T bold style={{ color: '#fff', fontSize: 14.5 }}>
                  {s.saving ? 'جارٍ الحفظ في EMIS…' : changes ? `${changes} تغيير لم يُحفظ` : s.taken ? 'محفوظ في EMIS' : `${absent} غائب`}
                </T>
                <T style={{ color: 'rgba(255,255,255,0.7)', fontSize: 11 }} numberOfLines={1}>
                  {stage?.name} · شعبة {room.name} · {dateLabel(s.date)}
                </T>
              </View>
              <Pressable disabled={s.saving || (!changes && s.taken)} onPress={props.onSave} style={[styles.saveBtn, !changes && s.taken && { opacity: 0.45 }]}>
                {s.saving ? <ActivityIndicator color="#fff" size="small" /> : <Icon name="content-save-check" size={18} color="#fff" />}
                <T bold style={{ color: '#fff', fontSize: 14.5 }}>
                  حفظ الغياب
                </T>
              </Pressable>
            </View>
          ) : null}
        </>
      ) : (
        <>
          <View style={{ flexDirection: ROW, alignItems: 'center', gap: 6, paddingHorizontal: 16, paddingBottom: 8 }}>
            <T style={{ fontSize: 12.5, color: colors.muted }}>غياب</T>
            {[5, 10, 15, 20].map(n => (
              <Pressable key={n} onPress={() => props.onChange({ threshold: n })} style={[styles.rchip, s.threshold === n && styles.rchipOn]}>
                <T bold style={{ fontSize: 12.5, color: s.threshold === n ? colors.navy : colors.muted }}>{`${n}+ أيام`}</T>
              </Pressable>
            ))}
            <View style={{ flex: 1 }} />
            <Pressable onPress={props.onLoadRecord} hitSlop={8}>{s.recLoading ? <ActivityIndicator size="small" color={colors.navy} /> : <Icon name="refresh" size={20} color={colors.navy} />}</Pressable>
          </View>
          {s.recError ? (
            <View style={[styles.card, { marginHorizontal: 16, padding: 14 }]}>
              <T style={{ color: colors.red, fontSize: 13.5 }}>{s.recError}</T>
            </View>
          ) : null}
          <FlatList
            data={rec}
            keyExtractor={r => String(r.id)}
            contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 110, gap: 8 }}
            ListHeaderComponent={
              s.record.length ? (
                <T style={{ fontSize: 12, color: colors.muted, marginBottom: 2 }}>
                  {rec.length} طالباً من أصل {s.record.length} · مرتبون حسب عدد أيام الغياب
                </T>
              ) : null
            }
            ListEmptyComponent={
              s.recLoading ? (
                <View style={{ padding: 30, alignItems: 'center', gap: 8 }}>
                  <ActivityIndicator color={colors.navy} />
                  <T style={{ color: colors.muted, fontSize: 12 }}>جارٍ قراءة سجل الغياب من EMIS…</T>
                </View>
              ) : s.record.length ? (
                <T style={{ textAlign: 'center', color: colors.muted, padding: 20 }}>لا يوجد طلاب تجاوزوا {s.threshold} أيام غياب</T>
              ) : null
            }
            renderItem={({ item }) => (
              <View style={[styles.card, styles.recRow]}>
                <View style={[styles.big, { backgroundColor: item.fail ? colors.redSoft : item.absences >= s.threshold * 1.5 ? colors.orangeSoft : colors.indigoSoft }]}>
                  <T bold style={{ fontSize: 18, color: item.fail ? colors.red : item.absences >= s.threshold * 1.5 ? colors.orange : colors.navy }}>
                    {item.absences}
                  </T>
                  <T style={{ fontSize: 9.5, color: colors.muted }}>يوم</T>
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <T bold style={{ fontSize: 14, color: colors.text }} numberOfLines={1}>
                    {item.name}
                  </T>
                  <T style={{ fontSize: 11.5, color: colors.muted }} numberOfLines={1}>
                    {[item.stage, item.leaves ? `إجازات: ${item.leaves}` : ''].filter(Boolean).join(' · ')}
                  </T>
                  {item.fail ? (
                    <View style={styles.failTag}>
                      <T bold style={{ fontSize: 10.5, color: colors.red }}>
                        تجاوز حد الرسوب بالغياب
                      </T>
                    </View>
                  ) : null}
                </View>
                <Pressable onPress={() => props.onLetter(item)} disabled={!!s.busyLetter} style={styles.letter}>
                  {s.busyLetter === item.id ? <ActivityIndicator size="small" color={colors.gold} /> : <Icon name="email-alert-outline" size={18} color={colors.gold} />}
                  <T bold style={{ fontSize: 11.5, color: colors.gold }}>
                    إنذار
                  </T>
                </Pressable>
              </View>
            )}
          />
          {rec.length ? (
            <View style={styles.bar}>
              <View style={{ flex: 1 }}>
                <T bold style={{ color: '#fff', fontSize: 14.5 }}>
                  {rec.length} إنذار
                </T>
                <T style={{ color: 'rgba(255,255,255,0.7)', fontSize: 11 }}>ملف PDF واحد، صفحة لكل طالب</T>
              </View>
              <Pressable disabled={!!s.busyLetter} onPress={() => props.onLetter('all')} style={styles.saveBtn}>
                {s.busyLetter === 'all' ? <ActivityIndicator color="#fff" size="small" /> : <Icon name="printer" size={18} color="#fff" />}
                <T bold style={{ color: '#fff', fontSize: 14.5 }}>
                  طباعة الكل
                </T>
              </Pressable>
            </View>
          ) : null}
        </>
      )}
    </View>
  );
}

const shadowS = { shadowColor: '#1E1B3A', shadowOpacity: 0.05, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 2 };
const styles = themed(() =>
  StyleSheet.create({
    top: { flexDirection: ROW, alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 10 },
    back: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', ...shadowS },
    seg: { flexDirection: ROW, marginHorizontal: 16, marginBottom: 10, backgroundColor: colors.card, borderRadius: 16, padding: 4, ...shadowS },
    segItem: { flex: 1, flexDirection: ROW, alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 9, borderRadius: 12 },
    segOn: { backgroundColor: colors.indigoSoft },
    dateRow: { flexDirection: ROW, alignItems: 'center', marginHorizontal: 16, backgroundColor: colors.card, borderRadius: 18, padding: 8, ...shadowS },
    dBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
    chips: { gap: 7, paddingHorizontal: 16, paddingVertical: 10, flexDirection: ROW },
    chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: colors.card, ...shadowS },
    chipOn: { backgroundColor: colors.navy },
    rchip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12, backgroundColor: colors.card, borderWidth: 1.5, borderColor: colors.border },
    rchipOn: { borderColor: colors.navy, backgroundColor: colors.indigoSoft },
    sumRow: { flexDirection: ROW, gap: 8, paddingHorizontal: 16, paddingBottom: 10 },
    sum: { flex: 1, borderRadius: 16, paddingVertical: 8, alignItems: 'center', justifyContent: 'center' },
    search: { flexDirection: ROW, alignItems: 'center', gap: 8, backgroundColor: colors.card, borderRadius: 14, paddingHorizontal: 12, ...shadowS },
    input: { flex: 1, paddingVertical: 9, fontSize: 14, color: colors.text, textAlign: 'right' },
    card: { backgroundColor: colors.card, borderRadius: 18, ...shadowS },
    row: { flexDirection: ROW, alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: 16, paddingVertical: 11, paddingHorizontal: 12, borderWidth: 1.5, borderColor: 'transparent', ...shadowS },
    rowAbs: { backgroundColor: colors.redSoft, borderColor: 'rgba(229,72,77,0.35)' },
    rowChg: { borderStyle: 'dashed', borderColor: colors.gold },
    num: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
    type: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10, borderWidth: 1, borderColor: 'rgba(229,72,77,0.4)', backgroundColor: colors.card },
    bar: { position: 'absolute', left: 16, right: 16, bottom: 18, flexDirection: ROW, alignItems: 'center', gap: 12, backgroundColor: '#1E1B3A', borderRadius: 20, paddingVertical: 12, paddingHorizontal: 14, shadowColor: '#1E1B3A', shadowOpacity: 0.3, shadowRadius: 18, shadowOffset: { width: 0, height: 10 }, elevation: 12 },
    allBtn: { flexDirection: ROW, alignItems: 'center', justifyContent: 'center', gap: 8, marginHorizontal: 16, marginBottom: 10, backgroundColor: colors.green, borderRadius: 16, paddingVertical: 12 },
    saveBtn: { flexDirection: ROW, alignItems: 'center', gap: 6, backgroundColor: '#FF7A59', borderRadius: 13, paddingHorizontal: 16, paddingVertical: 10 },
    recRow: { flexDirection: ROW, alignItems: 'center', gap: 12, padding: 12 },
    big: { width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
    failTag: { alignSelf: 'flex-start', backgroundColor: colors.redSoft, borderRadius: 7, paddingHorizontal: 7, paddingVertical: 1, marginTop: 2 },
    letter: { alignItems: 'center', gap: 2, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12, backgroundColor: colors.goldSoft },
  }),
);
