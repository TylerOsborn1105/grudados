import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Image, Platform, Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { isError, setPhoto } from '@/lib/api';
import { pickPhoto } from '@/lib/photo';
import { useApp } from '@/lib/state';
import { track } from '@/lib/track';
import { colors, fonts } from '@/theme';
import { Icon } from './Icon';
import { T } from './ui';

const web = (o: object) => (Platform.OS === 'web' ? o : {});

function Face({ uri, name, size, dashed, tone }: { uri?: string | null; name: string; size: number; dashed?: boolean; tone: 'sun' | 'plum' }) {
  const ring = { width: size, height: size, borderRadius: size / 2, borderWidth: 3, borderColor: colors.bg, overflow: 'hidden' as const };
  if (uri) return <View style={ring}><Image source={{ uri }} style={{ width: '100%', height: '100%' }} accessibilityLabel={name} /></View>;
  if (dashed) {
    return (
      <View style={[ring, { borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.muted, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }]}>
        <T style={{ color: colors.muted, fontSize: size * 0.38, lineHeight: size * 0.5, fontWeight: '600' }}>?</T>
      </View>
    );
  }
  const bg = tone === 'sun' ? `linear-gradient(135deg, ${colors.sun}, ${colors.pink})` : 'linear-gradient(135deg, #55286A, #2A0E36)';
  return (
    <View style={[ring, { alignItems: 'center', justifyContent: 'center', backgroundColor: tone === 'sun' ? colors.sun : '#3D1A4D' }, web({ backgroundImage: bg })]}>
      <T style={{ color: tone === 'sun' ? '#2A0E36' : '#FFF3EA', fontFamily: fonts.display, fontSize: size * 0.36, lineHeight: size * 0.46, fontWeight: '500' }}>
        {(name.trim()[0] || '?').toUpperCase()}
      </T>
    </View>
  );
}

/** Two faces stuck together: you (tap to add your photo) and your partner. */
export function Avatars({ size = 48 }: { size?: number }) {
  const { state, photos, setPhotos } = useApp();
  const c = state.couple;
  const me = state.me?.name || 'Você';
  const add = async () => {
    const url = await pickPhoto();
    if (!url) return;
    track('photo_set');
    const r = await setPhoto(url);
    if (!isError(r)) setPhotos(r);
  };
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <Pressable onPress={add} accessibilityRole="button" accessibilityLabel={photos.me ? 'Trocar sua foto' : 'Adicionar sua foto'} style={{ zIndex: 1 }}>
        <Face uri={photos.me} name={me} size={size} tone="sun" />
        {!photos.me && (
          <View style={{ position: 'absolute', right: -2, bottom: -2, width: 20, height: 20, borderRadius: 10, backgroundColor: colors.cta, borderWidth: 2, borderColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
            <T style={{ color: colors.ctaInk, fontSize: 13, lineHeight: 15, fontWeight: '700' }}>+</T>
          </View>
        )}
      </Pressable>
      <View style={{ marginLeft: -size * 0.3 }}>
        <Face uri={photos.partner} name={c?.partnerName || '?'} size={size} tone="plum" dashed={!c?.paired} />
      </View>
    </View>
  );
}

/**
 * The couple's sun: it rises a little every day both answer, and is fully up at 30 days.
 * A shared thing to keep alive, without a mascot.
 */
export function Sun({ streak }: { streak: number }) {
  const W = 320, H = 96, horizon = 78, r = 22;
  // Day one already peeks over the horizon; 30 days is fully up.
  const rise = 0.18 + 0.82 * (Math.min(streak, 30) / 30);
  const cy = horizon + r * 0.55 - rise * (horizon - r - 10 + r * 0.55);
  const y = useState(() => new Animated.Value(0))[0];
  useEffect(() => {
    Animated.timing(y, { toValue: 1, duration: 1400, delay: 300, useNativeDriver: Platform.OS !== 'web' }).start();
  }, [y]);
  const ty = y.interpolate({ inputRange: [0, 1], outputRange: [horizon + r + 16 - cy, 0] });
  const rays = streak >= 7;
  return (
    <View style={{ width: W, height: H, alignSelf: 'center' }}>
      <Svg width={W} height={H} style={{ position: 'absolute' }}>
        <Defs>
          <RadialGradient id="sky" cx={W / 2} cy={horizon} rx={W / 2} ry={horizon} gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={colors.pink} stopOpacity={0.18 + rise * 0.2} />
            <Stop offset="0.6" stopColor={colors.sun} stopOpacity={0.06 + rise * 0.06} />
            <Stop offset="1" stopColor={colors.sun} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width={W} height={horizon} fill="url(#sky)" />
      </Svg>
      <View style={{ position: 'absolute', left: 0, top: 0, width: W, height: horizon, overflow: 'hidden' }}>
        <Animated.View style={{ transform: [{ translateY: ty }] }}>
          <Svg width={W} height={horizon + r + 20}>
            <Defs>
              <LinearGradient id="sunfill" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0" stopColor="#FFC26B" />
                <Stop offset="0.5" stopColor={colors.sun} />
                <Stop offset="1" stopColor={colors.pink} />
              </LinearGradient>
            </Defs>
            {rays && [...Array(12)].map((_, i) => {
              const a = (i * Math.PI) / 6;
              return <Line key={i} x1={W / 2 + Math.cos(a) * (r + 6)} y1={cy + Math.sin(a) * (r + 6)} x2={W / 2 + Math.cos(a) * (r + 14)} y2={cy + Math.sin(a) * (r + 14)} stroke={colors.sun} strokeWidth={2} strokeLinecap="round" />;
            })}
            <Circle cx={W / 2} cy={cy} r={r} fill="url(#sunfill)" />
          </Svg>
        </Animated.View>
      </View>
      <Svg width={W} height={H} style={{ position: 'absolute' }} pointerEvents="none">
        <Defs>
          <LinearGradient id="hz2" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor={colors.text} stopOpacity="0" />
            <Stop offset="0.5" stopColor={colors.text} stopOpacity="0.35" />
            <Stop offset="1" stopColor={colors.text} stopOpacity="0" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y={horizon} width={W} height={1} fill="url(#hz2)" />
      </Svg>
    </View>
  );
}

/** Fade and lift in on mount. */
export function FadeUp({ children, delay = 0, style }: { children: ReactNode; delay?: number; style?: StyleProp<ViewStyle> }) {
  const v = useState(() => new Animated.Value(0))[0];
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 520, delay, useNativeDriver: Platform.OS !== 'web' }).start();
  }, [v, delay]);
  return (
    <Animated.View style={[{ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] }, style]}>
      {children}
    </Animated.View>
  );
}

/** The reveal: both answers flip in with a glow, once per day, with a short buzz where phones allow it. */
export function Reveal({ day, children }: { day: string; children: ReactNode }) {
  const key = `gr_revealed_${day}`;
  const seen = typeof localStorage !== 'undefined' && localStorage.getItem(key) === '1';
  const v = useState(() => new Animated.Value(seen ? 1 : 0))[0];
  const glow = useState(() => new Animated.Value(0))[0];
  useEffect(() => {
    if (seen) return;
    try { localStorage.setItem(key, '1'); } catch { /* private mode */ }
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate?.([25, 60, 35]);
    Animated.sequence([
      Animated.parallel([
        Animated.spring(v, { toValue: 1, friction: 7, tension: 60, useNativeDriver: false }),
        Animated.timing(glow, { toValue: 1, duration: 450, useNativeDriver: false }),
      ]),
      Animated.timing(glow, { toValue: 0, duration: 1600, useNativeDriver: false }),
    ]).start();
  }, [seen, key, v, glow]);
  return (
    <View>
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: -10, right: -10, top: -10, bottom: -10, borderRadius: 24, opacity: glow },
        web({ backgroundImage: `radial-gradient(60% 60% at 50% 50%, ${colors.pink}55 0%, ${colors.sun}22 50%, rgba(0,0,0,0) 75%)` })]} />
      <Animated.View style={{ opacity: v, transform: [{ perspective: 800 }, { rotateX: v.interpolate({ inputRange: [0, 1], outputRange: ['70deg', '0deg'] }) }, { scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) }] }}>
        {children}
      </Animated.View>
    </View>
  );
}

export { Icon };
