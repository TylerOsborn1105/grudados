// One file per icon: importing the package root pulls in all ~1,600 icons (Metro doesn't tree-shake).
import Bell from 'lucide-react-native/icons/bell';
import BookOpen from 'lucide-react-native/icons/book-open';
import Check from 'lucide-react-native/icons/check';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import Feather from 'lucide-react-native/icons/feather';
import Flame from 'lucide-react-native/icons/flame';
import Gift from 'lucide-react-native/icons/gift';
import Hand from 'lucide-react-native/icons/hand';
import HandHeart from 'lucide-react-native/icons/hand-heart';
import Heart from 'lucide-react-native/icons/heart';
import HeartHandshake from 'lucide-react-native/icons/heart-handshake';
import Hourglass from 'lucide-react-native/icons/hourglass';
import Laugh from 'lucide-react-native/icons/laugh';
import LifeBuoy from 'lucide-react-native/icons/life-buoy';
import Lock from 'lucide-react-native/icons/lock';
import MessageCircle from 'lucide-react-native/icons/message-circle';
import Moon from 'lucide-react-native/icons/moon';
import PartyPopper from 'lucide-react-native/icons/party-popper';
import Plane from 'lucide-react-native/icons/plane';
import Settings from 'lucide-react-native/icons/settings';
import Smartphone from 'lucide-react-native/icons/smartphone';
import Sparkles from 'lucide-react-native/icons/sparkles';
import Sprout from 'lucide-react-native/icons/sprout';
import Sun from 'lucide-react-native/icons/sun';
import Target from 'lucide-react-native/icons/target';
import Trophy from 'lucide-react-native/icons/trophy';
import Wallet from 'lucide-react-native/icons/wallet';
import Waves from 'lucide-react-native/icons/waves';
import Wine from 'lucide-react-native/icons/wine';
import X from 'lucide-react-native/icons/x';
import Zap from 'lucide-react-native/icons/zap';
import Frown from 'lucide-react-native/icons/frown';
import Sunrise from 'lucide-react-native/icons/sunrise';
import CalendarHeart from 'lucide-react-native/icons/calendar-heart';
import Share2 from 'lucide-react-native/icons/share-2';
import Plus from 'lucide-react-native/icons/plus';
import Trash2 from 'lucide-react-native/icons/trash-2';
import Circle from 'lucide-react-native/icons/circle';
import ShieldCheck from 'lucide-react-native/icons/shield-check';
import CreditCard from 'lucide-react-native/icons/credit-card';
import { colors } from '@/theme';

const ICONS = {
  bell: Bell, book: BookOpen, check: Check, chevron: ChevronRight, feather: Feather, flame: Flame, gift: Gift, hand: Hand,
  handheart: HandHeart, heart: Heart, together: HeartHandshake, hourglass: Hourglass, laugh: Laugh, buoy: LifeBuoy, lock: Lock,
  chat: MessageCircle, moon: Moon, party: PartyPopper, plane: Plane, settings: Settings, phone: Smartphone, sparkles: Sparkles,
  sprout: Sprout, sun: Sun, target: Target, trophy: Trophy, wallet: Wallet, waves: Waves, wine: Wine, x: X, zap: Zap, frown: Frown,
  sunrise: Sunrise, calendar: CalendarHeart, share: Share2, plus: Plus, trash: Trash2, circle: Circle, shield: ShieldCheck, card: CreditCard,
} as const;

export type IconName = keyof typeof ICONS;

/** Thin line icons (Lucide). One stroke weight everywhere keeps it calm. */
export function Icon({ name, size = 20, color, stroke = 1.6, fill }: { name: IconName; size?: number; color?: string; stroke?: number; fill?: string }) {
  const C = ICONS[name];
  return <C size={size} color={color ?? colors.text} strokeWidth={stroke} fill={fill ?? 'none'} />;
}
