/* (v8.52) اختيار شكل اسم الطالب: ثلاثي / رباعي / رباعي مع اللقب — اختيار واحد لكل الاستمارات والكشوف */
import { Pressable, StyleSheet, View } from 'react-native';

import { NAME_MODES, type NameMode } from './roster';
import { colors, ROW, themed } from './theme';
import { T } from './ui';

export function NameModePicker({ value, onChange, note = true }: { value: NameMode; onChange: (m: NameMode) => void; note?: boolean }) {
  return (
    <View style={{ gap: 6 }}>
      <T bold style={{ fontSize: 13 }}>اسم الطالب</T>
      <View style={styles.row}>
        {NAME_MODES.map(m => {
          const on = value === m.k;
          return (
            <Pressable key={m.k} onPress={() => onChange(m.k)} style={[styles.chip, on && styles.chipOn]}>
              <T bold style={{ fontSize: 12.5, textAlign: 'center', color: on ? '#fff' : colors.navy }}>{m.label}</T>
            </Pressable>
          );
        })}
      </View>
      {note ? <T style={{ fontSize: 10.5, color: colors.muted }}>اختيار واحد يُطبَّق على كل الاستمارات والكشوف.</T> : null}
    </View>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    row: { flexDirection: ROW, gap: 6 },
    chip: { flex: 1, paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.bg },
    chipOn: { backgroundColor: colors.navy, borderColor: colors.navy },
  }),
);
