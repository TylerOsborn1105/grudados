import { Platform } from 'react-native';
import { track } from './track';

function wrap(ctx: CanvasRenderingContext2D, text: string, max: number) {
  const out: string[] = [];
  let line = '';
  for (const w of text.split(/\s+/)) {
    const t = line ? `${line} ${w}` : w;
    if (ctx.measureText(t).width > max && line) { out.push(line); line = w; } else line = t;
  }
  if (line) out.push(line);
  return out;
}

/**
 * "Card das respostas": today's question and both answers on a 1080x1920 story, in the sunset look.
 * Only offered once both partners said yes, so nobody's words get posted without them.
 */
export async function shareAnswersCard(o: { question: string; me: string; myName: string; them: string; theirName: string }) {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;
  const W = 1080, H = 1920, L = 96;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d'); if (!ctx) return;
  ctx.fillStyle = '#FFF4EC'; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.transform(1, Math.tan((-12 * Math.PI) / 180), 0, 1, 0, 0);
  const g = ctx.createLinearGradient(0, 0, W, 0);
  g.addColorStop(0, '#FFB86B'); g.addColorStop(0.3, '#FF7A3D'); g.addColorStop(0.65, '#FF4F8B'); g.addColorStop(1, '#8E2C8C');
  ctx.fillStyle = g; ctx.fillRect(0, -260, W, 760); ctx.restore();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#2A0E36';
  ctx.font = '600 34px "DM Sans", sans-serif'; ctx.fillText('PERGUNTA DE HOJE', L, 680);
  ctx.font = '500 78px Unbounded, "DM Sans", sans-serif';
  let y = 790;
  for (const t of wrap(ctx, o.question, W - 2 * L).slice(0, 4)) { ctx.fillText(t, L, y); y += 100; }
  const bubble = (who: string, text: string, fill: string) => {
    ctx.font = '400 54px "DM Sans", sans-serif';
    const lines = wrap(ctx, text, W - 2 * L - 96).slice(0, 5);
    const h = 130 + lines.length * 70;
    ctx.fillStyle = fill;
    ctx.beginPath(); ctx.roundRect(L, y, W - 2 * L, h, 36); ctx.fill();
    ctx.fillStyle = '#7A5C82'; ctx.font = '600 36px "DM Sans", sans-serif'; ctx.fillText(who, L + 48, y + 70);
    ctx.fillStyle = '#2A0E36'; ctx.font = '400 54px "DM Sans", sans-serif';
    lines.forEach((t, i) => ctx.fillText(t, L + 48, y + 142 + i * 70));
    y += h + 40;
  };
  y += 40;
  bubble(o.myName, o.me, '#FFE1D3');
  bubble(o.theirName, o.them, '#F6E0F0');
  ctx.fillStyle = 'rgba(42,14,54,0.6)'; ctx.font = '600 34px "DM Sans", sans-serif';
  ctx.fillText('grudados · uma pergunta por dia pra vocês dois', L, H - 110);
  const blob: Blob | null = await new Promise((r) => c.toBlob((b) => r(b), 'image/png'));
  if (!blob) return;
  track('answers_share');
  const file = new File([blob], 'grudados-respostas.png', { type: 'image/png' });
  const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
  if (nav.canShare?.({ files: [file] })) { await nav.share({ files: [file], title: 'Grudados' }).catch(() => {}); return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; a.click();
}
