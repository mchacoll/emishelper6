/* (v8.78) الوارد والصادر: طلبات نقل الطلاب والمعلمين والموظفين من EMIS.
   (v8.98) ونقل جديد من التطبيق نفسه (src/XferScreens.tsx)
   المعلّق أولاً مع تنبيه واضح: من وصلك ولم يُقبل بعد، ومن نقلته ولم تسحبه المدرسة الأخرى */
import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";

import { colors, ROW, themed } from "./theme";
import { Icon, type IconName, T } from "./ui";

export type TrItem = {
  id: number;
  name: string;
  from: string;
  to: string;
  status: string;
  pending: boolean;
  date: string;
  type?: string;
  reason?: string;
};
export type TrData = {
  t: number;
  school?: string;
  students: { in: TrItem[]; out: TrItem[] };
  staff: { in: TrItem[]; out: TrItem[] };
  errors?: string[];
};
export type TrState = {
  visible: boolean;
  loading: boolean;
  error?: string;
  data?: TrData;
  tab: "in" | "out";
};

export const trCounts = (d?: TrData) => ({
  inS: d ? d.students.in.filter((x) => x.pending).length : 0,
  inE: d ? d.staff.in.filter((x) => x.pending).length : 0,
  outS: d ? d.students.out.filter((x) => x.pending).length : 0,
  outE: d ? d.staff.out.filter((x) => x.pending).length : 0,
});

const ago = (t: number) => {
  const m = Math.round((Date.now() - t) / 60000);
  return m < 1
    ? "الآن"
    : m < 60
      ? `قبل ${m} دقيقة`
      : m < 1440
        ? `قبل ${Math.round(m / 60)} ساعة`
        : `قبل ${Math.round(m / 1440)} يوم`;
};

export function TransfersScreen(props: {
  st: TrState;
  onBack: () => void;
  onRefresh: () => void;
  onTab: (t: "in" | "out") => void;
  onOpenEmis: () => void;
  onNewStu?: () => void;
  onNewStaff?: () => void;
}) {
  const { st } = props;
  const d = st.data;
  const c = trCounts(d);
  const inn = st.tab === "in";
  const S = d ? (inn ? d.students.in : d.students.out) : [];
  const E = d ? (inn ? d.staff.in : d.staff.out) : [];
  const pS = inn ? c.inS : c.outS;
  const pE = inn ? c.inE : c.outE;
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={styles.top}>
        <Pressable
          onPress={props.onBack}
          style={styles.back}
          accessibilityLabel="رجوع"
          hitSlop={6}
        >
          <Icon name="arrow-right" size={22} color={colors.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <T bold style={{ fontSize: 18, color: colors.text }}>
            الوارد والصادر
          </T>
          <T style={{ fontSize: 12, color: colors.muted }}>
            {st.loading
              ? "جارٍ القراءة من EMIS…"
              : d
                ? `نقل الطلاب والكادر · ${ago(d.t)}`
                : "نقل الطلاب والكادر من EMIS"}
          </T>
        </View>
        <Pressable
          onPress={props.onRefresh}
          disabled={st.loading}
          style={styles.back}
          accessibilityLabel="تحديث"
          hitSlop={6}
        >
          {st.loading ? (
            <ActivityIndicator color={colors.navy} />
          ) : (
            <Icon name="refresh" size={21} color={colors.navy} />
          )}
        </Pressable>
      </View>
      <View style={styles.seg}>
        {(["in", "out"] as const).map((k) => {
          const n = k === "in" ? c.inS + c.inE : c.outS + c.outE;
          const on = st.tab === k;
          return (
            <Pressable
              key={k}
              onPress={() => props.onTab(k)}
              style={[styles.segItem, on && styles.segOn]}
            >
              <Icon
                name={k === "in" ? "inbox-arrow-down" : "inbox-arrow-up"}
                size={18}
                color={on ? colors.navy : colors.muted}
              />
              <T
                bold={on}
                style={{ fontSize: 14, color: on ? colors.navy : colors.muted }}
              >
                {k === "in" ? "الوارد" : "الصادر"}
              </T>
              {n ? (
                <View style={styles.badge}>
                  <T bold style={{ color: "#fff", fontSize: 11 }}>
                    {n}
                  </T>
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </View>
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingBottom: 30,
          gap: 12,
        }}
      >
        {props.onNewStu || props.onNewStaff ? (
          <View style={{ flexDirection: ROW, gap: 10 }}>
            {(
              [
                ["نقل طالب", "account-school", props.onNewStu],
                ["نقل معلم أو موظف", "account-tie", props.onNewStaff],
              ] as const
            ).map(([t, ic, fn]) =>
              fn ? (
                <Pressable
                  key={t}
                  onPress={fn}
                  style={({ pressed }) => [
                    styles.newBtn,
                    pressed && { opacity: 0.8 },
                  ]}
                >
                  <View style={styles.newIcon}>
                    <Icon name={ic} size={22} color={colors.navy} />
                  </View>
                  <T
                    bold
                    style={{
                      color: colors.text,
                      fontSize: 13.5,
                      textAlign: "center",
                    }}
                  >
                    {t}
                  </T>
                  <T style={{ color: colors.muted, fontSize: 11 }}>
                    يُحفظ في EMIS
                  </T>
                </Pressable>
              ) : null,
            )}
          </View>
        ) : null}
        {st.error ? (
          <View style={[styles.note, { backgroundColor: colors.redSoft }]}>
            <T style={{ color: colors.red, fontSize: 13 }}>{st.error}</T>
          </View>
        ) : null}
        {d && (pS || pE) ? (
          <View style={[styles.note, { backgroundColor: colors.orangeSoft }]}>
            <Icon name="bell-ring" size={20} color={colors.orange} />
            <T
              bold
              style={{
                flex: 1,
                color: colors.text,
                fontSize: 13.5,
                lineHeight: 21,
              }}
            >
              {inn
                ? [
                    pS ? `${pS} طالب منقول إليك لم يُؤكَّد قبوله` : "",
                    pE ? `${pE} معلم/موظف منقول إليك بانتظار القبول` : "",
                  ]
                    .filter(Boolean)
                    .join("، ") + " — اقبلهم من صفحة النقل في EMIS."
                : [
                    pS ? `${pS} طالب نقلته بانتظار سحبه من المدرسة الأخرى` : "",
                    pE ? `${pE} معلم/موظف نقلته بانتظار قبول الجهة الأخرى` : "",
                  ]
                    .filter(Boolean)
                    .join("، ") + " — ما زالوا محسوبين على مدرستك في الإحصاء."}
            </T>
          </View>
        ) : null}
        {d && !st.loading && !S.length && !E.length ? (
          <View style={{ alignItems: "center", padding: 30, gap: 8 }}>
            <Icon
              name={inn ? "inbox-arrow-down" : "inbox-arrow-up"}
              size={44}
              color={colors.muted}
            />
            <T style={{ color: colors.muted }}>
              {inn ? "لا يوجد نقل وارد" : "لا يوجد نقل صادر"}
            </T>
          </View>
        ) : null}
        {!d && st.loading ? (
          <ActivityIndicator color={colors.navy} style={{ marginTop: 30 }} />
        ) : null}
        <Block title="الطلاب" icon="school" items={S} inn={inn} />
        <Block
          title="المعلمون والموظفون"
          icon="account-tie"
          items={E}
          inn={inn}
        />
        {d?.errors?.length ? (
          <T style={{ fontSize: 11.5, color: colors.muted }}>
            لم تُقرأ بعض القوائم (قد لا يملك حسابك صلاحيتها):{" "}
            {d.errors.join(" · ")}
          </T>
        ) : null}
        <Pressable
          onPress={props.onOpenEmis}
          style={({ pressed }) => [
            styles.emisBtn,
            pressed && { opacity: 0.85 },
          ]}
        >
          <Icon name="bank" size={18} color="#fff" />
          <T bold style={{ color: "#fff", fontSize: 14 }}>
            فتح EMIS للقبول أو السحب
          </T>
        </Pressable>
      </ScrollView>
    </View>
  );
}

function Block(props: {
  title: string;
  icon: IconName;
  items: TrItem[];
  inn: boolean;
}) {
  if (!props.items.length) return null;
  return (
    <View style={styles.card}>
      <View
        style={{
          flexDirection: ROW,
          alignItems: "center",
          gap: 8,
          marginBottom: 6,
        }}
      >
        <Icon name={props.icon} size={19} color={colors.navy} />
        <T bold style={{ fontSize: 15, color: colors.text, flex: 1 }}>
          {props.title}
        </T>
        <T style={{ fontSize: 12, color: colors.muted }}>
          {props.items.length}
        </T>
      </View>
      {props.items.map((x, i) => (
        <View key={x.id} style={[styles.row, i > 0 && styles.rowLine]}>
          <View style={{ flexDirection: ROW, alignItems: "center", gap: 8 }}>
            <T style={{ fontSize: 12, color: colors.muted, minWidth: 18 }}>
              {i + 1}
            </T>
            <T
              bold
              style={{ flex: 1, fontSize: 14.5, color: colors.text }}
              numberOfLines={1}
            >
              {x.name || `#${x.id}`}
            </T>
            <View
              style={[
                styles.chip,
                { backgroundColor: x.pending ? colors.orangeSoft : colors.bg },
              ]}
            >
              <T
                bold
                style={{
                  fontSize: 11,
                  color: x.pending ? colors.orange : colors.muted,
                }}
                numberOfLines={1}
              >
                {x.pending
                  ? props.inn
                    ? "بانتظار قبولك"
                    : "بانتظار السحب"
                  : x.status || "—"}
              </T>
            </View>
          </View>
          <T
            style={{ fontSize: 12, color: colors.muted, marginStart: 26 }}
            numberOfLines={2}
          >
            {props.inn ? `من: ${x.from || "—"}` : `إلى: ${x.to || "—"}`}
            {x.date ? ` · ${x.date}` : ""}
            {x.type ? ` · ${x.type}` : ""}
          </T>
          {x.reason ? (
            <T style={{ fontSize: 12, color: colors.red, marginStart: 26 }}>
              السبب: {x.reason}
            </T>
          ) : null}
        </View>
      ))}
    </View>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    top: {
      flexDirection: ROW,
      alignItems: "center",
      gap: 10,
      paddingHorizontal: 16,
      paddingTop: 10,
      paddingBottom: 10,
    },
    back: {
      width: 42,
      height: 42,
      borderRadius: 21,
      backgroundColor: colors.card,
      alignItems: "center",
      justifyContent: "center",
    },
    seg: {
      flexDirection: ROW,
      marginHorizontal: 16,
      marginBottom: 12,
      backgroundColor: colors.card,
      borderRadius: 16,
      padding: 4,
    },
    segItem: {
      flex: 1,
      flexDirection: ROW,
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      paddingVertical: 10,
      borderRadius: 12,
    },
    segOn: { backgroundColor: colors.indigoSoft },
    badge: {
      minWidth: 20,
      height: 20,
      borderRadius: 10,
      backgroundColor: colors.red,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 5,
    },
    note: {
      flexDirection: ROW,
      alignItems: "center",
      gap: 10,
      borderRadius: 14,
      padding: 12,
    },
    card: { backgroundColor: colors.card, borderRadius: 18, padding: 14 },
    row: { paddingVertical: 9, gap: 3 },
    rowLine: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.border,
    },
    chip: {
      borderRadius: 10,
      paddingHorizontal: 8,
      paddingVertical: 3,
      maxWidth: 130,
    },
    newBtn: {
      flex: 1,
      alignItems: "center",
      gap: 6,
      backgroundColor: colors.card,
      borderRadius: 18,
      paddingVertical: 14,
      paddingHorizontal: 8,
      borderWidth: 1,
      borderColor: colors.border,
    },
    newIcon: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: colors.indigoSoft,
      alignItems: "center",
      justifyContent: "center",
    },
    emisBtn: {
      flexDirection: ROW,
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      backgroundColor: colors.navy,
      borderRadius: 14,
      paddingVertical: 13,
      marginTop: 4,
    },
  }),
);
