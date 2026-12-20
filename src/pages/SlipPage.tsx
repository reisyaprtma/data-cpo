import React, { useMemo, useState } from 'react';
import {
  Plus,
  Download,
  Printer,
  Check,
  X,
  Pencil,
  Trash2,
  Image as ImageIcon,
  Upload,
  FileSpreadsheet,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { SlipDisbursement } from '../types';
import {
  calcSlipTotals,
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

interface SlipFormState {
  id?: string;
  kodeTransaksi: string;
  tglCair: string;
  routeId: string;
  unitId: string;
  upahOt: string;
  totalUnitNaik: string;
  retase: string;
  volumeKg: string;
  potonganSlip: string;
  catatanPotongan: string;
  pph23Rate: string;
  buktiFoto?: string;
}

export const SlipPage: React.FC = () => {
  const { data, can, saveSlip, deleteSlip, approveSlip, bulkImport } = useApp();

  const [search, setSearch] = useState('');
  const [routeFilter, setRouteFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [quickSaving, setQuickSaving] = useState(false);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const defaultRoute = data.routes[0];
  const makeNextCode = () => {
    const now = new Date();
    const ym = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
    const num = String(data.slips.length + 1).padStart(3, '0');
    return `SLP-${ym}-${num}`;
  };

  const [form, setForm] = useState<SlipFormState>({
    kodeTransaksi: makeNextCode(),
    tglCair: todayISO(),
    routeId: defaultRoute?.id || '',
    unitId: '',
    upahOt: String(defaultRoute?.tarifPerKg || 330),
    totalUnitNaik: '1',
    retase: '1',
    volumeKg: '20000',
    potonganSlip: '0',
    catatanPotongan: '',
    pph23Rate: '2',
  });

  const [quick, setQuick] = useState({
    tglCair: todayISO(),
    routeId: defaultRoute?.id || '',
    unitId: '',
    upahOt: String(defaultRoute?.tarifPerKg || 330),
    totalUnitNaik: '1',
    retase: '1',
    volumeKg: '',
    potonganSlip: '0',
    pph23Rate: '2',
  });

  const quickCalc = useMemo(
    () =>
      calcSlipTotals({
        volumeKg: Number(quick.volumeKg),
        upahOt: Number(quick.upahOt),
        potonganSlip: Number(quick.potonganSlip),
        pph23Rate: Number(quick.pph23Rate),
      }),
    [quick.volumeKg, quick.upahOt, quick.potonganSlip, quick.pph23Rate]
  );

  const handleQuickSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const vol = Number(quick.volumeKg);
    const upah = Number(quick.upahOt);
    if (!quick.routeId || Number.isNaN(vol) || vol <= 0 || Number.isNaN(upah) || upah <= 0) {
      return;
    }
    setQuickSaving(true);
    await saveSlip({
      kodeTransaksi: makeNextCode(),
      tglCair: quick.tglCair || todayISO(),
      routeId: quick.routeId,
      unitId: quick.unitId || undefined,
      upahOt: upah,
      totalUnitNaik: Math.max(1, Number(quick.totalUnitNaik) || 1),
      retase: Math.max(1, Number(quick.retase) || 1),
      volumeKg: vol,
      totalPencairan: quickCalc.totalPencairan,
      potonganSlip: Math.max(0, Number(quick.potonganSlip) || 0),
      catatanPotongan: '',
      pph23Rate: Math.max(0, Number(quick.pph23Rate) || 2),
      pph23: quickCalc.pph23,
      totalPembayaran: quickCalc.totalPembayaran,
      statusApproval: 'Menunggu',
    });
    setQuickSaving(false);
    setQuick((prev) => ({ ...prev, volumeKg: '', potonganSlip: '0' }));
  };

  const openCreate = () => {
    setErrors({});
    const rt = data.routes[0];
    setForm({
      kodeTransaksi: makeNextCode(),
      tglCair: todayISO(),
      routeId: rt?.id || '',
      unitId: '',
      upahOt: String(rt?.tarifPerKg || 0),
      totalUnitNaik: '1',
      retase: '1',
      volumeKg: '',
      potonganSlip: '0',
      catatanPotongan: '',
      pph23Rate: '2',
      buktiFoto: undefined,
    });
    setModalOpen(true);
  };

  const openEdit = (s: SlipDisbursement) => {
    setErrors({});
    setForm({
      id: s.id,
      kodeTransaksi: s.kodeTransaksi,
      tglCair: s.tglCair,
      routeId: s.routeId,
      unitId: s.unitId || '',
      upahOt: String(s.upahOt),
      totalUnitNaik: String(s.totalUnitNaik),
      retase: String(s.retase),
      volumeKg: String(s.volumeKg),
      potonganSlip: String(s.potonganSlip),
      catatanPotongan: s.catatanPotongan || '',
      pph23Rate: String(s.pph23Rate),
      buktiFoto: s.buktiFoto,
    });
    setModalOpen(true);
  };

  const handleRouteChange = (routeId: string) => {
    const rt = data.routes.find((r) => r.id === routeId);
    setForm((prev) => ({
      ...prev,
      routeId,
      upahOt: rt ? String(rt.tarifPerKg) : prev.upahOt,
    }));
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setErrors((prev) => ({ ...prev, buktiFoto: 'Ukuran file maksimal 2MB.' }));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setForm((prev) => ({ ...prev, buktiFoto: String(reader.result || '') }));
      setErrors((prev) => {
        const next = { ...prev };
        delete next.buktiFoto;
        return next;
      });
    };
    reader.readAsDataURL(file);
  };

  const liveCalc = useMemo(
    () =>
      calcSlipTotals({
        volumeKg: Number(form.volumeKg),
        upahOt: Number(form.upahOt),
        potonganSlip: Number(form.potonganSlip),
        pph23Rate: Number(form.pph23Rate),
      }),
    [form.volumeKg, form.upahOt, form.potonganSlip, form.pph23Rate]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    const upahOt = Number(form.upahOt);
    const totalUnitNaik = Number(form.totalUnitNaik);
    const retase = Number(form.retase);
    const volumeKg = Number(form.volumeKg);
    const potonganSlip = Number(form.potonganSlip);
    const pph23Rate = Number(form.pph23Rate);

    if (!form.tglCair) errs.tglCair = 'Tanggal cair wajib diisi.';
    if (!form.routeId) errs.routeId = 'Tujuan wajib dipilih.';
    if (Number.isNaN(upahOt) || upahOt <= 0) errs.upahOt = 'Upah/OT harus lebih dari 0.';
    if (Number.isNaN(totalUnitNaik) || totalUnitNaik < 1)
      errs.totalUnitNaik = 'Minimal 1 unit naik.';
    if (Number.isNaN(retase) || retase < 1) errs.retase = 'Minimal 1 retase.';
    if (Number.isNaN(volumeKg) || volumeKg <= 0)
      errs.volumeKg = 'Volume angkut (kg) harus lebih dari 0.';
    if (Number.isNaN(potonganSlip) || potonganSlip < 0)
      errs.potonganSlip = 'Potongan tidak boleh negatif.';
    if (Number.isNaN(pph23Rate) || pph23Rate < 0 || pph23Rate > 100)
      errs.pph23Rate = 'Tarif PPh 23 harus antara 0 sampai 100%.';

    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }

    const existing = form.id ? data.slips.find((x) => x.id === form.id) : undefined;
    saveSlip({
      id: form.id,
      kodeTransaksi: form.kodeTransaksi.trim() || makeNextCode(),
      tglCair: form.tglCair,
      routeId: form.routeId,
      unitId: form.unitId || undefined,
      upahOt,
      totalUnitNaik,
      retase,
      volumeKg,
      totalPencairan: liveCalc.totalPencairan,
      potonganSlip,
      catatanPotongan: form.catatanPotongan.trim(),
      pph23Rate,
      pph23: liveCalc.pph23,
      totalPembayaran: liveCalc.totalPembayaran,
      statusApproval: existing?.statusApproval || 'Menunggu',
      approvedBy: existing?.approvedBy,
      approvedAt: existing?.approvedAt,
      buktiFoto: form.buktiFoto,
    });
    setModalOpen(false);
  };

  const filtered = useMemo(() => {
    return data.slips.filter((s) => {
      if (routeFilter !== 'ALL' && s.routeId !== routeFilter) return false;
      if (statusFilter !== 'ALL' && s.statusApproval !== statusFilter) return false;
      if (dateFrom && s.tglCair < dateFrom) return false;
      if (dateTo && s.tglCair > dateTo) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const rt = data.routes.find((r) => r.id === s.routeId);
        const hay = `${s.kodeTransaksi} ${rt?.namaTujuan || ''} ${rt?.lokasi || ''} ${s.catatanPotongan || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data.slips, data.routes, routeFilter, statusFilter, dateFrom, dateTo, search]);

  const totals = useMemo(() => {
    return filtered.reduce(
      (acc, s) => ({
        volume: acc.volume + s.volumeKg,
        bruto: acc.bruto + s.totalPencairan,
        potongan: acc.potongan + s.potonganSlip,
        pph23: acc.pph23 + s.pph23,
        netto: acc.netto + s.totalPembayaran,
      }),
      { volume: 0, bruto: 0, potongan: 0, pph23: 0, netto: 0 }
    );
  }, [filtered]);

  const handleExportCsv = () => {
    exportToCsv(
      `rekap-pencairan-slip-${todayISO()}.csv`,
      [
        'Kode Transaksi',
        'Tanggal Cair',
        'Tujuan',
        'Lokasi',
        'Upah/OT (Rp/kg)',
        'Unit Naik',
        'Retase',
        'Volume (kg)',
        'Total Pencairan (Rp)',
        'Potongan Slip (Rp)',
        'PPh 23 (%)',
        'PPh 23 (Rp)',
        'Total Pembayaran Bersih (Rp)',
        'Status Approval',
      ],
      filtered.map((s) => {
        const rt = data.routes.find((r) => r.id === s.routeId);
        return [
          s.kodeTransaksi,
          s.tglCair,
          rt?.namaTujuan || '-',
          rt?.lokasi || '-',
          s.upahOt,
          s.totalUnitNaik,
          s.retase,
          s.volumeKg,
          s.totalPencairan,
          s.potonganSlip,
          s.pph23Rate,
          s.pph23,
          s.totalPembayaran,
          s.statusApproval,
        ];
      })
    );
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <p className="text-sm text-[var(--text-secondary)]">
            Catat pencairan slip angkutan CPO beserta potongan dan PPh Pasal 23.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print">
          {can('crud_slip') && (
            <>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => downloadExcelTemplate('slips')}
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
            Cetak / PDF
          </Button>
          {can('crud_slip') && (
            <Button size="sm" onClick={openCreate}>
              <Plus className="w-4 h-4" />
              Form Lengkap
            </Button>
          )}
        </div>
      </div>

      {/* Fast Desktop Inline Quick Entry */}
      {can('crud_slip') && (
        <Card className="no-print hidden lg:block">
          <form onSubmit={handleQuickSubmit} className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[var(--text-primary)]">
                Input Cepat Baris (Tekan Enter untuk simpan)
              </span>
              <span className="font-mono-num text-xs text-[var(--text-secondary)]">
                Bruto: <strong>{formatRupiah(quickCalc.totalPencairan)}</strong> / PPh 23:{' '}
                <strong className="text-[var(--warning)]">
                  -{formatRupiah(quickCalc.pph23)}
                </strong>{' '}
                / Bersih:{' '}
                <strong className="text-[var(--success)]">
                  {formatRupiah(quickCalc.totalPembayaran)}
                </strong>
              </span>
            </div>
            <div className="grid grid-cols-12 gap-2 items-end">
              <div className="col-span-2">
                <Input
                  label="Tgl Cair"
                  type="date"
                  value={quick.tglCair}
                  onChange={(e) => setQuick({ ...quick, tglCair: e.target.value })}
                  required
                />
              </div>
              <div className="col-span-2">
                <Select
                  label="Tujuan"
                  value={quick.routeId}
                  onChange={(e) => {
                    const rt = data.routes.find((r) => r.id === e.target.value);
                    setQuick({
                      ...quick,
                      routeId: e.target.value,
                      upahOt: rt ? String(rt.tarifPerKg) : quick.upahOt,
                    });
                  }}
                  required
                >
                  <option value="">Pilih</option>
                  {data.routes.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.namaTujuan} ({r.lokasi})
                    </option>
                  ))}
                </Select>
              </div>
              <div className="col-span-2">
                <Select
                  label="Unit (Opsional)"
                  value={quick.unitId}
                  onChange={(e) => setQuick({ ...quick, unitId: e.target.value })}
                >
                  <option value="">Gabungan</option>
                  {data.units.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.nopol}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="col-span-1">
                <Input
                  label="Upah/OT"
                  type="number"
                  min="1"
                  value={quick.upahOt}
                  onChange={(e) => setQuick({ ...quick, upahOt: e.target.value })}
                  className="font-mono-num"
                  required
                />
              </div>
              <div className="col-span-1">
                <Input
                  label="Unit"
                  type="number"
                  min="1"
                  value={quick.totalUnitNaik}
                  onChange={(e) => setQuick({ ...quick, totalUnitNaik: e.target.value })}
                  className="font-mono-num"
                  required
                />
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
                  label="Vol (kg)"
                  type="number"
                  min="1"
                  value={quick.volumeKg}
                  onChange={(e) => setQuick({ ...quick, volumeKg: e.target.value })}
                  placeholder="300"
                  className="font-mono-num"
                  required
                />
              </div>
              <div className="col-span-1">
                <Input
                  label="Potongan"
                  type="number"
                  min="0"
                  value={quick.potonganSlip}
                  onChange={(e) => setQuick({ ...quick, potonganSlip: e.target.value })}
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

      {/* Filters */}
      <Card className="no-print">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <Input
            label="Cari Kode / Tujuan"
            placeholder="SLP-202612..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <Select
            label="Tujuan (PKS)"
            value={routeFilter}
            onChange={(e) => setRouteFilter(e.target.value)}
          >
            <option value="ALL">Semua Tujuan</option>
            {data.routes.map((r) => (
              <option key={r.id} value={r.id}>
                {r.namaTujuan} ({r.lokasi})
              </option>
            ))}
          </Select>
          <Select
            label="Status Approval"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="ALL">Semua Status</option>
            <option value="Menunggu">Menunggu</option>
            <option value="Disetujui">Disetujui</option>
            <option value="Ditolak">Ditolak</option>
          </Select>
          <Input
            label="Dari Tanggal"
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
          />
          <Input
            label="Sampai Tanggal"
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
          />
        </div>
      </Card>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <Card padded={false} className="p-4">
          <div className="text-xs text-[var(--text-muted)]">Total Volume</div>
          <div className="font-mono-num text-base font-bold mt-1">
            {formatNumber(totals.volume)} kg
          </div>
        </Card>
        <Card padded={false} className="p-4">
          <div className="text-xs text-[var(--text-muted)]">Total Bruto</div>
          <div className="font-mono-num text-base font-bold mt-1">
            {formatRupiah(totals.bruto)}
          </div>
        </Card>
        <Card padded={false} className="p-4">
          <div className="text-xs text-[var(--text-muted)]">Total Potongan</div>
          <div className="font-mono-num text-base font-bold text-[var(--danger)] mt-1">
            {formatRupiah(totals.potongan)}
          </div>
        </Card>
        <Card padded={false} className="p-4">
          <div className="text-xs text-[var(--text-muted)]">Total PPh 23</div>
          <div className="font-mono-num text-base font-bold text-[var(--warning)] mt-1">
            {formatRupiah(totals.pph23)}
          </div>
        </Card>
        <Card padded={false} className="p-4 col-span-2 lg:col-span-1 bg-[var(--success-soft)]">
          <div className="text-xs font-medium text-[var(--success)]">Pembayaran Bersih</div>
          <div className="font-mono-num text-base font-bold text-[var(--success)] mt-1">
            {formatRupiah(totals.netto)}
          </div>
        </Card>
      </div>

      {/* Table */}
      {filtered.length === 0 ? (
        <EmptyState
          title="Belum ada data pencairan slip"
          description="Sesuaikan filter atau tambahkan transaksi pencairan slip baru."
          icon={<FileSpreadsheet className="w-5 h-5" />}
          actionLabel={can('crud_slip') ? 'Input Slip Baru' : undefined}
          onAction={can('crud_slip') ? openCreate : undefined}
        />
      ) : (
        <Card padded={false} className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                  <th className="py-3.5 px-4 font-semibold">Kode & Tgl</th>
                  <th className="py-3.5 px-4 font-semibold">Tujuan</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Upah/OT</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Unit / Ret</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Volume (kg)</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Bruto</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Potongan</th>
                  <th className="py-3.5 px-4 font-semibold text-right">PPh 23</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Pembayaran Bersih</th>
                  <th className="py-3.5 px-4 font-semibold">Status</th>
                  <th className="py-3.5 px-4 font-semibold text-right no-print">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((s) => {
                  const rt = data.routes.find((r) => r.id === s.routeId);
                  const statusTone =
                    s.statusApproval === 'Disetujui'
                      ? 'success'
                      : s.statusApproval === 'Ditolak'
                        ? 'danger'
                        : 'warning';
                  return (
                    <tr
                      key={s.id}
                      className="even:bg-[var(--bg-canvas)]/60 hover:bg-[var(--bg-subtle)]/70 transition-colors"
                    >
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="font-mono-num font-semibold text-[var(--text-primary)]">
                          {s.kodeTransaksi}
                        </div>
                        <div className="font-mono-num text-[11px] text-[var(--text-muted)]">
                          {formatShortDate(s.tglCair)}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-[var(--text-primary)]">
                          {rt?.namaTujuan || '-'}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)]">
                          {rt?.lokasi || ''}
                          {s.unitId && (
                            <span className="font-mono-num ml-1.5 text-[var(--accent)]">
                              ({data.units.find((u) => u.id === s.unitId)?.nopol || ''})
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-num whitespace-nowrap">
                        {formatRupiah(s.upahOt)}/kg
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-num whitespace-nowrap">
                        {s.totalUnitNaik} Unit / {s.retase} Ret
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-num font-medium whitespace-nowrap">
                        {formatNumber(s.volumeKg)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-num whitespace-nowrap">
                        {formatRupiah(s.totalPencairan)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-num text-[var(--danger)] whitespace-nowrap">
                        {s.potonganSlip > 0 ? `-${formatRupiah(s.potonganSlip)}` : '-'}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-num text-[var(--warning)] whitespace-nowrap">
                        -{formatRupiah(s.pph23)}
                        <div className="text-[10px] text-[var(--text-muted)]">
                          ({s.pph23Rate}%)
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-num font-bold text-[var(--success)] whitespace-nowrap">
                        {formatRupiah(s.totalPembayaran)}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <Badge tone={statusTone}>{s.statusApproval}</Badge>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap no-print">
                        <div className="inline-flex items-center gap-1">
                          {s.buktiFoto && (
                            <button
                              type="button"
                              onClick={() => setPhotoPreview(s.buktiFoto || null)}
                              className="p-2 text-[var(--accent)] hover:bg-[var(--accent-soft)]"
                              title="Lihat bukti foto slip"
                            >
                              <ImageIcon className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {can('approve_slip') && s.statusApproval === 'Menunggu' && (
                            <>
                              <button
                                type="button"
                                onClick={() => approveSlip(s.id, 'Disetujui')}
                                className="p-2 text-[var(--success)] hover:bg-[var(--success-soft)]"
                                title="Setujui Pencairan"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => approveSlip(s.id, 'Ditolak')}
                                className="p-2 text-[var(--danger)] hover:bg-[var(--danger-soft)]"
                                title="Tolak Pencairan"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                          {can('crud_slip') && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEdit(s)}
                                className="p-2 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                                title="Edit Slip"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (window.confirm(`Hapus slip ${s.kodeTransaksi}?`)) {
                                    deleteSlip(s.id);
                                  }
                                }}
                                className="p-2 text-[var(--danger)] hover:bg-[var(--danger-soft)]"
                                title="Hapus Slip"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={form.id ? 'Ubah Transaksi Pencairan Slip' : 'Input Pencairan Slip Baru'}
        subtitle="Total Pencairan, PPh Pasal 23, dan Pembayaran Bersih dihitung otomatis."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Kode Transaksi"
              value={form.kodeTransaksi}
              onChange={(e) => setForm({ ...form, kodeTransaksi: e.target.value })}
              className="font-mono-num"
              required
            />
            <Input
              label="Tanggal Cair"
              type="date"
              value={form.tglCair}
              onChange={(e) => setForm({ ...form, tglCair: e.target.value })}
              error={errors.tglCair}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Select
              label="Tujuan (PKS)"
              value={form.routeId}
              onChange={(e) => handleRouteChange(e.target.value)}
              error={errors.routeId}
              required
            >
              <option value="">Pilih Tujuan</option>
              {data.routes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.namaTujuan} ({r.lokasi}) : Rp{r.tarifPerKg}/kg
                </option>
              ))}
            </Select>
            <Select
              label="Unit / No. Polisi (Opsional)"
              value={form.unitId}
              onChange={(e) => setForm({ ...form, unitId: e.target.value })}
            >
              <option value="">Gabungan / Multi Unit</option>
              {data.units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nopol}
                </option>
              ))}
            </Select>
            <Input
              label="Upah / OT (Rp/kg)"
              type="number"
              min="0"
              step="1"
              value={form.upahOt}
              onChange={(e) => setForm({ ...form, upahOt: e.target.value })}
              error={errors.upahOt}
              className="font-mono-num"
              hint="Otomatis dari master tujuan"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              label="Total Unit Naik"
              type="number"
              min="1"
              value={form.totalUnitNaik}
              onChange={(e) => setForm({ ...form, totalUnitNaik: e.target.value })}
              error={errors.totalUnitNaik}
              className="font-mono-num"
              required
            />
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
            <Input
              label="Volume Angkut (kg)"
              type="number"
              min="0"
              value={form.volumeKg}
              onChange={(e) => setForm({ ...form, volumeKg: e.target.value })}
              error={errors.volumeKg}
              className="font-mono-num"
              placeholder="Contoh: 78400"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              label="Potongan Slip (Rp)"
              type="number"
              min="0"
              value={form.potonganSlip}
              onChange={(e) => setForm({ ...form, potonganSlip: e.target.value })}
              error={errors.potonganSlip}
              className="font-mono-num"
            />
            <Input
              label="Tarif PPh 23 (%)"
              type="number"
              min="0"
              max="100"
              step="0.1"
              value={form.pph23Rate}
              onChange={(e) => setForm({ ...form, pph23Rate: e.target.value })}
              error={errors.pph23Rate}
              className="font-mono-num"
            />
            <Input
              label="Catatan Potongan"
              value={form.catatanPotongan}
              onChange={(e) => setForm({ ...form, catatanPotongan: e.target.value })}
              placeholder="Susut / denda / lainnya"
            />
          </div>

          {/* Photo Proof Upload */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[var(--text-secondary)] block">
              Foto Bukti Slip Fisik (Opsional)
            </label>
            <div className="flex items-center gap-3">
              <label className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                {form.buktiFoto ? 'Ganti Foto Slip' : 'Unggah Foto Slip'}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
              </label>
              {form.buktiFoto && (
                <button
                  type="button"
                  onClick={() => setForm({ ...form, buktiFoto: undefined })}
                  className="text-xs text-[var(--danger)] hover:underline"
                >
                  Hapus Foto
                </button>
              )}
            </div>
            {errors.buktiFoto && (
              <p className="text-xs text-[var(--danger)]">{errors.buktiFoto}</p>
            )}
          </div>

          {/* Live Calculation Breakdown */}
          <div className="p-4 bg-[var(--bg-canvas)] space-y-2 text-xs">
            <div className="font-semibold text-[var(--text-muted)]">
              Rincian Kalkulasi Otomatis
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">
                Total Pencairan ({formatNumber(Number(form.volumeKg) || 0)} kg x{' '}
                {formatRupiah(Number(form.upahOt) || 0)})
              </span>
              <span className="font-mono-num font-semibold">
                {formatRupiah(liveCalc.totalPencairan)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">Potongan Slip</span>
              <span className="font-mono-num text-[var(--danger)]">
                -{formatRupiah(Number(form.potonganSlip) || 0)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">
                PPh Pasal 23 ({Number(form.pph23Rate) || 0}%)
              </span>
              <span className="font-mono-num text-[var(--warning)]">
                -{formatRupiah(liveCalc.pph23)}
              </span>
            </div>
            <div className="pt-2 flex justify-between items-center">
              <span className="font-bold text-[var(--text-primary)]">
                Total Pembayaran Bersih
              </span>
              <span className="font-mono-num text-base font-bold text-[var(--success)]">
                {formatRupiah(liveCalc.totalPembayaran)}
              </span>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setModalOpen(false)}
            >
              Batal
            </Button>
            <Button type="submit">Simpan Transaksi Slip</Button>
          </div>
        </form>
      </Modal>

      {/* Photo Preview Modal */}
      <Modal
        open={Boolean(photoPreview)}
        onClose={() => setPhotoPreview(null)}
        title="Bukti Foto Slip Fisik"
        maxWidth="md"
      >
        {photoPreview && (
          <img
            src={photoPreview}
            alt="Bukti slip fisik"
            className="w-full h-auto"
          />
        )}
      </Modal>

      <ImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        entity="slips"
        title="Impor Pencairan Slip (Excel / CSV)"
        onImport={(rows) => bulkImport('slips', rows)}
      />
    </div>
  );
};
