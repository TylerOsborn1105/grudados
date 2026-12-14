import type { ReactNode } from 'react';
import { ActivityIndicator, Platform, Pressable, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { router, usePathname } from 'expo-router';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { colors, fonts, radius, ribbon } from '@/theme';
import { Icon, type IconName } from './Icon';

export { Icon, type IconName };

export const T = ({ children, style, ...rest }: { children: ReactNode; style?: StyleProp<TextStyle>; numberOfLines?: number; selectable?: boolean }) => (
  <Text {...rest} style={[{ fontFamily: fonts.body, color: colors.text, fontSize: 16, lineHeight: 23 }, style]}>{children}</Text>
);

/** Display headline. Unbounded runs wide, so sizes are scaled down and kept at medium weight. */
export const H = ({ children, size = 28, style }: { children: ReactNode; size?: number; style?: StyleProp<TextStyle> }) => {
  const fs = Math.round(size * 0.8);
  return <Text style={[{ fontFamily: fonts.display, color: colors.text, fontSize: fs, lineHeight: Math.round(fs * 1.3), fontWeight: '500', letterSpacing: -0.3 }, style]}>{children}</Text>;
};

/** Small caps label above a section. */
export const Over = ({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) => (
  <T style={[{ color: colors.muted, fontSize: 11.5, lineHeight: 16, letterSpacing: 1.4, textTransform: 'uppercase', fontWeight: '700' }, style]}>{children}</T>
);

const web = (o: object) => (Platform.OS === 'web' ? o : {});

/** A tiny buzz on tap where the phone allows it (Android Chrome; iPhone ignores it). */
export const tick = () => { if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate?.(8); };

export function Button({ label, onPress, kind = 'primary', busy, disabled, style, icon }: {
  label: string; onPress: () => void; kind?: 'primary' | 'ghost' | 'soft' | 'wa'; busy?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>; icon?: IconName;
}) {
  const bg = kind === 'primary' ? colors.cta : kind === 'wa' ? colors.wa : kind === 'soft' ? colors.accentSoft : 'transparent';
  const fg = kind === 'primary' ? colors.ctaInk : kind === 'wa' ? '#0B3B1E' : kind === 'soft' ? (colors.night ? colors.text : colors.accent) : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => { tick(); onPress(); }}
      disabled={disabled || busy}
      style={({ pressed }) => [{
        minHeight: 52, backgroundColor: bg, borderRadius: radius.button, paddingVertical: 15, paddingHorizontal: 22, alignItems: 'center', justifyContent: 'center',
        flexDirection: 'row', gap: 8, opacity: disabled ? 0.35 : pressed ? 0.85 : 1, borderWidth: kind === 'ghost' ? 1 : 0, borderColor: colors.hair,
      }, style]}
    >
      {busy ? <ActivityIndicator color={fg} /> : (
        <>
          {icon && <Icon name={icon} size={18} color={fg} />}
          <T style={{ color: fg, fontWeight: '600', fontSize: 16, letterSpacing: 0.1 }}>{label}</T>
        </>
      )}
    </Pressable>
  );
}

export function Chip({ label, onPress, active, icon }: { label: string; onPress: () => void; active?: boolean; icon?: IconName }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 44, justifyContent: 'center', paddingVertical: 9, paddingHorizontal: 14, borderRadius: 10, borderWidth: 1,
        borderColor: active ? colors.cta : colors.hair, backgroundColor: active ? colors.cta : pressed ? colors.surfaceHigh : 'transparent',
      })}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        {icon && <Icon name={icon} size={14} color={active ? colors.ctaInk : colors.muted} />}
        <T style={{ color: active ? colors.ctaInk : colors.text, fontSize: 15, fontWeight: active ? '600' : '400' }}>{label}</T>
      </View>
    </Pressable>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ backgroundColor: colors.surface, borderRadius: radius.card, padding: 20, borderWidth: 1, borderColor: colors.hair }, style]}>
      {children}
    </View>
  );
}

/** A list row: line icon, title, one line of detail, chevron. Rows sit in a Card with hairlines between. */
export function Row({ icon, title, detail, onPress, tag, last }: { icon: IconName; title: string; detail?: string; onPress: () => void; tag?: string; last?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress}
      style={({ pressed }) => ({ minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 15, borderBottomWidth: last ? 0 : 1, borderColor: colors.hair, opacity: pressed ? 0.6 : 1 })}>
      <Icon name={icon} size={20} color={colors.accent} />
      <View style={{ flex: 1, gap: 1 }}>
        <T style={{ fontWeight: '600', fontSize: 15.5 }}>{title}</T>
        {detail ? <T style={{ color: colors.muted, fontSize: 13.5, lineHeight: 19 }} numberOfLines={1}>{detail}</T> : null}
      </View>
      {tag ? <T style={{ color: colors.muted, fontSize: 11, letterSpacing: 1, fontWeight: '700' }}>{tag}</T> : null}
      <Icon name="chevron" size={18} color={colors.muted} />
    </Pressable>
  );
}

/** Stripe-style ribbon of sunset light, angled across the top of a screen. Purely decorative. */
export function Ribbon({ height = 260 }: { height?: number }) {
  if (Platform.OS !== 'web') return null;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: height * 1.6, overflow: 'hidden' }}>
      {/* Drifts with transform only (compositor, cheap on low-end Android); the band is wider than the screen so it can slide. */}
      <View style={[{ position: 'absolute', top: -height * 0.75, left: 0, width: '135%', height },
        web({ backgroundImage: ribbon(), animation: 'grDrift 16s ease-in-out infinite alternate', transform: 'skewY(12deg)', transformOrigin: 'top left', willChange: 'transform', opacity: colors.night ? 0.92 : 1 })]} />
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
  { href: '/', label: 'Hoje', icon: 'sun' },
  { href: '/encontro', label: 'Encontro', icon: 'wine' },
  { href: '/nos', label: 'Nós', icon: 'heart' },
] as const;

/** Bottom bar: Hoje, Encontro, Nós. */
export function TabBar() {
  const path = usePathname();
  return (
    <View style={[{ flexDirection: 'row', backgroundColor: colors.bg, borderTopWidth: 1, borderColor: colors.hair, paddingTop: 8, paddingBottom: 10 }, web({ paddingBottom: 'max(10px, env(safe-area-inset-bottom))' })]}>
      {TABS.map((t) => {
        const on = path === t.href;
        return (
          <Pressable key={t.href} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => { if (!on) router.navigate(t.href); }}
            style={{ flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', gap: 3, paddingVertical: 2 }}>
            <Icon name={t.icon} size={21} color={on ? colors.text : colors.muted} stroke={on ? 2 : 1.6} />
            <T style={{ fontSize: 11.5, lineHeight: 15, fontWeight: on ? '700' : '500', color: on ? colors.text : colors.muted }}>{t.label}</T>
          </Pressable>
        );
      })}
    </View>
  );
}
