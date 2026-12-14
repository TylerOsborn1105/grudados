import {
  Bell, BookOpen, Check, ChevronRight, Feather, Flame, Gift, Hand, HandHeart, Heart, HeartHandshake, Hourglass, Laugh,
  LifeBuoy, Lock, MessageCircle, Moon, PartyPopper, Plane, Settings, Smartphone, Sparkles, Sprout, Sun, Target, Trophy,
  Wallet, Waves, Wine, X, Zap, Frown, Sunrise, CalendarHeart,
} from 'lucide-react-native';
import { colors } from '@/theme';

const ICONS = {
  bell: Bell, book: BookOpen, check: Check, chevron: ChevronRight, feather: Feather, flame: Flame, gift: Gift, hand: Hand,
  handheart: HandHeart, heart: Heart, together: HeartHandshake, hourglass: Hourglass, laugh: Laugh, buoy: LifeBuoy, lock: Lock,
  chat: MessageCircle, moon: Moon, party: PartyPopper, plane: Plane, settings: Settings, phone: Smartphone, sparkles: Sparkles,
  sprout: Sprout, sun: Sun, target: Target, trophy: Trophy, wallet: Wallet, waves: Waves, wine: Wine, x: X, zap: Zap, frown: Frown,
  sunrise: Sunrise, calendar: CalendarHeart,
} as const;

export type IconName = keyof typeof ICONS;

/** Thin line icons (Lucide). One stroke weight everywhere keeps it calm. */
export function Icon({ name, size = 20, color, stroke = 1.6, fill }: { name: IconName; size?: number; color?: string; stroke?: number; fill?: string }) {
  const C = ICONS[name];
  return <C size={size} color={color ?? colors.text} strokeWidth={stroke} fill={fill ?? 'none'} />;
}
