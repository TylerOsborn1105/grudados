import { Platform } from 'react-native';
import { questionFor } from '@/content/day';
import type { State } from './api';
import { daysSince } from './dates';
import { track } from './track';

// "Papel de parede do dia": a lock-screen image with the couple's numbers, the web's stand-in for a widget.
// Drawn on a canvas at phone size; the top third stays clear for the lock-screen clock.

const W = 1170;
const H = 2532;

function wrap(ctx: CanvasRenderingContext2D, text: string, max: number) {
  const words = text.split(' ');
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const t = line ? `${line} ${w}` : w;
    if (ctx.measureText(t).width > max && line) { lines.push(line); line = w; } else line = t;
  }
  if (line) lines.push(line);
  return lines;
}

export async function makeWallpaper(s: State): Promise<Blob | null> {
  if (Platform.OS !== 'web' || typeof document === 'undefined' || !s.couple) return null;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#2A0E36');
  g.addColorStop(0.55, '#8A2A5C');
  g.addColorStop(1, '#FF7A3D');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';

  // The mark: one sunset heart (same path as the app icon, 100-unit box scaled to 200px).
  ctx.save();
  ctx.translate(W / 2 - 100, 1000);
  ctx.scale(2, 2);
  const hg = ctx.createLinearGradient(0, 0, 100, 100);
  hg.addColorStop(0, '#FF7A3D');
  hg.addColorStop(1, '#FF4F8B');
  ctx.fillStyle = hg;
  ctx.fill(new Path2D('M50 88 C47 85.5 12 62 8 38 C5 20 17 10 29.5 10 C39 10 46 15.5 50 23 C54 15.5 61 10 70.5 10 C83 10 95 20 92 38 C88 62 53 85.5 50 88 Z'));
  ctx.restore();

  const days = daysSince(s.couple.startedOn);
  ctx.fillStyle = '#FFFFFF';
  if (days !== null) {
    ctx.font = 'bold 220px Unbounded, "DM Sans", sans-serif';
    ctx.fillText(days.toLocaleString('pt-BR'), W / 2, 1480);
    ctx.font = '72px "DM Sans", system-ui, sans-serif';
    ctx.fillText('dias juntos', W / 2, 1590);
  } else {
    ctx.font = 'bold 120px Unbounded, "DM Sans", sans-serif';
    ctx.fillText('Grudados', W / 2, 1480);
  }
  ctx.font = '64px "DM Sans", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText(`${s.me?.name ?? ''} & ${s.couple.partnerName ?? ''}`, W / 2, 1720);
  if (s.streak) {
    ctx.font = 'bold 60px "DM Sans", system-ui, sans-serif';
    ctx.fillText(`${s.streak} ${s.streak === 1 ? 'dia' : 'dias'} seguidos`, W / 2, 1830);
  }
  if (s.today) {
    ctx.font = 'italic 54px Georgia, serif';
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    wrap(ctx, `"${questionFor(s.today.q, s.today.day)}"`, W - 260).slice(0, 3).forEach((l, i) => ctx.fillText(l, W / 2, 2000 + i * 70));
  }
  ctx.font = '40px "DM Sans", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fillText('grudados.vercel.app', W / 2, H - 120);
  return new Promise((res) => c.toBlob((b) => res(b), 'image/png'));
}

/** Share sheet on phones (save to Photos → set as wallpaper); a download elsewhere. */
export async function shareWallpaper(s: State) {
  const blob = await makeWallpaper(s);
  if (!blob) return;
  track('wallpaper');
  const file = new File([blob], 'grudados-papel-de-parede.png', { type: 'image/png' });
  const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
  if (nav.canShare?.({ files: [file] })) {
    await nav.share({ files: [file], title: 'Grudados' }).catch(() => {});
    return;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = file.name;
  a.click();
}
