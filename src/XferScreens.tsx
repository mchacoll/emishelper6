/* (v8.98) النقل من التطبيق: نقل طالب، ونقل معلم أو موظف، ويُحفظ في EMIS مباشرة.
   الطلاب والمعلمون والمدارس والجهات تُقرأ من EMIS نفسه، والحفظ بعد تأكيد صريح فقط.
   الطلب نفسه الذي يرسله نموذج «جديد» في EMIS (عُرف بتجربة الحفظ دون إرسال) */
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { colors, ROW, themed } from "./theme";
import { Icon, type IconName, T } from "./ui";

export type XMsg = {
  op?: string;
  rid?: string;
  ok?: boolean;
  error?: string;
  t?: number;
  [k: string]: any;
};
type Opt = { v: number | string; n: string };
type Ent = {
  id: number | string;
  n: string;
  num?: string;
  school?: boolean;
  path?: string;
};
type Props = {
  visible: boolean;
  msg: XMsg | null;
  send: (cmd: Record<string, unknown>) => void;
  onClose: () => void;
  onSaved: () => void;
};

const norm = (v: string) =>
  v
    .replace(/[ً-ْـ]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/\s+/g, " ")
    .trim();
const ymd = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const NO_REPLY = "EMIS لا يرد — افتحه وسجّل الدخول ثم أعد المحاولة";

/* طلب إلى EMIS وانتظار ردّه بنفس الرقم؛ مهلة 25 ثانية */
function useXfer(p: Props) {
  const wait = useRef<{
    rid: string;
    cb: (m: XMsg) => void;
    timer: ReturnType<typeof setTimeout>;
  } | null>(null);
  useEffect(() => {
    const w = wait.current;
    if (!p.msg || !w || p.msg.rid !== w.rid) return;
    clearTimeout(w.timer);
    if (!p.msg.progress) wait.current = null;
    else w.timer = setTimeout(() => (wait.current = null), 60000);
    w.cb(p.msg);
  }, [p.msg]);
  useEffect(
    () => () => {
      if (wait.current) clearTimeout(wait.current.timer);
    },
    [],
  );
  return (
    cmd: Record<string, unknown>,
    cb: (m: XMsg) => void,
    noReply = NO_REPLY,
  ) => {
    if (wait.current) clearTimeout(wait.current.timer);
    const rid = Math.random().toString(36).slice(2);
    wait.current = {
      rid,
      cb,
      timer: setTimeout(
        () => ((wait.current = null), cb({ ok: false, error: noReply })),
        25000,
      ),
    };
    p.send({ ...cmd, rid });
  };
}

/* بحث الجهة/المدرسة: 3 أحرف أو أكثر، بعد توقف الكتابة */
function useSearch(
  call: (q: string, cb: (list: Ent[], err?: string) => void) => void,
) {
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [list, setList] = useState<Ent[]>([]);
  const [err, setErr] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const last = useRef("");
  const change = (v: string) => {
    setQ(v);
    setErr("");
    if (timer.current) clearTimeout(timer.current);
    const k = v.trim();
    if (k.length < 3) return void (setList([]), setBusy(false));
    setBusy(true);
    timer.current = setTimeout(() => {
      last.current = k;
      call(k, (l, e) => {
        if (last.current !== k) return;
        setBusy(false);
        setList(l);
        setErr(e || "");
      });
    }, 450);
  };
  const reset = () => (setQ(""), setList([]), setErr(""), setBusy(false));
  return { q, busy, list, err, change, reset };
}

function Head(props: { title: string; sub: string; onClose: () => void }) {
  return (
    <View style={styles.top}>
      <Pressable
        onPress={props.onClose}
        style={styles.back}
        accessibilityLabel="إغلاق"
        hitSlop={6}
      >
        <Icon name="close" size={22} color={colors.text} />
      </Pressable>
      <View style={{ flex: 1 }}>
        <T bold style={{ fontSize: 18, color: colors.text }}>
          {props.title}
        </T>
        <T style={{ fontSize: 12, color: colors.muted }}>{props.sub}</T>
      </View>
    </View>
  );
}

function Step(props: { n: string; title: string; children: React.ReactNode }) {
  return (
    <View style={styles.card}>
      <View style={{ flexDirection: ROW, alignItems: "center", gap: 8 }}>
        <View style={styles.num}>
          <T bold style={{ color: colors.navy, fontSize: 12 }}>
            {props.n}
          </T>
        </View>
        <T bold style={{ color: colors.text, fontSize: 14 }}>
          {props.title}
        </T>
      </View>
      {props.children}
    </View>
  );
}

function Picked(props: {
  icon: IconName;
  title: string;
  sub?: string;
  onChange: () => void;
}) {
  return (
    <Pressable onPress={props.onChange} style={styles.picked}>
      <Icon name={props.icon} size={20} color={colors.navy} />
      <View style={{ flex: 1 }}>
        <T bold style={{ color: colors.text }}>
          {props.title}
        </T>
        {props.sub ? (
          <T style={{ color: colors.muted, fontSize: 11.5 }}>{props.sub}</T>
        ) : null}
      </View>
      <T style={{ color: colors.navy, fontSize: 12 }}>تغيير</T>
    </Pressable>
  );
}

function EntPicker(props: {
  s: ReturnType<typeof useSearch>;
  to: Ent | null;
  setTo: (e: Ent | null) => void;
  hint: string;
}) {
  const { s, to } = props;
  if (to)
    return (
      <Picked
        icon={to.school ? "school" : "bank"}
        title={to.n}
        sub={[to.num, to.path].filter(Boolean).join(" · ")}
        onChange={() => props.setTo(null)}
      />
    );
  return (
    <View style={{ gap: 6 }}>
      <TextInput
        style={styles.input}
        value={s.q}
        onChangeText={s.change}
        placeholder={props.hint}
        placeholderTextColor={colors.muted}
      />
      {s.busy ? (
        <ActivityIndicator color={colors.navy} style={{ marginTop: 6 }} />
      ) : null}
      {s.err ? <T style={{ color: colors.red }}>{s.err}</T> : null}
      {!s.busy && !s.err && s.q.trim().length >= 3 && !s.list.length ? (
        <T style={{ color: colors.muted }}>لا نتائج في EMIS</T>
      ) : null}
      {s.busy
        ? null
        : s.list.map((r) => (
            <Pressable
              key={String(r.id)}
              onPress={() => props.setTo(r)}
              style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}
            >
              <Icon
                name={r.school ? "school-outline" : "bank-outline"}
                size={19}
                color={colors.muted}
              />
              <View style={{ flex: 1 }}>
                <T style={{ color: colors.text }}>{r.n}</T>
                {r.path || r.num ? (
                  <T style={{ color: colors.muted, fontSize: 11.5 }}>
                    {[r.num, r.path].filter(Boolean).join(" · ")}
                  </T>
                ) : null}
              </View>
            </Pressable>
          ))}
    </View>
  );
}

function Chips<V extends string | number>(props: {
  items: { v: V; n: string }[];
  value: V | null;
  onPick: (v: V) => void;
}) {
  return (
    <View style={styles.chips}>
      {props.items.map((t) => {
        const on = props.value != null && String(props.value) === String(t.v);
        return (
          <Pressable
            key={String(t.v)}
            onPress={() => props.onPick(t.v)}
            style={[styles.chip, on && styles.chipOn]}
          >
            <T
              bold={on}
              style={{ color: on ? colors.navy : colors.text, fontSize: 13 }}
            >
              {t.n}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

function Loading(props: {
  loading: boolean;
  error: string;
  onRetry: () => void;
}) {
  if (props.loading)
    return <ActivityIndicator color={colors.navy} style={{ marginTop: 40 }} />;
  return (
    <View style={{ padding: 20, gap: 12, alignItems: "center" }}>
      <T style={{ color: colors.red, textAlign: "center" }}>{props.error}</T>
      <Pressable onPress={props.onRetry} style={styles.mainBtn}>
        <T bold style={{ color: "#fff" }}>
          إعادة المحاولة
        </T>
      </Pressable>
    </View>
  );
}

function Done(props: {
  title: string;
  lines?: string[];
  onClose: () => void;
  ok?: boolean;
}) {
  return (
    <ScrollView
      contentContainerStyle={{ padding: 24, gap: 14, alignItems: "center" }}
    >
      <Icon
        name={props.ok === false ? "alert-circle" : "check-circle"}
        size={54}
        color={props.ok === false ? colors.orange : colors.green}
      />
      <T bold style={{ fontSize: 16, color: colors.text, textAlign: "center" }}>
        {props.title}
      </T>
      {(props.lines || []).map((l, i) => (
        <T
          key={i}
          style={{ color: colors.muted, textAlign: "center", lineHeight: 21 }}
        >
          {l}
        </T>
      ))}
      <Pressable onPress={props.onClose} style={styles.mainBtn}>
        <T bold style={{ color: "#fff" }}>
          تم
        </T>
      </Pressable>
    </ScrollView>
  );
}

/* ———————————— نقل معلم أو موظف ———————————— */
export function XferStaffScreen(p: Props) {
  const ask = useXfer(p);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [teachers, setTeachers] = useState<Opt[]>([]);
  const [types, setTypes] = useState<Opt[]>([]);
  const [type, setType] = useState<Opt | null>(null);
  const [emp, setEmp] = useState<Opt | null>(null);
  const [to, setTo] = useState<Ent | null>(null);
  const [end, setEnd] = useState("");
  const [tq, setTq] = useState("");
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState("");
  const search = useSearch((q, cb) =>
    ask({ op: "search", q }, (m) => cb(m.list || [], m.ok ? "" : m.error)),
  );

  const init = () => {
    setLoading(true);
    setError("");
    ask({ op: "init" }, (m) => {
      setLoading(false);
      if (!m.ok) return setError(m.error || NO_REPLY);
      setTeachers(m.teachers || []);
      const ts: Opt[] =
        m.types && m.types.length ? m.types : [{ v: 1, n: "نقل" }];
      setTypes(ts);
      setType(ts.find((t) => String(t.v) === "1") || ts[0]);
    });
  };
  useEffect(() => {
    if (!p.visible) return;
    setEmp(null);
    setTo(null);
    setEnd("");
    setTq("");
    setDone("");
    setSaving(false);
    search.reset();
    init();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.visible]);

  const list = useMemo(() => {
    const k = norm(tq);
    return k ? teachers.filter((t) => norm(t.n).includes(k)) : teachers;
  }, [teachers, tq]);
  const needEnd = !!type && String(type.v) !== "1";
  const endOk =
    !needEnd || (/^\d{4}-\d{2}-\d{2}$/.test(end) && end > ymd(new Date()));
  const ready = !!(emp && to && type && endOk);
  const now = new Date();
  const yearEnd = `${now.getMonth() >= 6 ? now.getFullYear() + 1 : now.getFullYear()}-06-30`;
  const plus = (m: number) =>
    ymd(new Date(now.getFullYear(), now.getMonth() + m, now.getDate()));

  const save = () => {
    if (!emp || !to || !type) return;
    Alert.alert(
      "نقل في EMIS",
      `${type.n}: «${emp.n}»\nإلى: ${to.n}${to.num ? ` (${to.num})` : ""}${needEnd ? `\nتاريخ الانتهاء: ${end}` : ""}\n\nيُسجَّل في EMIS مباشرة ويظهر في «الصادر» بانتظار قبول الجهة الأخرى.`,
      [
        { text: "رجوع", style: "cancel" },
        {
          text: "حفظ في EMIS",
          onPress: () => {
            setSaving(true);
            setError("");
            ask(
              {
                op: "saveStaff",
                emp: emp.v,
                to: to.id,
                type: type.v,
                end: needEnd ? end : "",
              },
              (m) => {
                setSaving(false);
                if (!m.ok) return setError(m.error || "لم يُحفظ");
                setDone(`سُجِّل ${type.n} «${emp.n}» إلى ${to.n}`);
                p.onSaved();
              },
              "لم يصل ردّ من EMIS — تحقق من «الصادر» قبل أن تعيد المحاولة",
            );
          },
        },
      ],
    );
  };

  return (
    <Modal visible={p.visible} animationType="slide" onRequestClose={p.onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
        <Head
          title="نقل معلم أو موظف"
          sub="المعلمون والجهات من EMIS، والحفظ في EMIS مباشرة"
          onClose={p.onClose}
        />
        {done ? (
          <Done
            title={done}
            lines={[
              "يظهر الآن في «الصادر» بانتظار قبول الجهة الأخرى.",
              "يمكنك إضافة مرفق من «تفاصيل النقل» في EMIS.",
            ]}
            onClose={p.onClose}
          />
        ) : loading || (error && !teachers.length) ? (
          <Loading loading={loading} error={error} onRetry={init} />
        ) : (
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{
              paddingHorizontal: 16,
              paddingBottom: 40,
              gap: 12,
            }}
          >
            <Step n="١" title="تصنيف النقل">
              <Chips
                items={types}
                value={type ? type.v : null}
                onPick={(v) =>
                  setType(types.find((t) => String(t.v) === String(v)) || null)
                }
              />
            </Step>
            <Step n="٢" title="المعلم أو الموظف">
              {emp ? (
                <Picked
                  icon="account-tie"
                  title={emp.n}
                  onChange={() => setEmp(null)}
                />
              ) : (
                <View style={{ gap: 6 }}>
                  <TextInput
                    style={styles.input}
                    value={tq}
                    onChangeText={setTq}
                    placeholder={`ابحث بين ${teachers.length} اسماً`}
                    placeholderTextColor={colors.muted}
                  />
                  {list.slice(0, 60).map((t) => (
                    <Pressable
                      key={String(t.v)}
                      onPress={() => setEmp(t)}
                      style={({ pressed }) => [
                        styles.row,
                        pressed && { opacity: 0.7 },
                      ]}
                    >
                      <Icon
                        name="account-outline"
                        size={19}
                        color={colors.muted}
                      />
                      <T style={{ flex: 1, color: colors.text }}>{t.n}</T>
                    </Pressable>
                  ))}
                  {list.length > 60 ? (
                    <T style={{ color: colors.muted, fontSize: 12 }}>
                      اكتب جزءاً من الاسم لترى البقية
                    </T>
                  ) : null}
                </View>
              )}
            </Step>
            {needEnd ? (
              <Step n="٣" title="تاريخ الانتهاء">
                <Chips
                  items={[
                    { v: plus(1), n: "بعد شهر" },
                    { v: plus(3), n: "بعد 3 أشهر" },
                    { v: yearEnd, n: "نهاية العام الدراسي" },
                  ]}
                  value={end || null}
                  onPick={(v) => setEnd(String(v))}
                />
                <TextInput
                  style={styles.input}
                  value={end}
                  onChangeText={setEnd}
                  placeholder="أو اكتبه: 2027-06-30"
                  placeholderTextColor={colors.muted}
                  keyboardType="numbers-and-punctuation"
                />
                {end && !endOk ? (
                  <T style={{ color: colors.red, fontSize: 12 }}>
                    اكتب التاريخ بالشكل 2027-06-30 وبعد اليوم
                  </T>
                ) : null}
              </Step>
            ) : null}
            <Step n={needEnd ? "٤" : "٣"} title="الجهة المنقول إليها">
              <EntPicker
                s={search}
                to={to}
                setTo={setTo}
                hint="3 أحرف أو أكثر من اسم المدرسة أو الجهة أو رقمها الإحصائي"
              />
            </Step>
            {error ? <T style={{ color: colors.red }}>{error}</T> : null}
            <Pressable
              onPress={save}
              disabled={!ready || saving}
              style={[styles.mainBtn, (!ready || saving) && { opacity: 0.45 }]}
            >
              {saving ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Icon name="swap-horizontal" size={20} color="#fff" />
              )}
              <T bold style={{ color: "#fff", fontSize: 15 }}>
                حفظ في EMIS
              </T>
            </Pressable>
            <T
              style={{
                color: colors.muted,
                fontSize: 11.5,
                textAlign: "center",
              }}
            >
              بلا مرفقات، كما يسمح نموذج EMIS.
            </T>
          </ScrollView>
        )}
      </SafeAreaView>
    </Modal>
  );
}

/* ———————————— نقل طالب ———————————— */
type Stage = Opt & { o?: number };
type Stu = Opt & { g?: number };
export function XferStuScreen(p: Props) {
  const ask = useXfer(p);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [stages, setStages] = useState<Stage[]>([]);
  const [gdo, setGdo] = useState<number | string | null>(null);
  const [stage, setStage] = useState<Stage | null>(null);
  const [stuLoading, setStuLoading] = useState(false);
  const [stus, setStus] = useState<Stu[]>([]);
  const [sel, setSel] = useState<Stu[]>([]);
  const [sq, setSq] = useState("");
  const [ext, setExt] = useState(false);
  const [to, setTo] = useState<Ent | null>(null);
  const [saving, setSaving] = useState("");
  const [result, setResult] = useState<{
    title: string;
    lines: string[];
    ok: boolean;
  } | null>(null);
  const ctx = useRef({ stage, sel, gdo, ext });
  ctx.current = { stage, sel, gdo, ext };
  const search = useSearch((q, cb) => {
    const c = ctx.current;
    ask(
      {
        op: "stuSearch",
        q,
        ext: c.ext,
        gdo: c.gdo,
        order: c.stage?.o ?? "",
        gender: c.sel[0]?.g ?? 1,
      },
      (m) => cb(m.list || [], m.ok ? "" : m.error),
    );
  });

  const init = () => {
    setLoading(true);
    setError("");
    ask({ op: "stuInit" }, (m) => {
      setLoading(false);
      if (!m.ok) return setError(m.error || NO_REPLY);
      setStages(m.stages || []);
      setGdo(m.gdo ?? null);
    });
  };
  useEffect(() => {
    if (!p.visible) return;
    setStage(null);
    setStus([]);
    setSel([]);
    setSq("");
    setExt(false);
    setTo(null);
    setSaving("");
    setResult(null);
    search.reset();
    init();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.visible]);

  const pickStage = (s: Stage) => {
    setStage(s);
    setSel([]);
    setStus([]);
    setTo(null);
    search.reset();
    setStuLoading(true);
    ask({ op: "stuList", stage: s.v }, (m) => {
      setStuLoading(false);
      if (!m.ok) return setError(m.error || NO_REPLY);
      setError("");
      setStus(m.list || []);
    });
  };
  const list = useMemo(() => {
    const k = norm(sq);
    return k ? stus.filter((t) => norm(t.n).includes(k)) : stus;
  }, [stus, sq]);
  const toggle = (s: Stu) =>
    setSel((x) =>
      x.some((y) => y.v === s.v) ? x.filter((y) => y.v !== s.v) : [...x, s],
    );
  const ready = !!(stage && sel.length && to);

  const save = () => {
    if (!stage || !to || !sel.length) return;
    const names =
      sel
        .slice(0, 8)
        .map((s) => "• " + s.n)
        .join("\n") + (sel.length > 8 ? `\n… و${sel.length - 8} غيرهم` : "");
    Alert.alert(
      "نقل في EMIS",
      `نقل ${sel.length === 1 ? "الطالب" : `${sel.length} طلاب`} (${stage.n}):\n${names}\n\nإلى: ${to.n}${to.num ? ` (${to.num})` : ""} — نقل ${ext ? "خارجي" : "داخلي"}\n\nيُسجَّل في EMIS مباشرة ويظهر في «الصادر» حتى تسحبه المدرسة الأخرى.`,
      [
        { text: "رجوع", style: "cancel" },
        {
          text: "حفظ في EMIS",
          onPress: () => {
            const ids = sel.map((s) => s.v);
            const nameOf = (id: unknown) =>
              sel.find((s) => String(s.v) === String(id))?.n || String(id);
            setSaving(`0 من ${ids.length}`);
            setError("");
            ask(
              { op: "saveStu", to: to.id, ids },
              (m) => {
                if (m.progress) return setSaving(`${m.done} من ${m.total}`);
                setSaving("");
                if (!m.ok) return setError(m.error || "لم يُحفظ");
                const done: unknown[] = m.done || [];
                const failed: { id: unknown; e: string }[] = m.failed || [];
                const left: unknown[] = m.left || [];
                if (done.length) p.onSaved();
                setResult({
                  ok: !failed.length && !left.length,
                  title: done.length
                    ? `نُقل ${done.length === 1 ? `«${nameOf(done[0])}»` : `${done.length} طلاب`} إلى ${to.n}`
                    : "لم يُنقل أحد",
                  lines: [
                    ...failed.map((f) => `لم يُنقل «${nameOf(f.id)}»: ${f.e}`),
                    ...(left.length
                      ? [`لم يُرسل بعد: ${left.map(nameOf).join("، ")}`]
                      : []),
                    ...(done.length
                      ? [
                          "يظهر في «الصادر» حتى تسحبه المدرسة الأخرى. يمكنك إضافة مرفق من «تفاصيل النقل» في EMIS.",
                        ]
                      : []),
                  ],
                });
              },
              "لم يصل ردّ من EMIS — تحقق من «الصادر» قبل أن تعيد المحاولة",
            );
          },
        },
      ],
    );
  };

  return (
    <Modal visible={p.visible} animationType="slide" onRequestClose={p.onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
        <Head
          title="نقل طالب"
          sub="الطلاب والمدارس من EMIS، والحفظ في EMIS مباشرة"
          onClose={p.onClose}
        />
        {result ? (
          <Done
            title={result.title}
            lines={result.lines}
            ok={result.ok}
            onClose={p.onClose}
          />
        ) : loading || (error && !stages.length) ? (
          <Loading loading={loading} error={error} onRetry={init} />
        ) : (
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{
              paddingHorizontal: 16,
              paddingBottom: 40,
              gap: 12,
            }}
          >
            <Step n="١" title="الصف الدراسي">
              <Chips
                items={stages}
                value={stage ? stage.v : null}
                onPick={(v) => {
                  const s = stages.find((x) => String(x.v) === String(v));
                  if (s) pickStage(s);
                }}
              />
            </Step>
            {stage ? (
              <Step
                n="٢"
                title={sel.length ? `الطلاب (اخترت ${sel.length})` : "الطلاب"}
              >
                {sel.length ? (
                  <View style={styles.chips}>
                    {sel.map((s) => (
                      <Pressable
                        key={String(s.v)}
                        onPress={() => toggle(s)}
                        style={[
                          styles.chip,
                          styles.chipOn,
                          { flexDirection: ROW, alignItems: "center", gap: 4 },
                        ]}
                      >
                        <T style={{ color: colors.navy, fontSize: 12.5 }}>
                          {s.n}
                        </T>
                        <Icon name="close" size={14} color={colors.navy} />
                      </Pressable>
                    ))}
                  </View>
                ) : null}
                {stuLoading ? (
                  <ActivityIndicator color={colors.navy} />
                ) : (
                  <View style={{ gap: 6 }}>
                    <TextInput
                      style={styles.input}
                      value={sq}
                      onChangeText={setSq}
                      placeholder={`ابحث بين ${stus.length} طالباً`}
                      placeholderTextColor={colors.muted}
                    />
                    {list.slice(0, 50).map((s) => {
                      const on = sel.some((y) => y.v === s.v);
                      return (
                        <Pressable
                          key={String(s.v)}
                          onPress={() => toggle(s)}
                          style={({ pressed }) => [
                            styles.row,
                            on && { backgroundColor: colors.indigoSoft },
                            pressed && { opacity: 0.7 },
                          ]}
                        >
                          <Icon
                            name={
                              on ? "checkbox-marked" : "checkbox-blank-outline"
                            }
                            size={20}
                            color={on ? colors.navy : colors.muted}
                          />
                          <T style={{ flex: 1, color: colors.text }}>{s.n}</T>
                        </Pressable>
                      );
                    })}
                    {list.length > 50 ? (
                      <T style={{ color: colors.muted, fontSize: 12 }}>
                        اكتب جزءاً من الاسم لترى البقية
                      </T>
                    ) : null}
                  </View>
                )}
              </Step>
            ) : null}
            {stage && sel.length ? (
              <>
                <Step n="٣" title="نوع النقل">
                  <Chips
                    items={[
                      { v: "in", n: "داخلي (نفس المديرية)" },
                      { v: "ex", n: "خارجي (مديرية أخرى)" },
                    ]}
                    value={ext ? "ex" : "in"}
                    onPick={(v) => {
                      setExt(v === "ex");
                      setTo(null);
                      search.reset();
                    }}
                  />
                </Step>
                <Step n="٤" title="المدرسة المنقول إليها">
                  <EntPicker
                    s={search}
                    to={to}
                    setTo={setTo}
                    hint="3 أحرف أو أكثر من اسم المدرسة أو رقمها الإحصائي"
                  />
                  {!ext ? (
                    <T style={{ color: colors.muted, fontSize: 11.5 }}>
                      تظهر المدارس التي فيها {stage.n} وتناسب جنس الطالب، كما في
                      EMIS.
                    </T>
                  ) : null}
                </Step>
              </>
            ) : null}
            {error ? <T style={{ color: colors.red }}>{error}</T> : null}
            {stage && sel.length ? (
              <Pressable
                onPress={save}
                disabled={!ready || !!saving}
                style={[
                  styles.mainBtn,
                  (!ready || !!saving) && { opacity: 0.45 },
                ]}
              >
                {saving ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Icon name="swap-horizontal" size={20} color="#fff" />
                )}
                <T bold style={{ color: "#fff", fontSize: 15 }}>
                  {saving ? `جارٍ الحفظ… ${saving}` : "حفظ في EMIS"}
                </T>
              </Pressable>
            ) : null}
          </ScrollView>
        )}
      </SafeAreaView>
    </Modal>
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
    card: {
      backgroundColor: colors.card,
      borderRadius: 18,
      padding: 14,
      gap: 10,
    },
    num: {
      width: 24,
      height: 24,
      borderRadius: 12,
      backgroundColor: colors.indigoSoft,
      alignItems: "center",
      justifyContent: "center",
    },
    chips: { flexDirection: ROW, flexWrap: "wrap", gap: 8 },
    chip: {
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 12,
      backgroundColor: colors.bg,
      borderWidth: 1,
      borderColor: colors.border,
    },
    chipOn: { backgroundColor: colors.indigoSoft, borderColor: colors.navy },
    input: {
      backgroundColor: colors.bg,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 10,
      color: colors.text,
      textAlign: "right",
      fontSize: 14,
    },
    picked: {
      flexDirection: ROW,
      alignItems: "center",
      gap: 10,
      backgroundColor: colors.indigoSoft,
      borderRadius: 12,
      padding: 12,
    },
    row: {
      flexDirection: ROW,
      alignItems: "center",
      gap: 10,
      backgroundColor: colors.bg,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 11,
    },
    mainBtn: {
      flexDirection: ROW,
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      backgroundColor: colors.navy,
      borderRadius: 14,
      paddingVertical: 14,
      paddingHorizontal: 20,
    },
  }),
);
