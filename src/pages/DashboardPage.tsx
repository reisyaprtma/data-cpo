import React, { useMemo, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { NavPage } from '../types';
import {
  calcWorkshopCost,
  formatMonthLabel,
  formatNumber,
  formatRupiah,
  formatShortDate,
  getMonthKey,
} from '../utils/format';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';

interface DashboardPageProps {
  onNavigate: (page: NavPage) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({ onNavigate }) => {
  const { data } = useApp();

  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    data.slips.forEach((s) => set.add(getMonthKey(s.tglCair)));
    data.bbmLogs.forEach((b) => set.add(getMonthKey(b.tanggal)));
    data.workshopLogs.forEach((w) => set.add(getMonthKey(w.tglMasuk)));
    return Array.from(set).filter(Boolean).sort().reverse();
  }, [data]);

  const [selectedMonth, setSelectedMonth] = useState<string>(
    availableMonths[0] || 'ALL'
  );

  const filteredSlips = useMemo(
    () =>
      selectedMonth === 'ALL'
        ? data.slips
        : data.slips.filter((s) => getMonthKey(s.tglCair) === selectedMonth),
    [data.slips, selectedMonth]
  );

  const filteredBbm = useMemo(
    () =>
      selectedMonth === 'ALL'
        ? data.bbmLogs
        : data.bbmLogs.filter((b) => getMonthKey(b.tanggal) === selectedMonth),
    [data.bbmLogs, selectedMonth]
  );

  const filteredWorkshop = useMemo(
    () =>
      selectedMonth === 'ALL'
        ? data.workshopLogs
        : data.workshopLogs.filter((w) => getMonthKey(w.tglMasuk) === selectedMonth),
    [data.workshopLogs, selectedMonth]
  );

  const kpi = useMemo(() => {
    const totalVolumeKg = filteredSlips.reduce((sum, s) => sum + s.volumeKg, 0);
    const totalBruto = filteredSlips.reduce((sum, s) => sum + s.totalPencairan, 0);
    const totalPph23 = filteredSlips.reduce((sum, s) => sum + s.pph23, 0);
    const totalPembayaranBersih = filteredSlips.reduce(
      (sum, s) => sum + s.totalPembayaran,
      0
    );
    const totalBbm = filteredBbm.reduce((sum, b) => sum + b.totalBiaya, 0);
    const totalBengkel = filteredWorkshop.reduce(
      (sum, w) => sum + calcWorkshopCost(w.parts),
      0
    );
    const estimasiBersih = totalPembayaranBersih - totalBbm - totalBengkel;
    return {
      totalVolumeKg,
      totalBruto,
      totalPph23,
      totalBbm,
      totalBengkel,
      estimasiBersih,
    };
  }, [filteredSlips, filteredBbm, filteredWorkshop]);

  const routeStats = useMemo(() => {
    const map = new Map<string, { name: string; bruto: number; volume: number }>();
    filteredSlips.forEach((s) => {
      const rt = data.routes.find((r) => r.id === s.routeId);
      const cur = map.get(s.routeId) || {
        name: rt ? `${rt.namaTujuan} (${rt.lokasi})` : 'Lainnya',
        bruto: 0,
        volume: 0,
      };
      cur.bruto += s.totalPencairan;
      cur.volume += s.volumeKg;
      map.set(s.routeId, cur);
    });
    const list = Array.from(map.values()).sort((a, b) => b.bruto - a.bruto);
    const max = Math.max(1, ...list.map((x) => x.bruto));
    return { list, max };
  }, [filteredSlips, data.routes]);

  const unitCosts = useMemo(() => {
    const list = data.units.map((u) => {
      const bbm = filteredBbm
        .filter((b) => b.unitId === u.id)
        .reduce((s, b) => s + b.totalBiaya, 0);
      const bengkel = filteredWorkshop
        .filter((w) => w.unitId === u.id)
        .reduce((s, w) => s + calcWorkshopCost(w.parts), 0);
      return {
        id: u.id,
        nopol: u.nopol,
        bbm,
        bengkel,
        total: bbm + bengkel,
      };
    });
    list.sort((a, b) => b.total - a.total);
    const max = Math.max(1, ...list.map((x) => x.total));
    return { list, max };
  }, [data.units, filteredBbm, filteredWorkshop]);

  const pendingSlips = data.slips.filter((s) => s.statusApproval === 'Menunggu');
  const activeWorkshops = data.workshopLogs.filter((w) => w.status !== 'Selesai');
  const aktifUnits = data.units.filter((u) => u.status === 'Aktif').length;
  const servisUnits = data.units.filter((u) => u.status === 'Servis').length;

  return (
    <div className="space-y-6">
      {/* Period Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-sm text-[var(--text-secondary)]">
          Ringkasan arus kas, kewajiban PPh 23, dan biaya operasional armada CPO.
        </p>
        <div className="flex items-center gap-2">
          <label
            htmlFor="dash-month"
            className="text-xs font-medium text-[var(--text-muted)]"
          >
            Periode
          </label>
          <select
            id="dash-month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="rounded-[2px] border-0 bg-[var(--bg-surface)] px-3.5 py-2 text-sm font-medium text-[var(--text-primary)] flat-focus"
          >
            <option value="ALL">Semua Periode</option>
            {availableMonths.map((m) => (
              <option key={m} value={m}>
                {formatMonthLabel(m)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Asymmetric Hero Financial Summary + Operational Volume */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Focal Financial Block (8 cols) */}
        <Card className="lg:col-span-8 flex flex-col justify-between gap-6">
          <div>
            <div className="text-xs font-medium text-[var(--text-muted)]">
              Estimasi Pendapatan Bersih (Setelah Potongan, PPh 23, BBM, dan Bengkel)
            </div>
            <div
              className={`mt-2 font-mono-num text-3xl md:text-4xl font-bold tracking-tight ${
                kpi.estimasiBersih >= 0
                  ? 'text-[var(--success)]'
                  : 'text-[var(--danger)]'
              }`}
            >
              {formatRupiah(kpi.estimasiBersih)}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3.5 bg-[var(--bg-canvas)]">
              <div className="text-xs text-[var(--text-muted)]">Pencairan Bruto</div>
              <div className="mt-1 font-mono-num text-sm font-bold text-[var(--text-primary)]">
                {formatRupiah(kpi.totalBruto)}
              </div>
            </div>
            <div className="p-3.5 bg-[var(--bg-canvas)]">
              <div className="text-xs text-[var(--text-muted)]">PPh Pasal 23</div>
              <div className="mt-1 font-mono-num text-sm font-bold text-[var(--warning)]">
                {formatRupiah(kpi.totalPph23)}
              </div>
            </div>
            <div className="p-3.5 bg-[var(--bg-canvas)]">
              <div className="text-xs text-[var(--text-muted)]">Biaya BBM</div>
              <div className="mt-1 font-mono-num text-sm font-bold text-[var(--danger)]">
                {formatRupiah(kpi.totalBbm)}
              </div>
            </div>
            <div className="p-3.5 bg-[var(--bg-canvas)]">
              <div className="text-xs text-[var(--text-muted)]">Biaya Bengkel</div>
              <div className="mt-1 font-mono-num text-sm font-bold text-[var(--warning)]">
                {formatRupiah(kpi.totalBengkel)}
              </div>
            </div>
          </div>
        </Card>

        {/* Operational Volume & Fleet Status (4 cols) */}
        <Card className="lg:col-span-4 flex flex-col justify-between gap-6">
          <div>
            <div className="text-xs font-medium text-[var(--text-muted)]">
              Total Volume Angkut
            </div>
            <div className="mt-2 font-mono-num text-2xl font-bold text-[var(--text-primary)]">
              {formatNumber(kpi.totalVolumeKg)} kg
            </div>
            <div className="mt-1 text-xs font-mono-num text-[var(--text-muted)]">
              {formatNumber(kpi.totalVolumeKg / 1000, 2)} Ton dari {filteredSlips.length} slip
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="p-3 bg-[var(--bg-canvas)]">
              <div className="text-[11px] text-[var(--text-muted)]">Armada</div>
              <div className="font-mono-num text-lg font-bold mt-0.5">{data.units.length}</div>
            </div>
            <div className="p-3 bg-[var(--success-soft)]">
              <div className="text-[11px] text-[var(--success)]">Aktif</div>
              <div className="font-mono-num text-lg font-bold text-[var(--success)] mt-0.5">
                {aktifUnits}
              </div>
            </div>
            <div className="p-3 bg-[var(--warning-soft)]">
              <div className="text-[11px] text-[var(--warning)]">Servis</div>
              <div className="font-mono-num text-lg font-bold text-[var(--warning)] mt-0.5">
                {servisUnits}
              </div>
            </div>
          </div>
        </Card>
      </div>

      {/* Charts Row (Asymmetric 7/5 Grid) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-7">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-sm font-bold text-[var(--text-primary)]">
                Pencairan Bruto per Tujuan (PKS)
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Kontribusi pendapatan angkut berdasarkan pabrik tujuan
              </p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => onNavigate('slip')}>
              Lihat Slip
            </Button>
          </div>

          {routeStats.list.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)] py-8 text-center">
              Belum ada data pencairan pada periode ini.
            </p>
          ) : (
            <div className="space-y-4">
              {routeStats.list.map((r) => {
                const pct = Math.max(4, Math.round((r.bruto / routeStats.max) * 100));
                return (
                  <div key={r.name} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className="font-medium text-[var(--text-primary)] truncate">
                        {r.name}
                      </span>
                      <span className="font-mono-num font-semibold text-[var(--text-primary)] shrink-0">
                        {formatRupiah(r.bruto)}{' '}
                        <span className="text-[var(--text-muted)] font-normal">
                          ({formatNumber(r.volume)} kg)
                        </span>
                      </span>
                    </div>
                    <div className="w-full h-3 bg-[var(--bg-subtle)]">
                      <div
                        className="h-full bg-[var(--accent)]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        <Card className="lg:col-span-5">
          <div className="mb-4">
            <h2 className="text-sm font-bold text-[var(--text-primary)]">
              Biaya Operasional per Unit
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Perbandingan pengeluaran BBM dan sparepart bengkel
            </p>
          </div>

          <div className="flex items-center gap-4 text-xs text-[var(--text-muted)] mb-4">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 bg-[var(--accent)] inline-block" />
              BBM
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 bg-[var(--warning)] inline-block" />
              Bengkel
            </span>
          </div>

          <div className="space-y-4">
            {unitCosts.list.map((u) => {
              const bbmPct = Math.round((u.bbm / unitCosts.max) * 100);
              const bengkelPct = Math.round((u.bengkel / unitCosts.max) * 100);
              return (
                <div key={u.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono-num font-semibold text-[var(--text-primary)]">
                      {u.nopol}
                    </span>
                    <span className="font-mono-num text-[var(--text-secondary)]">
                      {formatRupiah(u.total)}
                    </span>
                  </div>
                  <div className="w-full h-3 bg-[var(--bg-subtle)] flex overflow-hidden">
                    {u.bbm > 0 && (
                      <div
                        className="h-full bg-[var(--accent)]"
                        style={{ width: `${Math.max(2, bbmPct)}%` }}
                        title={`BBM: ${formatRupiah(u.bbm)}`}
                      />
                    )}
                    {u.bengkel > 0 && (
                      <div
                        className="h-full bg-[var(--warning)]"
                        style={{ width: `${Math.max(2, bengkelPct)}%` }}
                        title={`Bengkel: ${formatRupiah(u.bengkel)}`}
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      {/* Action Queues */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold text-[var(--text-primary)]">
              Slip Menunggu Approval ({pendingSlips.length})
            </h2>
            <Button variant="ghost" size="sm" onClick={() => onNavigate('slip')}>
              Kelola Slip
            </Button>
          </div>
          {pendingSlips.length === 0 ? (
            <div className="flex items-center gap-2 text-xs text-[var(--success)] py-3">
              <CheckCircle2 className="w-4 h-4" />
              Seluruh pencairan slip telah diproses.
            </div>
          ) : (
            <div className="space-y-2">
              {pendingSlips.slice(0, 4).map((s) => {
                const rt = data.routes.find((r) => r.id === s.routeId);
                return (
                  <div
                    key={s.id}
                    className="p-3 bg-[var(--bg-canvas)] flex items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <div className="font-mono-num font-semibold text-[var(--text-primary)]">
                        {s.kodeTransaksi}{' '}
                        <span className="font-sans font-normal text-[var(--text-muted)]">
                          ({rt?.namaTujuan})
                        </span>
                      </div>
                      <div className="text-[var(--text-muted)] font-mono-num mt-0.5">
                        {formatShortDate(s.tglCair)} / {formatNumber(s.volumeKg)} kg
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-mono-num font-semibold text-[var(--text-primary)]">
                        {formatRupiah(s.totalPembayaran)}
                      </div>
                      <div className="mt-1">
                        <Badge tone="warning">Menunggu</Badge>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        <Card className="lg:col-span-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold text-[var(--text-primary)]">
              Unit di Bengkel ({activeWorkshops.length})
            </h2>
            <Button variant="ghost" size="sm" onClick={() => onNavigate('workshop')}>
              Buka Bengkel
            </Button>
          </div>

          {activeWorkshops.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)] py-3">
              Tidak ada unit dalam antrean atau proses perbaikan.
            </p>
          ) : (
            <div className="space-y-2">
              {activeWorkshops.slice(0, 4).map((w) => {
                const unit = data.units.find((u) => u.id === w.unitId);
                return (
                  <div
                    key={w.id}
                    className="p-3 bg-[var(--bg-canvas)] flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-mono-num font-semibold text-[var(--text-primary)]">
                        {unit?.nopol}
                      </span>
                      <p className="text-[var(--text-muted)] truncate mt-0.5">
                        {w.perbaikan}
                      </p>
                    </div>
                    <Badge tone={w.status === 'Proses' ? 'accent' : 'warning'}>
                      {w.status}
                    </Badge>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};
