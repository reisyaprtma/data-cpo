export function formatRupiah(amount: number): string {
  const rounded = Math.round(amount || 0);
  const sign = rounded < 0 ? '-' : '';
  const abs = Math.abs(rounded);
  return `${sign}Rp${abs.toLocaleString('id-ID')}`;
}

export function formatNumber(value: number, maxFractionDigits = 0): string {
  return (value || 0).toLocaleString('id-ID', {
    maximumFractionDigits: maxFractionDigits,
  });
}

export function formatShortDate(isoDate?: string): string {
  if (!isoDate) return '-';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const [y, m, d] = parts;
  return `${d}/${m}/${y.slice(-2)}`;
}

export function formatDateID(isoDate?: string): string {
  if (!isoDate) return '-';
  const d = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTimeID(isoTimestamp: string): string {
  const d = new Date(isoTimestamp);
  if (Number.isNaN(d.getTime())) return isoTimestamp;
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getMonthKey(isoDate: string): string {
  return isoDate ? isoDate.slice(0, 7) : '';
}

export function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-');
  if (!y || !m) return monthKey;
  const d = new Date(Number(y), Number(m) - 1, 1);
  return d.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
}

export function calcSlipTotals(params: {
  volumeKg: number;
  upahOt: number;
  potonganSlip: number;
  pph23Rate: number;
}) {
  const volume = Math.max(0, Number(params.volumeKg) || 0);
  const upah = Math.max(0, Number(params.upahOt) || 0);
  const potongan = Math.max(0, Number(params.potonganSlip) || 0);
  const rate = Math.max(0, Number(params.pph23Rate) || 0);

  const totalPencairan = Math.round(volume * upah);
  const pph23 = Math.round((rate / 100) * totalPencairan);
  const totalPembayaran = totalPencairan - potongan - pph23;

  return {
    totalPencairan,
    pph23,
    totalPembayaran,
  };
}

export function calcDowntimeDays(tglMasuk: string, tglSelesai?: string): number {
  if (!tglMasuk) return 0;
  const start = new Date(`${tglMasuk}T00:00:00`).getTime();
  const end = tglSelesai
    ? new Date(`${tglSelesai}T00:00:00`).getTime()
    : new Date().setHours(0, 0, 0, 0);
  if (Number.isNaN(start) || Number.isNaN(end)) return 0;
  const diff = Math.round((end - start) / (1000 * 60 * 60 * 24));
  return Math.max(1, diff + 1);
}

export function calcWorkshopCost(
  parts: Array<{ qty: number; hargaSatuan: number }>
): number {
  return parts.reduce(
    (sum, p) => sum + (Number(p.qty) || 0) * (Number(p.hargaSatuan) || 0),
    0
  );
}

export function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 6)}`;
}
