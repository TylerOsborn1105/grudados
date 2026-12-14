import { Platform } from 'react-native';
import { answerText, questionFor } from '@/content/day';
import type { HistoryDay, State } from './api';
import { track } from './track';

// "Retrospectiva {ano}": the couple's year in answers, and a 1080x1920 story image to post.

const REACT_WORD: Record<string, string> = { '❤️': 'Amei', '😂': 'Rimos muito', '🥹': 'Me tocou', '😮': 'Uau', '🔥': 'Fogo' };

export type YearStats = { year: string; both: number; mine: number; best: number; top: string | null; fav: HistoryDay | null };

export function yearStats(days: HistoryDay[], year: string): YearStats {
  const inYear = days.filter((d) => d.day.startsWith(year)).sort((a, b) => a.day.localeCompare(b.day));
  const both = inYear.filter((d) => d.mine && d.partner);
  let best = 0, run = 0, prev = '';
  for (const d of both) {
    const p = new Date(`${d.day}T12:00:00`); p.setDate(p.getDate() - 1);
    const y = `${p.getFullYear()}-${String(p.getMonth() + 1).padStart(2, '0')}-${String(p.getDate()).padStart(2, '0')}`;
    run = prev === y ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d.day;
  }
  const counts: Record<string, number> = {};
  for (const d of inYear) for (const r of [d.my_reaction, d.partner_reaction]) if (r) counts[r] = (counts[r] ?? 0) + 1;
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  const fav = both.find((d) => ['❤️', '🥹'].includes(d.my_reaction ?? '') || ['❤️', '🥹'].includes(d.partner_reaction ?? '')) ?? both[both.length - 1] ?? null;
  return { year, both: both.length, mine: inYear.filter((d) => d.mine).length, best, top: top ? REACT_WORD[top] ?? null : null, fav };
}

function wrap(ctx: CanvasRenderingContext2D, text: string, max: number) {
  const out: string[] = []; let line = '';
  for (const w of text.split(' ')) {
    const t = line ? `${line} ${w}` : w;
    if (ctx.measureText(t).width > max && line) { out.push(line); line = w; } else line = t;
  }
  if (line) out.push(line);
  return out;
}

export async function shareYearStory(s: State, st: YearStats) {
  if (Platform.OS !== 'web' || typeof document === 'undefined' || !s.couple) return;
  const W = 1080, H = 1920;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d'); if (!ctx) return;
  ctx.fillStyle = '#2A0E36'; ctx.fillRect(0, 0, W, H);
  // the ribbon
  ctx.save(); ctx.transform(1, Math.tan((12 * Math.PI) / 180), 0, 1, 0, 0);
  const g = ctx.createLinearGradient(0, 0, W, 0);
  g.addColorStop(0, '#FF9A4D'); g.addColorStop(0.3, '#FF7A3D'); g.addColorStop(0.6, '#FF4F8B'); g.addColorStop(0.85, '#B03A8C'); g.addColorStop(1, '#4A1A5E');
  ctx.fillStyle = g; ctx.fillRect(0, -200, W, 620); ctx.restore();
  ctx.textAlign = 'left';
  const L = 90;
  ctx.fillStyle = '#FFF3EA';
  ctx.font = '600 40px "DM Sans", sans-serif'; ctx.fillText(`${s.me?.name ?? ''} & ${s.couple.partnerName ?? ''}`, L, 680);
  ctx.font = '500 92px Unbounded, "DM Sans", sans-serif'; ctx.fillText(`Retrospectiva`, L, 800); ctx.fillText(st.year, L, 910);
  const rows: [string, string][] = [
    [String(st.both), st.both === 1 ? 'pergunta respondida juntos' : 'perguntas respondidas juntos'],
    [`${st.best}`, st.best === 1 ? 'dia de sequência, o recorde' : 'dias seguidos, o recorde'],
  ];
  let y = 1080;
  for (const [n, l] of rows) {
    ctx.font = '500 110px Unbounded, "DM Sans", sans-serif'; ctx.fillStyle = '#FF7A3D'; ctx.fillText(n, L, y);
    ctx.font = '400 40px "DM Sans", sans-serif'; ctx.fillStyle = '#CDB3D6'; ctx.fillText(l, L, y + 58);
    y += 210;
  }
  if (st.top) { ctx.font = '600 44px "DM Sans", sans-serif'; ctx.fillStyle = '#FFF3EA'; ctx.fillText(`Reação do ano: ${st.top}`, L, y); y += 90; }
  if (st.fav) {
    ctx.font = 'italic 400 40px "DM Sans", sans-serif'; ctx.fillStyle = '#CDB3D6';
    wrap(ctx, `“${questionFor(st.fav.q, st.fav.day)}”`, W - 2 * L).slice(0, 2).forEach((t, i) => ctx.fillText(t, L, y + i * 52));
  }
  ctx.font = '600 36px "DM Sans", sans-serif'; ctx.fillStyle = 'rgba(255,243,234,0.6)'; ctx.fillText('grudados · uma pergunta por dia pra vocês dois', L, H - 110);
  const blob: Blob | null = await new Promise((r) => c.toBlob((b) => r(b), 'image/png'));
  if (!blob) return;
  track('year_share');
  const file = new File([blob], `grudados-retrospectiva-${st.year}.png`, { type: 'image/png' });
  const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
  if (nav.canShare?.({ files: [file] })) { await nav.share({ files: [file], title: 'Grudados' }).catch(() => {}); return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; a.click();
}

export { answerText };
