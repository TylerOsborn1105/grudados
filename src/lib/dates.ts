// Days together and the mesversário, from the date the couple gave ("desde quando").

const parse = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const startOfToday = () => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); };

export function daysSince(iso: string | null): number | null {
  if (!iso) return null;
  return Math.max(0, Math.round((startOfToday().getTime() - parse(iso).getTime()) / 86400000));
}

/** Days until the next monthly anniversary (0 = today), and how many months that will be. */
export function nextMesversario(iso: string | null): { inDays: number; months: number } | null {
  if (!iso) return null;
  const start = parse(iso);
  const today = startOfToday();
  const day = start.getDate();
  for (let k = 0; k < 3; k++) {
    const y = today.getFullYear();
    const m = today.getMonth() + k;
    const last = new Date(y, m + 1, 0).getDate();
    const cand = new Date(y, m, Math.min(day, last));
    if (cand >= today) {
      const months = (cand.getFullYear() - start.getFullYear()) * 12 + (cand.getMonth() - start.getMonth());
      if (months < 1) continue;
      return { inDays: Math.round((cand.getTime() - today.getTime()) / 86400000), months };
    }
  }
  return null;
}

/** "12 de março" */
export function dayLabel(iso: string) {
  return parse(iso).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' });
}

/** DD/MM/AAAA typed by the user -> YYYY-MM-DD, or null if not a real past date. */
export function parseBR(s: string): string | null {
  const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return null;
  const [d, mo, y] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(y, mo - 1, d);
  if (dt.getDate() !== d || dt.getMonth() !== mo - 1 || y < 1950 || dt > new Date()) return null;
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** Whole years from an ISO date to today. */
export function yearsSince(iso: string | null): number | null {
  const d = daysSince(iso);
  return d === null ? null : Math.floor(d / 365.25);
}

export function monthsLabel(n: number) {
  if (n % 12 === 0) return n === 12 ? '1 ano' : `${n / 12} anos`;
  return n === 1 ? '1 mês' : `${n} meses`;
}
