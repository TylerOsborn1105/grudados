import type { ReactNode } from 'react';
import { ActivityIndicator, Platform, Pressable, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { colors, fonts, radius } from '@/theme';

export const T = ({ children, style, ...rest }: { children: ReactNode; style?: StyleProp<TextStyle>; numberOfLines?: number; selectable?: boolean }) => (
  <Text {...rest} style={[{ fontFamily: fonts.body, color: colors.text, fontSize: 16, lineHeight: 22 }, style]}>{children}</Text>
);

/** Serif headline. */
export const H = ({ children, size = 28, style }: { children: ReactNode; size?: number; style?: StyleProp<TextStyle> }) => (
  <Text style={[{ fontFamily: fonts.display, color: colors.text, fontSize: size, lineHeight: Math.round(size * 1.15), fontWeight: '700' }, style]}>{children}</Text>
);

const web = (o: object) => (Platform.OS === 'web' ? o : {});

export function Button({ label, onPress, kind = 'primary', busy, disabled, style }: {
  label: string; onPress: () => void; kind?: 'primary' | 'ghost' | 'soft' | 'wa'; busy?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const bg = kind === 'primary' ? colors.accent : kind === 'wa' ? colors.wa : kind === 'soft' ? colors.accentSoft : 'transparent';
  const fg = kind === 'primary' || kind === 'wa' ? colors.accentInk : kind === 'soft' ? colors.accent : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled || busy}
      style={({ pressed }) => [{
        backgroundColor: bg, borderRadius: radius.pill, paddingVertical: 15, paddingHorizontal: 22, alignItems: 'center',
        opacity: disabled ? 0.45 : pressed ? 0.85 : 1, borderWidth: kind === 'ghost' ? 1 : 0, borderColor: colors.line,
      }, kind === 'primary' && !disabled ? web({ boxShadow: `0 6px 18px ${colors.accent}40` }) : null, style]}
    >
      {busy ? <ActivityIndicator color={fg} /> : <T style={{ color: fg, fontWeight: '700', fontSize: 17 }}>{label}</T>}
    </Pressable>
  );
}

export function Chip({ label, onPress, active }: { label: string; onPress: () => void; active?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        paddingVertical: 10, paddingHorizontal: 14, borderRadius: radius.pill, borderWidth: 1,
        borderColor: active ? colors.accent : colors.line, backgroundColor: active ? colors.accent : pressed ? colors.surfaceHigh : colors.surface,
      })}
    >
      <T style={{ color: active ? colors.accentInk : colors.text, fontSize: 15, fontWeight: active ? '700' : '500' }}>{label}</T>
    </Pressable>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ backgroundColor: colors.surface, borderRadius: radius.card, padding: 18, borderWidth: 1, borderColor: colors.line }, web({ boxShadow: '0 2px 10px rgba(42,27,31,0.06)' }), style]}>
      {children}
    </View>
  );
}

/** The two overlapping hearts used as the mark. */
export function Mark({ size = 44 }: { size?: number }) {
  return (
    <View style={{ width: size * 1.5, height: size, flexDirection: 'row' }}>
      <T style={{ fontSize: size, lineHeight: size * 1.1, color: colors.accent }}>♥</T>
      <T style={{ fontSize: size, lineHeight: size * 1.1, color: colors.gold, marginLeft: -size * 0.42 }}>♥</T>
    </View>
  );
}

export const Muted = ({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) => (
  <T style={[{ color: colors.muted, fontSize: 14, lineHeight: 20 }, style]}>{children}</T>
);
