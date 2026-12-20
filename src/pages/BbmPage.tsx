import React, { useMemo, useState } from 'react';
import {
  Plus,
  Download,
  Printer,
  Pencil,
  Trash2,
  AlertTriangle,
  Fuel,
  Upload,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { BbmLog, FuelType } from '../types';
import {
  formatNumber,
  formatRupiah,
  formatShortDate,
  todayISO,
} from '../utils/format';
import { exportToCsv } from '../utils/export';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Input, Select } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { EmptyState } from '../components/ui/EmptyState';
import { ImportModal } from '../components/ui/ImportModal';
import { downloadExcelTemplate } from '../utils/excel';

interface BbmFormState {
  id?: string;
  tanggal: string;
  unitId: string;
  driverId: string;
  routeId: string;
  retase: string;
  jenisBbm: FuelType;
  liter: string;
  hargaPerLiter: string;
  noNota: string;
  keterangan: string;
}

const FUEL_PRICES: Record<FuelType, number> = {
  'Solar Subsidi': 6800,
  Dexlite: 13500,
  'Pertamina Dex': 14200,
};

export const BbmPage: React.FC = () => {
  const { data, can, saveBbm, deleteBbm, bulkImport } = useApp();

  const [tab, setTab] = useState<'logs' | 'recap'>('logs');
  const [unitFilter, setUnitFilter] = useState('ALL');
  const [periodFilter, setPeriodFilter] = useState<'ALL' | 'Harian' | 'Mingguan' | 'Bulanan'>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [quickSaving, setQuickSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const drivers = useMemo(
    () => data.personnel.filter((p) => p.peran === 'Driver'),
    [data.personnel]
  );

  const [form, setForm] = useState<BbmFormState>({
    tanggal: todayISO(),
    unitId: data.units[0]?.id || '',
    driverId: drivers[0]?.id || '',
    routeId: data.routes[0]?.id || '',
    retase: '1',
    jenisBbm: 'Solar Subsidi',
    liter: '',
    hargaPerLiter: '6800',
    noNota: '',
    keterangan: '',
  });

  const [quick, setQuick] = useState({
    tanggal: todayISO(),
    unitId: data.units[0]?.id || '',
    driverId: drivers[0]?.id || '',
    routeId: data.routes[0]?.id || '',
    retase: '1',
    jenisBbm: 'Solar Subsidi' as FuelType,
    liter: '',
    hargaPerLiter: '6800',
    noNota: '',
  });

  const handleQuickSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const liter = Number(quick.liter);
    const harga = Number(quick.hargaPerLiter);
    if (!quick.unitId || Number.isNaN(liter) || liter <= 0 || Number.isNaN(harga) || harga <= 0) {
      return;
    }
    setQuickSaving(true);
    await saveBbm({
      tanggal: quick.tanggal || todayISO(),
      unitId: quick.unitId,
      driverId: quick.driverId || drivers[0]?.id || '',
      routeId: quick.routeId || '',
      retase: Math.max(1, Number(quick.retase) || 1),
      jenisBbm: quick.jenisBbm,
      liter,
      hargaPerLiter: harga,
      totalBiaya: Math.round(liter * harga),
      noNota: quick.noNota.trim() || '-',
      keterangan: '',
    });
    setQuickSaving(false);
    setQuick((prev) => ({ ...prev, liter: '', noNota: '' }));
  };

  const fleetAvgLiterPerRet = useMemo(() => {
    const totalLiter = data.bbmLogs.reduce((s, b) => s + b.liter, 0);
    const totalRet = data.bbmLogs.reduce((s, b) => s + Math.max(1, b.retase), 0);
    return totalRet > 0 ? totalLiter / totalRet : 90;
  }, [data.bbmLogs]);

  const filteredLogs = useMemo(() => {
    const now = new Date();
    const todayStr = todayISO();
    const weekAgo = new Date(now);
    weekAgo.setDate(now.getDate() - 7);
    const weekAgoStr = weekAgo.toISOString().slice(0, 10);
    const monthPrefix = todayStr.slice(0, 7);

    return data.bbmLogs.filter((b) => {
      if (unitFilter !== 'ALL' && b.unitId !== unitFilter) return false;
      if (periodFilter === 'Harian' && b.tanggal !== todayStr) return false;
      if (periodFilter === 'Mingguan' && b.tanggal < weekAgoStr) return false;
      if (periodFilter === 'Bulanan' && !b.tanggal.startsWith(monthPrefix)) return false;
      return true;
    });
  }, [data.bbmLogs, unitFilter, periodFilter]);

  const unitRecap = useMemo(() => {
    return data.units.map((u) => {
      const logs = filteredLogs.filter((b) => b.unitId === u.id);
      const totalLiter = logs.reduce((s, b) => s + b.liter, 0);
      const totalBiaya = logs.reduce((s, b) => s + b.totalBiaya, 0);
      const totalRetase = logs.reduce((s, b) => s + Math.max(1, b.retase), 0);
      const avgLiterPerRet = totalRetase > 0 ? totalLiter / totalRetase : 0;
      const isHigh = avgLiterPerRet > fleetAvgLiterPerRet * 1.2 && logs.length > 0;
      return {
        unit: u,
        count: logs.length,
        totalLiter,
        totalBiaya,
        totalRetase,
        avgLiterPerRet,
        isHigh,
      };
    });
  }, [data.units, filteredLogs, fleetAvgLiterPerRet]);

  const summary = useMemo(() => {
    const liter = filteredLogs.reduce((s, b) => s + b.liter, 0);
    const biaya = filteredLogs.reduce((s, b) => s + b.totalBiaya, 0);
    const retase = filteredLogs.reduce((s, b) => s + Math.max(1, b.retase), 0);
    return { liter, biaya, retase };
  }, [filteredLogs]);

  const openCreate = () => {
    setErrors({});
    setForm({
      tanggal: todayISO(),
      unitId: data.units[0]?.id || '',
      driverId: drivers[0]?.id || '',
      routeId: data.routes[0]?.id || '',
      retase: '1',
      jenisBbm: 'Solar Subsidi',
      liter: '',
      hargaPerLiter: String(FUEL_PRICES['Solar Subsidi']),
      noNota: '',
      keterangan: '',
    });
    setModalOpen(true);
  };

  const openEdit = (b: BbmLog) => {
    setErrors({});
    setForm({
      id: b.id,
      tanggal: b.tanggal,
      unitId: b.unitId,
      driverId: b.driverId,
      routeId: b.routeId,
      retase: String(b.retase),
      jenisBbm: b.jenisBbm,
      liter: String(b.liter),
      hargaPerLiter: String(b.hargaPerLiter),
      noNota: b.noNota,
      keterangan: b.keterangan,
    });
    setModalOpen(true);
  };

  const liveTotalBiaya = Math.round(
    (Number(form.liter) || 0) * (Number(form.hargaPerLiter) || 0)
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    const liter = Number(form.liter);
    const harga = Number(form.hargaPerLiter);
    const retase = Number(form.retase);

    if (!form.tanggal) errs.tanggal = 'Tanggal wajib diisi.';
    if (!form.unitId) errs.unitId = 'Unit wajib dipilih.';
    if (!form.driverId) errs.driverId = 'Driver wajib dipilih.';
    if (Number.isNaN(retase) || retase < 1) errs.retase = 'Retase minimal 1.';
    if (Number.isNaN(liter) || liter <= 0) errs.liter = 'Jumlah liter harus lebih dari 0.';
    if (Number.isNaN(harga) || harga <= 0) errs.hargaPerLiter = 'Harga per liter harus lebih dari 0.';

    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }

    saveBbm({
      id: form.id,
      tanggal: form.tanggal,
      unitId: form.unitId,
      driverId: form.driverId,
      routeId: form.routeId,
      retase,
      jenisBbm: form.jenisBbm,
      liter,
      hargaPerLiter: harga,
      totalBiaya: Math.round(liter * harga),
      noNota: form.noNota.trim() || '-',
      keterangan: form.keterangan.trim(),
    });
    setModalOpen(false);
  };

  const handleExportCsv = () => {
    exportToCsv(
      `laporan-bbm-${todayISO()}.csv`,
      [
        'Tanggal',
        'No. Polisi',
        'Driver',
        'Tujuan/Rute',
        'Retase',
        'Jenis BBM',
        'Liter',
        'Harga/Liter',
        'Total Biaya (Rp)',
        'No. Nota/SPBU',
        'Keterangan',
      ],
      filteredLogs.map((b) => [
        b.tanggal,
        data.units.find((u) => u.id === b.unitId)?.nopol || '-',
        data.personnel.find((p) => p.id === b.driverId)?.nama || '-',
        data.routes.find((r) => r.id === b.routeId)?.namaTujuan || '-',
        b.retase,
        b.jenisBbm,
        b.liter,
        b.hargaPerLiter,
        b.totalBiaya,
        b.noNota,
        b.keterangan,
      ])
    );
  };

  return (
    <div className="space-y-5">
      {/* Header & Tabs */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1 bg-[var(--bg-subtle)] p-1 w-fit no-print">
          <button
            type="button"
            onClick={() => setTab('logs')}
            className={`px-3.5 py-2 text-xs font-semibold transition-colors ${
              tab === 'logs'
                ? 'bg-[var(--accent)] text-white'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Daftar Transaksi BBM
          </button>
          <button
            type="button"
            onClick={() => setTab('recap')}
            className={`px-3.5 py-2 text-xs font-semibold transition-colors ${
              tab === 'recap'
                ? 'bg-[var(--accent)] text-white'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Rekap per Unit
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print">
          {can('crud_bbm') && (
            <>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => downloadExcelTemplate('bbm')}
              >
                <Download className="w-3.5 h-3.5" />
                Template Excel
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setImportOpen(true)}
              >
                <Upload className="w-3.5 h-3.5" />
                Impor Excel / CSV
              </Button>
            </>
          )}
          <Button variant="secondary" size="sm" onClick={handleExportCsv}>
            <Download className="w-3.5 h-3.5" />
            Ekspor CSV
          </Button>
          <Button variant="secondary" size="sm" onClick={() => window.print()}>
            <Printer className="w-3.5 h-3.5" />
            Cetak
          </Button>
          {can('crud_bbm') && (
            <Button size="sm" onClick={openCreate}>
              <Plus className="w-4 h-4" />
              Catat BBM
            </Button>
          )}
        </div>
      </div>

      {/* Fast Desktop Inline Quick Entry */}
      {can('crud_bbm') && tab === 'logs' && (
        <Card className="no-print hidden lg:block">
          <form onSubmit={handleQuickSubmit} className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[var(--text-primary)]">
                Input Cepat BBM (Tekan Enter untuk simpan)
              </span>
              <span className="font-mono-num text-xs font-bold text-[var(--text-primary)]">
                Total: {formatRupiah(Math.round((Number(quick.liter) || 0) * (Number(quick.hargaPerLiter) || 0)))}
              </span>
            </div>
            <div className="grid grid-cols-12 gap-2 items-end">
              <div className="col-span-2">
                <Input
                  label="Tanggal"
                  type="date"
                  value={quick.tanggal}
                  onChange={(e) => setQuick({ ...quick, tanggal: e.target.value })}
                  required
                />
              </div>
              <div className="col-span-2">
                <Select
                  label="Unit"
                  value={quick.unitId}
                  onChange={(e) => setQuick({ ...quick, unitId: e.target.value })}
                  required
                >
                  <option value="">Pilih Unit</option>
                  {data.units.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.nopol}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="col-span-2">
                <Select
                  label="Driver"
                  value={quick.driverId}
                  onChange={(e) => setQuick({ ...quick, driverId: e.target.value })}
                >
                  <option value="">Pilih Driver</option>
                  {drivers.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.nama}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="col-span-1">
                <Input
                  label="Ret"
                  type="number"
                  min="1"
                  value={quick.retase}
                  onChange={(e) => setQuick({ ...quick, retase: e.target.value })}
                  className="font-mono-num"
                  required
                />
              </div>
              <div className="col-span-1">
                <Input
                  label="Liter"
                  type="number"
                  min="1"
                  step="0.5"
                  value={quick.liter}
                  onChange={(e) => setQuick({ ...quick, liter: e.target.value })}
                  placeholder="160"
                  className="font-mono-num"
                  required
                />
              </div>
              <div className="col-span-1">
                <Input
                  label="Harga/L"
                  type="number"
                  min="1"
                  value={quick.hargaPerLiter}
                  onChange={(e) => setQuick({ ...quick, hargaPerLiter: e.target.value })}
                  className="font-mono-num"
                  required
                />
              </div>
              <div className="col-span-2">
                <Input
                  label="No. Nota"
                  value={quick.noNota}
                  onChange={(e) => setQuick({ ...quick, noNota: e.target.value })}
                  placeholder="SPBU-001"
                  className="font-mono-num"
                />
              </div>
              <div className="col-span-1">
                <Button type="submit" size="md" className="w-full" disabled={quickSaving}>
                  {quickSaving ? '...' : 'Simpan'}
                </Button>
              </div>
            </div>
          </form>
        </Card>
      )}

      {/* Filters & Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Card className="lg:col-span-5 no-print">
          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Filter Unit"
              value={unitFilter}
              onChange={(e) => setUnitFilter(e.target.value)}
            >
              <option value="ALL">Semua Unit</option>
              {data.units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nopol}
                </option>
              ))}
            </Select>
            <Select
              label="Rentang Waktu"
              value={periodFilter}
              onChange={(e) =>
                setPeriodFilter(e.target.value as 'ALL' | 'Harian' | 'Mingguan' | 'Bulanan')
              }
            >
              <option value="ALL">Semua Waktu</option>
              <option value="Harian">Hari Ini</option>
              <option value="Mingguan">7 Hari Terakhir</option>
              <option value="Bulanan">Bulan Berjalan</option>
            </Select>
          </div>
        </Card>

        <div className="lg:col-span-7 grid grid-cols-3 gap-3">
          <Card padded={false} className="p-4 flex flex-col justify-center">
            <div className="text-xs text-[var(--text-muted)]">Total Konsumsi</div>
            <div className="font-mono-num text-lg font-bold mt-1">
              {formatNumber(summary.liter)} L
            </div>
          </Card>
          <Card padded={false} className="p-4 flex flex-col justify-center">
            <div className="text-xs text-[var(--text-muted)]">Total Biaya BBM</div>
            <div className="font-mono-num text-lg font-bold text-[var(--danger)] mt-1">
              {formatRupiah(summary.biaya)}
            </div>
          </Card>
          <Card padded={false} className="p-4 flex flex-col justify-center">
            <div className="text-xs text-[var(--text-muted)]">Rata-rata Armada</div>
            <div className="font-mono-num text-lg font-bold text-[var(--accent)] mt-1">
              {formatNumber(fleetAvgLiterPerRet, 1)} L/Ret
            </div>
          </Card>
        </div>
      </div>

      {/* Tab 1: Logs */}
      {tab === 'logs' ? (
        filteredLogs.length === 0 ? (
          <EmptyState
            title="Belum ada transaksi BBM"
            description="Catat pengisian bahan bakar armada untuk memantau efisiensi per retase."
            icon={<Fuel className="w-5 h-5" />}
            actionLabel={can('crud_bbm') ? 'Catat BBM' : undefined}
            onAction={can('crud_bbm') ? openCreate : undefined}
          />
        ) : (
          <Card padded={false} className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                    <th className="py-3.5 px-4 font-semibold">Tanggal</th>
                    <th className="py-3.5 px-4 font-semibold">Unit & Driver</th>
                    <th className="py-3.5 px-4 font-semibold">Rute / Retase</th>
                    <th className="py-3.5 px-4 font-semibold">Jenis BBM</th>
                    <th className="py-3.5 px-4 font-semibold text-right">Liter</th>
                    <th className="py-3.5 px-4 font-semibold text-right">Total Biaya</th>
                    <th className="py-3.5 px-4 font-semibold">Efisiensi</th>
                    <th className="py-3.5 px-4 font-semibold">No. Nota</th>
                    {can('crud_bbm') && (
                      <th className="py-3.5 px-4 font-semibold text-right no-print">Aksi</th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {filteredLogs.map((b) => {
                    const unit = data.units.find((u) => u.id === b.unitId);
                    const driver = data.personnel.find((p) => p.id === b.driverId);
                    const route = data.routes.find((r) => r.id === b.routeId);
                    const lPerRet = b.liter / Math.max(1, b.retase);
                    const isWaste = lPerRet > fleetAvgLiterPerRet * 1.2;

                    return (
                      <tr
                        key={b.id}
                        className="even:bg-[var(--bg-canvas)]/60 hover:bg-[var(--bg-subtle)]/70 transition-colors"
                      >
                        <td className="py-3.5 px-4 font-mono-num whitespace-nowrap">
                          {formatShortDate(b.tanggal)}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="font-mono-num font-semibold text-[var(--text-primary)]">
                            {unit?.nopol || '-'}
                          </div>
                          <div className="text-[11px] text-[var(--text-muted)]">
                            {driver?.nama || '-'}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div>{route?.namaTujuan || '-'}</div>
                          <div className="font-mono-num text-[11px] text-[var(--text-muted)]">
                            {b.retase} Ret
                          </div>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">{b.jenisBbm}</td>
                        <td className="py-3.5 px-4 text-right font-mono-num font-medium whitespace-nowrap">
                          {formatNumber(b.liter)} L
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono-num font-semibold whitespace-nowrap">
                          {formatRupiah(b.totalBiaya)}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono-num">
                              {formatNumber(lPerRet, 1)} L/Ret
                            </span>
                            {isWaste && (
                              <Badge tone="warning">
                                <AlertTriangle className="w-3 h-3" />
                                Indikasi Boros
                              </Badge>
                            )}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 font-mono-num text-[11px] text-[var(--text-muted)]">
                          {b.noNota}
                        </td>
                        {can('crud_bbm') && (
                          <td className="py-3.5 px-4 text-right whitespace-nowrap no-print">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => openEdit(b)}
                                className="p-2 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                                title="Edit BBM"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (window.confirm('Hapus catatan BBM ini?')) {
                                    deleteBbm(b.id);
                                  }
                                }}
                                className="p-2 text-[var(--danger)] hover:bg-[var(--danger-soft)]"
                                title="Hapus BBM"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        )
      ) : (
        <Card padded={false} className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                  <th className="py-3.5 px-4 font-semibold">No. Polisi</th>
                  <th className="py-3.5 px-4 font-semibold">Jenis Tangki</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Jml Pengisian</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Total Retase</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Total Liter</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Rata-rata L/Ret</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Total Biaya BBM</th>
                  <th className="py-3.5 px-4 font-semibold">Status Kontrol</th>
                </tr>
              </thead>
              <tbody>
                {unitRecap.map((row) => (
                  <tr
                    key={row.unit.id}
                    className="even:bg-[var(--bg-canvas)]/60 hover:bg-[var(--bg-subtle)]/70 transition-colors"
                  >
                    <td className="py-3.5 px-4 font-mono-num font-bold">{row.unit.nopol}</td>
                    <td className="py-3.5 px-4 text-[var(--text-secondary)]">
                      {row.unit.jenisTangki}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-num">{row.count}</td>
                    <td className="py-3.5 px-4 text-right font-mono-num">
                      {row.totalRetase} Ret
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-num font-semibold">
                      {formatNumber(row.totalLiter)} L
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-num">
                      {row.count > 0 ? `${formatNumber(row.avgLiterPerRet, 1)} L` : '-'}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-num font-bold">
                      {formatRupiah(row.totalBiaya)}
                    </td>
                    <td className="py-3.5 px-4">
                      {row.count === 0 ? (
                        <Badge tone="neutral">Belum Ada Data</Badge>
                      ) : row.isHigh ? (
                        <Badge tone="warning">Perlu Evaluasi</Badge>
                      ) : (
                        <Badge tone="success">Normal</Badge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Modal Form */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={form.id ? 'Ubah Transaksi BBM' : 'Catat Pengisian BBM'}
        subtitle="Tautkan pengeluaran BBM dengan unit dan retase untuk kontrol efisiensi."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Tanggal"
              type="date"
              value={form.tanggal}
              onChange={(e) => setForm({ ...form, tanggal: e.target.value })}
              error={errors.tanggal}
              required
            />
            <Select
              label="Unit (No. Polisi)"
              value={form.unitId}
              onChange={(e) => setForm({ ...form, unitId: e.target.value })}
              error={errors.unitId}
              required
            >
              {data.units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nopol} ({u.jenisTangki})
                </option>
              ))}
            </Select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Select
              label="Driver"
              value={form.driverId}
              onChange={(e) => setForm({ ...form, driverId: e.target.value })}
              error={errors.driverId}
              required
            >
              {drivers.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.nama}
                </option>
              ))}
            </Select>
            <Select
              label="Tujuan / Rute"
              value={form.routeId}
              onChange={(e) => setForm({ ...form, routeId: e.target.value })}
            >
              {data.routes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.namaTujuan} ({r.lokasi})
                </option>
              ))}
            </Select>
            <Input
              label="Retase (Rit)"
              type="number"
              min="1"
              value={form.retase}
              onChange={(e) => setForm({ ...form, retase: e.target.value })}
              error={errors.retase}
              className="font-mono-num"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Select
              label="Jenis BBM"
              value={form.jenisBbm}
              onChange={(e) => {
                const jb = e.target.value as FuelType;
                setForm({
                  ...form,
                  jenisBbm: jb,
                  hargaPerLiter: String(FUEL_PRICES[jb]),
                });
              }}
            >
              <option value="Solar Subsidi">Solar Subsidi</option>
              <option value="Dexlite">Dexlite</option>
              <option value="Pertamina Dex">Pertamina Dex</option>
            </Select>
            <Input
              label="Jumlah Liter"
              type="number"
              min="0"
              step="0.5"
              value={form.liter}
              onChange={(e) => setForm({ ...form, liter: e.target.value })}
              error={errors.liter}
              className="font-mono-num"
              placeholder="Contoh: 165"
              required
            />
            <Input
              label="Harga per Liter (Rp)"
              type="number"
              min="0"
              value={form.hargaPerLiter}
              onChange={(e) => setForm({ ...form, hargaPerLiter: e.target.value })}
              error={errors.hargaPerLiter}
              className="font-mono-num"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Nomor Nota / SPBU"
              value={form.noNota}
              onChange={(e) => setForm({ ...form, noNota: e.target.value })}
              placeholder="SPBU-64.788-XXXX"
              className="font-mono-num"
            />
            <Input
              label="Keterangan"
              value={form.keterangan}
              onChange={(e) => setForm({ ...form, keterangan: e.target.value })}
              placeholder="Catatan kondisi rute / pengisian"
            />
          </div>

          <div className="p-4 bg-[var(--bg-canvas)] flex items-center justify-between">
            <span className="text-xs font-semibold text-[var(--text-secondary)]">
              Total Biaya BBM
            </span>
            <span className="font-mono-num text-base font-bold text-[var(--text-primary)]">
              {formatRupiah(liveTotalBiaya)}
            </span>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit">Simpan Laporan BBM</Button>
          </div>
        </form>
      </Modal>

      <ImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        entity="bbm"
        title="Impor Laporan BBM (Excel / CSV)"
        onImport={(rows) => bulkImport('bbm', rows)}
      />
    </div>
  );
};
