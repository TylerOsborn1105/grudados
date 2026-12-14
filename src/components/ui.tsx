import type { ReactNode } from 'react';
import { ActivityIndicator, Platform, Pressable, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { router, usePathname } from 'expo-router';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { colors, fonts, radius, sunset } from '@/theme';

export const T = ({ children, style, ...rest }: { children: ReactNode; style?: StyleProp<TextStyle>; numberOfLines?: number; selectable?: boolean }) => (
  <Text {...rest} style={[{ fontFamily: fonts.body, color: colors.text, fontSize: 16, lineHeight: 22 }, style]}>{children}</Text>
);

/** Wide display headline (Unbounded runs wide, so sizes are scaled down a notch). */
export const H = ({ children, size = 28, style }: { children: ReactNode; size?: number; style?: StyleProp<TextStyle> }) => {
  const fs = Math.round(size * 0.82);
  return <Text style={[{ fontFamily: fonts.display, color: colors.text, fontSize: fs, lineHeight: Math.round(fs * 1.28), fontWeight: '700', letterSpacing: -0.2 }, style]}>{children}</Text>;
};

const web = (o: object) => (Platform.OS === 'web' ? o : {});

export function Button({ label, onPress, kind = 'primary', busy, disabled, style }: {
  label: string; onPress: () => void; kind?: 'primary' | 'ghost' | 'soft' | 'wa'; busy?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const bg = kind === 'primary' ? colors.accent : kind === 'wa' ? colors.wa : kind === 'soft' ? colors.accentSoft : 'transparent';
  const fg = kind === 'primary' ? colors.accentInk : kind === 'wa' ? '#0B3B1E' : kind === 'soft' ? (colors.night ? colors.text : colors.accent) : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled || busy}
      style={({ pressed }) => [{
        backgroundColor: bg, borderRadius: radius.pill, paddingVertical: 15, paddingHorizontal: 22, alignItems: 'center',
        opacity: disabled ? 0.45 : pressed ? 0.85 : 1, borderWidth: kind === 'ghost' ? 1 : 0, borderColor: colors.line,
      }, kind === 'primary' ? web({ backgroundImage: sunset(), boxShadow: disabled ? 'none' : `0 8px 22px ${colors.pink}45` }) : null, style]}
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
      style={({ pressed }) => [{
        paddingVertical: 10, paddingHorizontal: 14, borderRadius: radius.pill, borderWidth: 1,
        borderColor: active ? colors.sun : colors.line, backgroundColor: active ? colors.sun : pressed ? colors.surfaceHigh : colors.surface,
      }, active ? web({ backgroundImage: sunset() }) : null]}
    >
      <T style={{ color: active ? colors.accentInk : colors.text, fontSize: 15, fontWeight: active ? '700' : '500' }}>{label}</T>
    </Pressable>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ backgroundColor: colors.surface, borderRadius: radius.card, padding: 18, borderWidth: 1, borderColor: colors.line }, web({ boxShadow: colors.night ? 'none' : '0 4px 16px rgba(42,14,54,0.07)' }), style]}>
      {children}
    </View>
  );
}

/** The mark: one heart in the sunset gradient. */
export function Mark({ size = 44 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs>
        <LinearGradient id="mark" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={colors.sun} />
          <Stop offset="1" stopColor={colors.pink} />
        </LinearGradient>
      </Defs>
      <Path fill="url(#mark)" d="M50 88 C47 85.5 12 62 8 38 C5 20 17 10 29.5 10 C39 10 46 15.5 50 23 C54 15.5 61 10 70.5 10 C83 10 95 20 92 38 C88 62 53 85.5 50 88 Z" />
    </Svg>
  );
}

export const Muted = ({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) => (
  <T style={[{ color: colors.muted, fontSize: 14, lineHeight: 20 }, style]}>{children}</T>
);

const TABS = [
  { href: '/', label: 'Hoje', icon: '☀︎' },
  { href: '/encontro', label: 'Encontro', icon: '🕯️' },
  { href: '/nos', label: 'Nós', icon: '♥' },
] as const;

/** Bottom bar: Hoje, Encontro, Nós. */
export function TabBar() {
  const path = usePathname();
  return (
    <View style={[{ flexDirection: 'row', backgroundColor: colors.surface, borderTopWidth: 1, borderColor: colors.line, paddingTop: 8, paddingBottom: 10 }, web({ paddingBottom: 'max(10px, env(safe-area-inset-bottom))' })]}>
      {TABS.map((t) => {
        const on = path === t.href;
        return (
          <Pressable key={t.href} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => { if (!on) router.navigate(t.href); }}
            style={{ flex: 1, alignItems: 'center', gap: 2, paddingVertical: 2 }}>
            <T style={{ fontSize: 20, lineHeight: 24, color: on ? colors.accent : colors.muted }}>{t.icon}</T>
            <T style={{ fontSize: 12, lineHeight: 16, fontWeight: on ? '700' : '500', color: on ? colors.accent : colors.muted }}>{t.label}</T>
          </Pressable>
        );
      })}
    </View>
  );
}
