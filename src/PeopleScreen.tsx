/* (v8.56) «الموظفون» و«ملفات الطلاب»: قائمة من EMIS، وصفحة لكل شخص بنفس حقول وتبويبات EMIS (عرض فقط في هذه النسخة) */
import { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Image, Modal, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { fieldText, missingCount, STAFF_TABS, STUDENT_TABS } from './emisFields';
import { colors, radius, ROW, TEXT_START, themed } from './theme';
import { Card, Icon, IconButton, SyncButton, T } from './ui';

export type PersonRow = { id: number; name: string; sub: string; tags: string[]; group: string };
export type PeopleKind = 'staff' | 'students';
export type OneState = {
  id: number;
  loading: boolean;
  error?: string;
  data?: unknown;
  opts?: Record<string, [string, string][]>;
  image?: string;
  hasImage?: boolean;
};
export type PeopleState = {
  visible: boolean;
  kind: PeopleKind;
  loading: boolean;
  syncing?: boolean;
  error?: string;
  rows: PersonRow[];
  school?: string;
  one?: OneState;
};

const norm = (t: string) => t.replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/\s+/g, ' ').trim();

export function PeopleScreen(props: { state: PeopleState; onClose: () => void; onRefresh: () => void; onOpen: (id: number) => void; onCloseOne: () => void }) {
  const s = props.state;
  const [q, setQ] = useState('');
  const [grp, setGrp] = useState('');
  const groups = useMemo(() => {
    const m = new Map<string, number>();
    s.rows.forEach(r => m.set(r.group, (m.get(r.group) || 0) + 1));
    return [...m.entries()];
  }, [s.rows]);
  const nq = norm(q);
  const shown = s.rows.filter(r => (!grp || r.group === grp) && (!nq || norm(`${r.name} ${r.sub} ${r.tags.join(' ')}`).includes(nq)));
  const staff = s.kind === 'staff';
  const title = staff ? 'الموظفون' : 'ملفات الطلاب';
  return (
    <Modal visible={s.visible} animationType="slide" onRequestClose={() => (s.one ? props.onCloseOne() : props.onClose())}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.header }} edges={['top', 'bottom']}>
        <View style={styles.head}>
          <IconButton icon="close" onPress={props.onClose} accessibilityLabel="إغلاق" />
          <View style={{ flex: 1 }}>
            <T bold style={{ color: '#fff', fontSize: 16 }}>
              {title}
            </T>
            <T style={{ color: 'rgba(255,255,255,0.7)', fontSize: 11.5 }} numberOfLines={1}>
              من EMIS{s.school ? ' · ' + s.school : ''}
            </T>
          </View>
          <SyncButton onPress={props.onRefresh} syncing={s.syncing || s.loading} />
        </View>
        <View style={{ flex: 1, backgroundColor: colors.bg }}>
          <View style={{ padding: 12, gap: 10 }}>
            <View style={styles.search}>
              <Icon name="magnify" size={20} color={colors.muted} />
              <TextInput value={q} onChangeText={setQ} placeholder={staff ? 'ابحث بالاسم أو التصنيف…' : 'ابحث بالاسم…'} placeholderTextColor={colors.muted} style={styles.input} />
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, flexDirection: ROW }}>
              <Chip on={!grp} label={`الكل ${s.rows.length}`} onPress={() => setGrp('')} />
              {groups.map(([g, n]) => (
                <Chip key={g} on={grp === g} label={`${g} ${n}`} onPress={() => setGrp(g)} />
              ))}
            </ScrollView>
            {s.rows.length ? (
              <View style={{ flexDirection: ROW, gap: 8 }}>
                <Stat n={s.rows.length} label={staff ? 'موظف' : 'طالب'} />
                {groups.slice(0, 2).map(([g, n]) => (
                  <Stat key={g} n={n} label={g} />
                ))}
              </View>
            ) : null}
          </View>
          {s.loading && !s.rows.length ? (
            <View style={{ padding: 30, alignItems: 'center', gap: 8 }}>
              <ActivityIndicator color={colors.navy} />
              <T style={{ color: colors.muted, fontSize: 12 }}>جارٍ القراءة من EMIS…</T>
            </View>
          ) : s.error ? (
            <Card style={{ margin: 12, padding: 14 }}>
              <T style={{ color: colors.red }}>{s.error}</T>
            </Card>
          ) : (
            <FlatList
              data={shown}
              keyExtractor={r => String(r.id)}
              contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 30, gap: 8 }}
              ListEmptyComponent={<T style={{ textAlign: 'center', color: colors.muted, padding: 20 }}>لا توجد نتائج</T>}
              renderItem={({ item }) => (
                <Pressable onPress={() => props.onOpen(item.id)} style={({ pressed }) => [styles.card, pressed && { opacity: 0.7 }]}>
                  <View style={styles.av}>
                    <Icon name="account" size={32} color="#fff" />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <T bold style={{ fontSize: 14.5 }} numberOfLines={1}>
                      {item.name}
                    </T>
                    {item.sub ? (
                      <T style={{ fontSize: 12, color: colors.muted }} numberOfLines={1}>
                        {item.sub}
                      </T>
                    ) : null}
                    {item.tags.length ? (
                      <View style={{ flexDirection: ROW, gap: 5, flexWrap: 'wrap' }}>
                        {item.tags.map(t => (
                          <View key={t} style={styles.tag}>
                            <T style={{ fontSize: 10.5, color: colors.blue }}>{t}</T>
                          </View>
                        ))}
                      </View>
                    ) : null}
                  </View>
                  <Icon name="chevron-left" size={22} color={colors.track} />
                </Pressable>
              )}
            />
          )}
        </View>
        {s.one ? <Profile kind={s.kind} one={s.one} name={s.rows.find(r => r.id === s.one?.id)?.name || ''} onClose={props.onCloseOne} onRetry={() => props.onOpen(s.one!.id)} /> : null}
      </SafeAreaView>
    </Modal>
  );
}

function Profile(props: { kind: PeopleKind; one: OneState; name: string; onClose: () => void; onRetry: () => void }) {
  const tabs = props.kind === 'staff' ? STAFF_TABS : STUDENT_TABS;
  const [tab, setTab] = useState(0);
  const o = props.one;
  const opts = o.opts || {};
  const miss = o.data ? missingCount(o.data, tabs, opts) : 0;
  const t = tabs[Math.min(tab, tabs.length - 1)];
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.bg }]}>
      <View style={styles.prof}>
        <View style={{ flexDirection: ROW, justifyContent: 'space-between', alignSelf: 'stretch' }}>
          <IconButton icon="arrow-right" onPress={props.onClose} accessibilityLabel="رجوع" />
          {o.loading ? <ActivityIndicator color={colors.gold} /> : null}
        </View>
        <View style={styles.big}>
          {o.image ? <Image source={{ uri: o.image }} style={{ width: '100%', height: '100%' }} /> : <Icon name="account" size={60} color="#fff" />}
        </View>
        <T bold style={{ color: '#fff', fontSize: 18, textAlign: 'center' }}>
          {props.name}
        </T>
        <T style={{ color: 'rgba(255,255,255,0.75)', fontSize: 12 }}>
          {o.data ? (miss ? `⚠️ ${miss} حقول مهمة فارغة في EMIS` : '✓ الحقول المهمة مكتملة') : ' '}
          {o.data && !o.image ? (o.hasImage ? ' · تعذّر عرض الصورة' : ' · بدون صورة') : ''}
        </T>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 6, padding: 12, flexDirection: ROW }}>
        {tabs.map((x, i) => (
          <Chip key={x.title} on={i === tab} label={x.title} onPress={() => setTab(i)} />
        ))}
      </ScrollView>
      {o.error ? (
        <Card style={{ margin: 12, padding: 14, gap: 8 }}>
          <T style={{ color: colors.red }}>{o.error}</T>
          <Pressable onPress={props.onRetry}>
            <T bold style={{ color: colors.navy }}>إعادة المحاولة</T>
          </Pressable>
        </Card>
      ) : !o.data ? (
        <View style={{ padding: 30, alignItems: 'center' }}>
          <ActivityIndicator color={colors.navy} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 40, gap: 6 }}>
          {t.groups.map(g => (
            <View key={g.title} style={{ gap: 6 }}>
              <T bold style={{ fontSize: 12, color: colors.muted, marginTop: 6 }}>
                {g.title}
              </T>
              <Card style={{ paddingHorizontal: 12, paddingVertical: 2 }}>
                {g.fields.map((fs, i) => {
                  const v = fieldText(o.data, fs, opts);
                  return (
                    <View key={fs.label + i} style={[styles.row, i === g.fields.length - 1 && { borderBottomWidth: 0 }]}>
                      <T style={{ color: colors.muted, fontSize: 13, flex: 1 }}>{fs.label}</T>
                      <T bold selectable style={{ fontSize: 13.5, color: v ? colors.text : fs.important ? colors.red : colors.track, flex: 1.2, textAlign: TEXT_START }}>
                        {v || (fs.important ? '⚠️ غير مدخل' : '—')}
                      </T>
                    </View>
                  );
                })}
              </Card>
            </View>
          ))}
          <T style={{ fontSize: 11, color: colors.muted, textAlign: 'center', marginTop: 10 }}>عرض فقط — التعديل ورفع الصورة في التحديث القادم</T>
        </ScrollView>
      )}
    </View>
  );
}

function Stat(props: { n: number; label: string }) {
  return (
    <View style={styles.stat}>
      <T bold style={{ fontSize: 20, color: colors.navy }}>
        {props.n}
      </T>
      <T style={{ fontSize: 11, color: colors.muted }} numberOfLines={1}>
        {props.label}
      </T>
    </View>
  );
}

function Chip(props: { label: string; on?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={props.onPress} style={[styles.chip, props.on && { backgroundColor: colors.navy, borderColor: colors.navy }]}>
      <T bold={props.on} style={{ fontSize: 12.5, color: props.on ? '#fff' : colors.muted }}>
        {props.label}
      </T>
    </Pressable>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    head: { flexDirection: ROW, alignItems: 'center', gap: 8, paddingHorizontal: 10, paddingVertical: 10, borderBottomWidth: 3, borderBottomColor: colors.headerLine },
    search: { flexDirection: ROW, alignItems: 'center', gap: 8, backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12 },
    input: { flex: 1, paddingVertical: 10, fontSize: 14, color: colors.text, textAlign: 'right' },
    chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
    card: { flexDirection: ROW, alignItems: 'center', gap: 11, backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, padding: 10 },
    av: { width: 50, height: 50, borderRadius: 14, backgroundColor: '#7393AC', alignItems: 'center', justifyContent: 'center' },
    stat: { flex: 1, alignItems: 'center', paddingVertical: 8, backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border },
    tag: { paddingHorizontal: 7, paddingVertical: 1, borderRadius: 6, backgroundColor: colors.blueSoft },
    prof: { backgroundColor: colors.header, alignItems: 'center', paddingHorizontal: 12, paddingBottom: 16, gap: 4 },
    big: { width: 92, height: 92, borderRadius: 24, borderWidth: 3, borderColor: colors.gold, backgroundColor: '#7393AC', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', marginBottom: 6 },
    row: { flexDirection: ROW, alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border },
  }),
);
