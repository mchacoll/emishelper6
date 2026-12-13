/* (v8.63) الإحصاء والتغييرات: لوحة إحصائية للمدرسة من بيانات المزامنة (تُصدَّر PDF)،
   و«ما الذي تغيّر منذ المزامنة السابقة»: طلاب جدد، غادروا، نُقلوا بين الصفوف أو الشعب */
import { useState } from 'react';
import { ActivityIndicator, FlatList, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import type { StatBar, StatBlock } from './schoolDocs';
import { colors, ROW, themed } from './theme';
import { Icon, type IconName, T } from './ui';

export type DiffPerson = { name: string; stage?: string; room?: string; from?: string; to?: string };
export type SyncDiff = { t: number; prevT: number; added: DiffPerson[]; removed: DiffPerson[]; moved: DiffPerson[]; staffAdded: DiffPerson[]; staffRemoved: DiffPerson[] };

const BAR = () => [colors.navy, colors.gold, colors.green, colors.orange, colors.purple];
const when = (t: number) => {
  const d = new Date(t);
  return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`;
};

export function SchoolStatsScreen(props: {
  totals: [string, number][];
  blocks: StatBlock[];
  diff: SyncDiff | null;
  empty: boolean;
  busy?: boolean;
  onBack: () => void;
  onExport: () => void;
  onSync: () => void;
}) {
  const [tab, setTab] = useState<'stats' | 'diff'>('stats');
  const [pick, setPick] = useState<{ b: StatBlock; x: StatBar } | null>(null);
  const d = props.diff;
  const nDiff = d ? d.added.length + d.removed.length + d.moved.length + d.staffAdded.length + d.staffRemoved.length : 0;
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={styles.top}>
        <Pressable onPress={props.onBack} style={styles.back} accessibilityLabel="رجوع" hitSlop={6}>
          <Icon name="arrow-right" size={22} color={colors.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <T bold style={{ fontSize: 18, color: colors.text }}>
            الإحصاء والتغييرات
          </T>
          <T style={{ fontSize: 12, color: colors.muted }}>من بيانات المزامنة مع EMIS</T>
        </View>
      </View>
      <View style={styles.seg}>
        {(
          [
            ['stats', 'الإحصاء', 'chart-bar'],
            ['diff', nDiff ? `التغييرات (${nDiff})` : 'التغييرات', 'compare-horizontal'],
          ] as const
        ).map(([k, t, ic]) => (
          <Pressable key={k} onPress={() => setTab(k)} style={[styles.segItem, tab === k && styles.segOn]}>
            <Icon name={ic} size={17} color={tab === k ? colors.navy : colors.muted} />
            <T bold={tab === k} style={{ fontSize: 13.5, color: tab === k ? colors.navy : colors.muted }}>
              {t}
            </T>
          </Pressable>
        ))}
      </View>
      {props.empty ? (
        <Pressable onPress={props.onSync} style={[styles.card, { margin: 16, padding: 16, flexDirection: ROW, gap: 10, alignItems: 'center' }]}>
          <Icon name="sync" size={22} color={colors.navy} />
          <T style={{ flex: 1, fontSize: 13.5, color: colors.text }}>لا توجد بيانات بعد — اضغط هنا للمزامنة مع EMIS</T>
        </Pressable>
      ) : tab === 'stats' ? (
        <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 110 }}>
          <View style={styles.totals}>
            {props.totals.map(([k, v], i) => (
              <View key={k} style={[styles.tot, { backgroundColor: [colors.indigoSoft, colors.goldSoft, colors.greenSoft, colors.orangeSoft][i % 4] }]}>
                <T bold style={{ fontSize: 22, color: [colors.navy, colors.gold, colors.green, colors.orange][i % 4] }}>
                  {v}
                </T>
                <T style={{ fontSize: 11.5, color: colors.muted }}>{k}</T>
              </View>
            ))}
          </View>
          {props.blocks.map(b => {
            const max = Math.max(1, ...b.bars.map(x => x.values.reduce((a, c) => a + c, 0)));
            return (
              <View key={b.title} style={[styles.card, { padding: 14, marginTop: 12 }]}>
                <T bold style={{ fontSize: 15, color: colors.text, marginBottom: 4 }}>
                  {b.title}
                </T>
                {b.bars.some(x => x.people?.length) ? <T style={{ fontSize: 11, color: colors.muted, marginBottom: 6 }}>اضغط على أي سطر لعرض الأسماء</T> : null}
                {b.legend.length > 1 ? (
                  <View style={{ flexDirection: ROW, gap: 12, marginBottom: 8 }}>
                    {b.legend.map((l, i) => (
                      <View key={l} style={{ flexDirection: ROW, alignItems: 'center', gap: 5 }}>
                        <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: BAR()[i] }} />
                        <T style={{ fontSize: 11.5, color: colors.muted }}>{l}</T>
                      </View>
                    ))}
                  </View>
                ) : null}
                {b.bars.map(x => {
                  const sum = x.values.reduce((a, c) => a + c, 0);
                  return (
                    <Pressable
                      key={x.label}
                      disabled={!x.people?.length}
                      onPress={() => setPick({ b, x })}
                      style={({ pressed }) => [{ flexDirection: ROW, alignItems: 'center', gap: 8, paddingVertical: 5, borderRadius: 8 }, pressed && { backgroundColor: colors.bg }]}
                    >
                      <T style={{ width: '32%', fontSize: 12, color: colors.text }} numberOfLines={1}>
                        {x.label}
                      </T>
                      <View style={styles.track}>
                        {x.values.map((v, i) => (v ? <View key={i} style={{ width: `${(v / max) * 100}%`, backgroundColor: BAR()[i], height: '100%' }} /> : null))}
                      </View>
                      <T bold style={{ width: 34, fontSize: 12.5, color: colors.text, textAlign: 'left' }}>
                        {sum}
                      </T>
                      {x.people?.length ? <Icon name="chevron-left" size={16} color={colors.track} /> : null}
                    </Pressable>
                  );
                })}
              </View>
            );
          })}
        </ScrollView>
      ) : (
        <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}>
          {!d ? (
            <View style={[styles.card, { padding: 16 }]}>
              <T style={{ fontSize: 13.5, color: colors.text, lineHeight: 22 }}>
                تظهر التغييرات بعد مزامنتين: المزامنة القادمة تُقارن بالحالية وتُظهر الطلاب الجدد، ومن غادر المدرسة، ومن انتقل بين الصفوف أو الشعب، والمعلمين والموظفين الجدد أو المغادرين.
              </T>
            </View>
          ) : (
            <>
              <T style={{ fontSize: 12, color: colors.muted, marginBottom: 6 }}>
                مقارنة مزامنة {when(d.t)} بالمزامنة السابقة {when(d.prevT)}
              </T>
              {!nDiff ? (
                <View style={[styles.card, { padding: 16, alignItems: 'center', gap: 6 }]}>
                  <Icon name="check-decagram" size={30} color={colors.green} />
                  <T bold style={{ color: colors.text }}>لا توجد تغييرات</T>
                </View>
              ) : null}
              <DiffList title="طلاب جدد" icon="account-plus" color={colors.green} list={d.added} sub={p => [p.stage, p.room].filter(Boolean).join(' · ')} />
              <DiffList title="انتقلوا بين الصفوف أو الشعب" icon="swap-horizontal" color={colors.navy} list={d.moved} sub={p => `${p.from} ← ${p.to}`} />
              <DiffList title="لم يعودوا في المدرسة (نقل أو ترقين)" icon="account-minus" color={colors.red} list={d.removed} sub={p => [p.stage, p.room].filter(Boolean).join(' · ')} />
              <DiffList title="معلمون وموظفون جدد" icon="account-tie" color={colors.green} list={d.staffAdded} sub={() => ''} />
              <DiffList title="معلمون وموظفون غادروا" icon="account-tie-outline" color={colors.red} list={d.staffRemoved} sub={() => ''} />
            </>
          )}
        </ScrollView>
      )}
      {pick ? <WhoModal b={pick.b} x={pick.x} onClose={() => setPick(null)} /> : null}
      {!props.empty && tab === 'stats' ? (
        <View style={styles.bar}>
          <View style={{ flex: 1 }}>
            <T bold style={{ color: '#fff', fontSize: 14.5 }}>
              التقرير الإحصائي
            </T>
            <T style={{ color: 'rgba(255,255,255,0.7)', fontSize: 11 }}>PDF جاهز للطباعة أو الإرسال للمديرية</T>
          </View>
          <Pressable disabled={props.busy} onPress={props.onExport} style={styles.saveBtn}>
            {props.busy ? <ActivityIndicator color="#fff" size="small" /> : <Icon name="file-pdf-box" size={18} color="#fff" />}
            <T bold style={{ color: '#fff', fontSize: 14.5 }}>
              تصدير
            </T>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

/** (v8.64) من في هذا الشريط: قائمة مرقّمة، مقسّمة حسب السلسلة (ذكور/إناث، معلمون/إداريون) */
function WhoModal({ b, x, onClose }: { b: StatBlock; x: StatBar; onClose: () => void }) {
  const [q, setQ] = useState<number | null>(null);
  const all = x.people || [];
  const list = q == null ? all : all.filter(p => (p.s || 0) === q);
  const series = b.legend.length > 1 ? b.legend.map((l, i) => [l, all.filter(p => (p.s || 0) === i).length] as const) : [];
  return (
    <Modal visible animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.mBg}>
        <View style={styles.sheet}>
          <View style={{ flexDirection: ROW, alignItems: 'center', gap: 10, padding: 16, paddingBottom: 8 }}>
            <View style={{ flex: 1 }}>
              <T bold style={{ fontSize: 17, color: colors.text }}>
                {x.label}
              </T>
              <T style={{ fontSize: 12, color: colors.muted }}>
                {b.title} · {all.length}
              </T>
            </View>
            <Pressable onPress={onClose} style={styles.back} accessibilityLabel="إغلاق" hitSlop={6}>
              <Icon name="close" size={20} color={colors.text} />
            </Pressable>
          </View>
          {series.length ? (
            <View style={{ flexDirection: ROW, gap: 8, paddingHorizontal: 16, paddingBottom: 8 }}>
              {[['الكل', all.length] as const, ...series].map(([l, n], i) => {
                const on = (i === 0 && q == null) || q === i - 1;
                return (
                  <Pressable key={l} onPress={() => setQ(i === 0 ? null : i - 1)} style={[styles.chip, on && { backgroundColor: colors.navy, borderColor: colors.navy }]}>
                    <T bold={on} style={{ fontSize: 12.5, color: on ? '#fff' : colors.text }}>
                      {l} ({n})
                    </T>
                  </Pressable>
                );
              })}
            </View>
          ) : null}
          <FlatList
            data={list}
            keyExtractor={(_, i) => String(i)}
            contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 30 }}
            renderItem={({ item, index }) => (
              <View style={{ flexDirection: ROW, alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border }}>
                <T bold style={{ minWidth: 28, textAlign: 'center', fontSize: 13, color: colors.muted }}>
                  {index + 1}
                </T>
                <View style={{ flex: 1 }}>
                  <T style={{ fontSize: 14, color: colors.text }}>{item.name}</T>
                  {item.sub ? <T style={{ fontSize: 11.5, color: colors.muted }}>{item.sub}</T> : null}
                </View>
                {b.legend.length > 1 ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: BAR()[item.s || 0] }} /> : null}
              </View>
            )}
          />
        </View>
      </View>
    </Modal>
  );
}

function DiffList(props: { title: string; icon: IconName; color: string; list: DiffPerson[]; sub: (p: DiffPerson) => string }) {
  const [open, setOpen] = useState(props.list.length <= 6);
  if (!props.list.length) return null;
  const shown = open ? props.list : props.list.slice(0, 6);
  return (
    <View style={[styles.card, { marginTop: 12, overflow: 'hidden' }]}>
      <View style={{ flexDirection: ROW, alignItems: 'center', gap: 8, padding: 12 }}>
        <Icon name={props.icon} size={20} color={props.color} />
        <T bold style={{ flex: 1, fontSize: 14.5, color: colors.text }}>
          {props.title}
        </T>
        <T bold style={{ fontSize: 14, color: props.color }}>
          {props.list.length}
        </T>
      </View>
      {shown.map((p, i) => (
        <View key={i} style={{ paddingHorizontal: 14, paddingVertical: 9, borderTopWidth: 1, borderTopColor: colors.border }}>
          <T style={{ fontSize: 13.5, color: colors.text }}>{p.name}</T>
          {props.sub(p) ? <T style={{ fontSize: 11.5, color: colors.muted }}>{props.sub(p)}</T> : null}
        </View>
      ))}
      {props.list.length > 6 ? (
        <Pressable onPress={() => setOpen(o => !o)} style={{ padding: 10, alignItems: 'center', borderTopWidth: 1, borderTopColor: colors.border }}>
          <T bold style={{ fontSize: 12.5, color: colors.navy }}>{open ? 'إخفاء' : `عرض الكل (${props.list.length})`}</T>
        </Pressable>
      ) : null}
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
    card: { backgroundColor: colors.card, borderRadius: 18, ...shadowS },
    totals: { flexDirection: ROW, flexWrap: 'wrap', gap: 8 },
    tot: { flexGrow: 1, minWidth: '22%', borderRadius: 16, paddingVertical: 10, alignItems: 'center' },
    track: { flex: 1, height: 14, borderRadius: 5, backgroundColor: colors.bg, overflow: 'hidden', flexDirection: ROW },
    bar: { position: 'absolute', left: 16, right: 16, bottom: 18, flexDirection: ROW, alignItems: 'center', gap: 12, backgroundColor: '#1E1B3A', borderRadius: 20, paddingVertical: 12, paddingHorizontal: 14, elevation: 12 },
    mBg: { flex: 1, backgroundColor: 'rgba(15,12,40,0.45)', justifyContent: 'flex-end' },
    sheet: { maxHeight: '85%', minHeight: '50%', backgroundColor: colors.card, borderTopLeftRadius: 26, borderTopRightRadius: 26 },
    chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
    saveBtn: { flexDirection: ROW, alignItems: 'center', gap: 6, backgroundColor: '#FF7A59', borderRadius: 13, paddingHorizontal: 16, paddingVertical: 10 },
  }),
);
