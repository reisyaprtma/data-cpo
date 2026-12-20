import React, { useMemo, useState } from 'react';
import {
  Plus,
  Wrench,
  Clock,
  CheckCircle2,
  Pencil,
  Trash2,
  Play,
  Printer,
  Upload,
  Download,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { WorkshopLog, WorkshopPart, WorkshopStatus } from '../types';
import {
  calcDowntimeDays,
  calcWorkshopCost,
  formatDateID,
  formatRupiah,
  formatShortDate,
  generateId,
  todayISO,
} from '../utils/format';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Input, Select, Textarea } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { EmptyState } from '../components/ui/EmptyState';
import { ImportModal } from '../components/ui/ImportModal';
import { downloadExcelTemplate } from '../utils/excel';

interface WorkshopFormState {
  id?: string;
  kodeServis: string;
  tglMasuk: string;
  tglSelesai: string;
  unitId: string;
  driverId: string;
  mechanicId: string;
  perbaikan: string;
  status: WorkshopStatus;
  parts: WorkshopPart[];
}

export const WorkshopPage: React.FC = () => {
  const { data, can, saveWorkshop, deleteWorkshop, updateWorkshopStatus, bulkImport } = useApp();

  const [tab, setTab] = useState<'logs' | 'timeline'>('logs');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [unitFilter, setUnitFilter] = useState<string>('ALL');
  const [timelineUnitId, setTimelineUnitId] = useState<string>(
    data.units[0]?.id || ''
  );

  const [modalOpen, setModalOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [quickSaving, setQuickSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const drivers = useMemo(
    () => data.personnel.filter((p) => p.peran === 'Driver'),
    [data.personnel]
  );
  const mechanics = useMemo(
    () => data.personnel.filter((p) => p.peran === 'Mekanik'),
    [data.personnel]
  );

  const makeNextCode = () => {
    const now = new Date();
    const ym = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
    const num = String(data.workshopLogs.length + 1).padStart(3, '0');
    return `SRV-${ym}-${num}`;
  };

  const [form, setForm] = useState<WorkshopFormState>({
    kodeServis: makeNextCode(),
    tglMasuk: todayISO(),
    tglSelesai: '',
    unitId: data.units[0]?.id || '',
    driverId: drivers[0]?.id || '',
    mechanicId: mechanics[0]?.id || '',
    perbaikan: '',
    status: 'Antre',
    parts: [],
  });

  const [quick, setQuick] = useState({
    tglMasuk: todayISO(),
    unitId: data.units[0]?.id || '',
    driverId: drivers[0]?.id || '',
    mechanicId: mechanics[0]?.id || '',
    perbaikan: '',
    sparepart: '',
    qty: '1',
    harga: '0',
    status: 'Antre' as WorkshopStatus,
  });

  const handleQuickSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quick.unitId || !quick.perbaikan.trim()) return;
    setQuickSaving(true);
    await saveWorkshop({
      kodeServis: makeNextCode(),
      tglMasuk: quick.tglMasuk || todayISO(),
      tglSelesai: quick.status === 'Selesai' ? todayISO() : undefined,
      unitId: quick.unitId,
      driverId: quick.driverId || '',
      mechanicId: quick.mechanicId || '',
      perbaikan: quick.perbaikan.trim(),
      status: quick.status,
      parts: quick.sparepart.trim()
        ? [
            {
              id: generateId('wp'),
              namaSparepart: quick.sparepart.trim(),
              qty: Math.max(1, Number(quick.qty) || 1),
              hargaSatuan: Math.max(0, Number(quick.harga) || 0),
            },
          ]
        : [],
    });
    setQuickSaving(false);
    setQuick((prev) => ({ ...prev, perbaikan: '', sparepart: '', qty: '1', harga: '0' }));
  };

  const openCreate = () => {
    setErrors({});
    setForm({
      kodeServis: makeNextCode(),
      tglMasuk: todayISO(),
      tglSelesai: '',
      unitId: data.units[0]?.id || '',
      driverId: drivers[0]?.id || '',
      mechanicId: mechanics[0]?.id || '',
      perbaikan: '',
      status: 'Antre',
      parts: [
        {
          id: generateId('wp'),
          sparepartId: '',
          namaSparepart: '',
          qty: 1,
          hargaSatuan: 0,
        },
      ],
    });
    setModalOpen(true);
  };

  const openEdit = (w: WorkshopLog) => {
    setErrors({});
    setForm({
      id: w.id,
      kodeServis: w.kodeServis,
      tglMasuk: w.tglMasuk,
      tglSelesai: w.tglSelesai || '',
      unitId: w.unitId,
      driverId: w.driverId,
      mechanicId: w.mechanicId,
      perbaikan: w.perbaikan,
      status: w.status,
      parts: w.parts.map((p) => ({ ...p })),
    });
    setModalOpen(true);
  };

  const addPartRow = () => {
    setForm((prev) => ({
      ...prev,
      parts: [
        ...prev.parts,
        {
          id: generateId('wp'),
          sparepartId: '',
          namaSparepart: '',
          qty: 1,
          hargaSatuan: 0,
        },
      ],
    }));
  };

  const removePartRow = (partId: string) => {
    setForm((prev) => ({
      ...prev,
      parts: prev.parts.filter((p) => p.id !== partId),
    }));
  };

  const handleSelectSparepart = (partId: string, sparepartId: string) => {
    const sp = data.spareparts.find((s) => s.id === sparepartId);
    setForm((prev) => ({
      ...prev,
      parts: prev.parts.map((p) =>
        p.id === partId
          ? {
              ...p,
              sparepartId,
              namaSparepart: sp ? sp.namaBarang : p.namaSparepart,
              hargaSatuan: sp ? sp.hargaStandar : p.hargaSatuan,
            }
          : p
      ),
    }));
  };

  const updatePartField = (
    partId: string,
    field: 'namaSparepart' | 'qty' | 'hargaSatuan',
    value: string
  ) => {
    setForm((prev) => ({
      ...prev,
      parts: prev.parts.map((p) =>
        p.id === partId
          ? {
              ...p,
              [field]: field === 'namaSparepart' ? value : Math.max(0, Number(value) || 0),
            }
          : p
      ),
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!form.tglMasuk) errs.tglMasuk = 'Tanggal masuk wajib diisi.';
    if (!form.unitId) errs.unitId = 'Unit wajib dipilih.';
    if (!form.perbaikan.trim()) errs.perbaikan = 'Deskripsi perbaikan wajib diisi.';
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }

    const cleanParts = form.parts.filter((p) => p.namaSparepart.trim() !== '');
    saveWorkshop({
      id: form.id,
      kodeServis: form.kodeServis.trim() || makeNextCode(),
      tglMasuk: form.tglMasuk,
      tglSelesai:
        form.status === 'Selesai'
          ? form.tglSelesai || todayISO()
          : form.tglSelesai || undefined,
      unitId: form.unitId,
      driverId: form.driverId,
      mechanicId: form.mechanicId,
      perbaikan: form.perbaikan.trim(),
      status: form.status,
      parts: cleanParts,
    });
    setModalOpen(false);
  };

  const filteredLogs = useMemo(() => {
    return data.workshopLogs.filter((w) => {
      if (statusFilter !== 'ALL' && w.status !== statusFilter) return false;
      if (unitFilter !== 'ALL' && w.unitId !== unitFilter) return false;
      return true;
    });
  }, [data.workshopLogs, statusFilter, unitFilter]);

  const timelineLogs = useMemo(() => {
    return data.workshopLogs
      .filter((w) => w.unitId === timelineUnitId)
      .sort((a, b) => b.tglMasuk.localeCompare(a.tglMasuk));
  }, [data.workshopLogs, timelineUnitId]);

  const timelineStats = useMemo(() => {
    const totalCost = timelineLogs.reduce((s, w) => s + calcWorkshopCost(w.parts), 0);
    const totalDowntime = timelineLogs.reduce(
      (s, w) => s + calcDowntimeDays(w.tglMasuk, w.tglSelesai),
      0
    );
    const partCount = new Map<string, number>();
    timelineLogs.forEach((w) =>
      w.parts.forEach((p) => {
        partCount.set(p.namaSparepart, (partCount.get(p.namaSparepart) || 0) + p.qty);
      })
    );
    let topPart = '-';
    let maxQty = 0;
    partCount.forEach((qty, name) => {
      if (qty > maxQty) {
        maxQty = qty;
        topPart = `${name} (${qty})`;
      }
    });
    return { totalCost, totalDowntime, topPart };
  }, [timelineLogs]);

  const statusTone = (st: WorkshopStatus) =>
    st === 'Selesai' ? 'success' : st === 'Proses' ? 'accent' : 'warning';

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
            Log Perbaikan
          </button>
          <button
            type="button"
            onClick={() => setTab('timeline')}
            className={`px-3.5 py-2 text-xs font-semibold transition-colors ${
              tab === 'timeline'
                ? 'bg-[var(--accent)] text-white'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Timeline Riwayat per Unit
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print">
          {can('crud_workshop') && (
            <>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => downloadExcelTemplate('workshop')}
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
          <Button variant="secondary" size="sm" onClick={() => window.print()}>
            <Printer className="w-3.5 h-3.5" />
            Cetak Riwayat
          </Button>
          {can('crud_workshop') && (
            <Button size="sm" onClick={openCreate}>
              <Plus className="w-4 h-4" />
              Catat Perbaikan
            </Button>
          )}
        </div>
      </div>

      {/* Fast Desktop Inline Quick Entry */}
      {can('crud_workshop') && tab === 'logs' && (
        <Card className="no-print hidden lg:block">
          <form onSubmit={handleQuickSubmit} className="space-y-3">
            <div className="text-xs font-bold text-[var(--text-primary)]">
              Input Cepat Perbengkelan (Tekan Enter untuk simpan)
            </div>
            <div className="grid grid-cols-12 gap-2 items-end">
              <div className="col-span-2">
                <Input
                  label="Tgl Masuk"
                  type="date"
                  value={quick.tglMasuk}
                  onChange={(e) => setQuick({ ...quick, tglMasuk: e.target.value })}
                  required
                />
              </div>
              <div className="col-span-2">
                <Select
                  label="Unit (Nopol)"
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
              <div className="col-span-3">
                <Input
                  label="Perbaikan"
                  value={quick.perbaikan}
                  onChange={(e) => setQuick({ ...quick, perbaikan: e.target.value })}
                  placeholder="Deskripsi perbaikan..."
                  required
                />
              </div>
              <div className="col-span-2">
                <Input
                  label="Sparepart (Opsional)"
                  value={quick.sparepart}
                  onChange={(e) => setQuick({ ...quick, sparepart: e.target.value })}
                  placeholder="Nama barang"
                />
              </div>
              <div className="col-span-1">
                <Input
                  label="Qty"
                  type="number"
                  min="1"
                  value={quick.qty}
                  onChange={(e) => setQuick({ ...quick, qty: e.target.value })}
                  className="font-mono-num"
                />
              </div>
              <div className="col-span-1">
                <Input
                  label="Harga"
                  type="number"
                  min="0"
                  value={quick.harga}
                  onChange={(e) => setQuick({ ...quick, harga: e.target.value })}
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

      {tab === 'logs' ? (
        <>
          <Card className="no-print">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-xl">
              <Select
                label="Filter No. Polisi"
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
                label="Status Perbaikan"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="ALL">Semua Status</option>
                <option value="Antre">Antre</option>
                <option value="Proses">Proses</option>
                <option value="Selesai">Selesai</option>
              </Select>
            </div>
          </Card>

          {filteredLogs.length === 0 ? (
            <EmptyState
              title="Belum ada log perbengkelan"
              description="Catat perbaikan armada dan penggantian sparepart di sini."
              icon={<Wrench className="w-5 h-5" />}
              actionLabel={can('crud_workshop') ? 'Catat Perbaikan' : undefined}
              onAction={can('crud_workshop') ? openCreate : undefined}
            />
          ) : (
            <Card padded={false} className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                      <th className="py-3.5 px-4 font-semibold">Kode & Tgl</th>
                      <th className="py-3.5 px-4 font-semibold">Unit (Nopol)</th>
                      <th className="py-3.5 px-4 font-semibold">Perbaikan & Sparepart</th>
                      <th className="py-3.5 px-4 font-semibold">Driver / Mekanik</th>
                      <th className="py-3.5 px-4 font-semibold text-right">Downtime</th>
                      <th className="py-3.5 px-4 font-semibold text-right">Biaya Part</th>
                      <th className="py-3.5 px-4 font-semibold">Status</th>
                      {can('crud_workshop') && (
                        <th className="py-3.5 px-4 font-semibold text-right no-print">Aksi</th>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredLogs.map((w) => {
                      const unit = data.units.find((u) => u.id === w.unitId);
                      const driver = data.personnel.find((p) => p.id === w.driverId);
                      const mech = data.personnel.find((p) => p.id === w.mechanicId);
                      const cost = calcWorkshopCost(w.parts);
                      const days = calcDowntimeDays(w.tglMasuk, w.tglSelesai);

                      return (
                        <tr
                          key={w.id}
                          className="even:bg-[var(--bg-canvas)]/60 hover:bg-[var(--bg-subtle)]/70 transition-colors"
                        >
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <div className="font-mono-num font-semibold">{w.kodeServis}</div>
                            <div className="font-mono-num text-[11px] text-[var(--text-muted)]">
                              {formatShortDate(w.tglMasuk)}
                              {w.tglSelesai ? ` s/d ${formatShortDate(w.tglSelesai)}` : ''}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => {
                                setTimelineUnitId(w.unitId);
                                setTab('timeline');
                              }}
                              className="font-mono-num font-bold text-[var(--accent)] hover:underline"
                            >
                              {unit?.nopol || '-'}
                            </button>
                          </td>
                          <td className="py-3.5 px-4 max-w-xs">
                            <div className="font-medium text-[var(--text-primary)]">
                              {w.perbaikan}
                            </div>
                            {w.parts.length > 0 && (
                              <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                                Sparepart:{' '}
                                {w.parts.map((p) => `${p.namaSparepart} (${p.qty})`).join(', ')}
                              </div>
                            )}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <div>D: {driver?.nama || '-'}</div>
                            <div className="text-[11px] text-[var(--text-muted)]">
                              M: {mech?.nama || '-'}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono-num whitespace-nowrap">
                            {days} hari
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono-num font-semibold whitespace-nowrap">
                            {formatRupiah(cost)}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <Badge tone={statusTone(w.status)}>{w.status}</Badge>
                          </td>
                          {can('crud_workshop') && (
                            <td className="py-3.5 px-4 text-right whitespace-nowrap no-print">
                              <div className="inline-flex items-center gap-1">
                                {w.status === 'Antre' && (
                                  <button
                                    type="button"
                                    onClick={() => updateWorkshopStatus(w.id, 'Proses')}
                                    className="p-2 text-[var(--accent)] hover:bg-[var(--accent-soft)]"
                                    title="Mulai Proses Perbaikan"
                                  >
                                    <Play className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                {w.status !== 'Selesai' && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateWorkshopStatus(w.id, 'Selesai', todayISO())
                                    }
                                    className="p-2 text-[var(--success)] hover:bg-[var(--success-soft)]"
                                    title="Tandai Selesai"
                                  >
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => openEdit(w)}
                                  className="p-2 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                                  title="Edit Log"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (window.confirm(`Hapus log servis ${w.kodeServis}?`)) {
                                      deleteWorkshop(w.id);
                                    }
                                  }}
                                  className="p-2 text-[var(--danger)] hover:bg-[var(--danger-soft)]"
                                  title="Hapus Log"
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
          )}
        </>
      ) : (
        /* Tab 2: Timeline per Unit */
        <div className="space-y-4">
          <Card className="no-print">
            <div className="max-w-sm">
              <Select
                label="Pilih Nomor Polisi Unit"
                value={timelineUnitId}
                onChange={(e) => setTimelineUnitId(e.target.value)}
              >
                {data.units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.nopol} ({u.jenisTangki})
                  </option>
                ))}
              </Select>
            </div>
          </Card>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <Card padded={false} className="p-4">
              <div className="text-xs text-[var(--text-muted)]">Total Riwayat Servis</div>
              <div className="font-mono-num text-xl font-bold mt-1">
                {timelineLogs.length}x
              </div>
            </Card>
            <Card padded={false} className="p-4">
              <div className="text-xs text-[var(--text-muted)]">Akumulasi Downtime</div>
              <div className="font-mono-num text-xl font-bold text-[var(--warning)] mt-1">
                {timelineStats.totalDowntime} hari
              </div>
            </Card>
            <Card padded={false} className="p-4">
              <div className="text-xs text-[var(--text-muted)]">Total Biaya Sparepart</div>
              <div className="font-mono-num text-xl font-bold text-[var(--danger)] mt-1">
                {formatRupiah(timelineStats.totalCost)}
              </div>
            </Card>
            <Card padded={false} className="p-4">
              <div className="text-xs text-[var(--text-muted)]">Komponen Paling Sering</div>
              <div className="text-xs font-semibold mt-1.5 text-[var(--text-primary)]">
                {timelineStats.topPart}
              </div>
            </Card>
          </div>

          {timelineLogs.length === 0 ? (
            <EmptyState
              title="Belum ada riwayat perbaikan untuk unit ini"
              description="Unit ini belum pernah tercatat masuk bengkel."
              icon={<Clock className="w-5 h-5" />}
            />
          ) : (
            <div className="space-y-3">
              {timelineLogs.map((w) => {
                const mech = data.personnel.find((p) => p.id === w.mechanicId);
                const driver = data.personnel.find((p) => p.id === w.driverId);
                return (
                  <Card key={w.id}>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono-num text-xs font-bold text-[var(--accent)]">
                            {w.kodeServis}
                          </span>
                          <Badge tone={statusTone(w.status)}>{w.status}</Badge>
                        </div>
                        <h4 className="text-sm font-bold text-[var(--text-primary)] mt-1.5">
                          {w.perbaikan}
                        </h4>
                        <div className="text-xs text-[var(--text-muted)] mt-1">
                          Masuk: <span className="font-mono-num">{formatDateID(w.tglMasuk)}</span>
                          {w.tglSelesai && (
                            <>
                              {' '}/ Selesai:{' '}
                              <span className="font-mono-num">{formatDateID(w.tglSelesai)}</span>
                            </>
                          )}{' '}
                          / Mekanik: {mech?.nama || '-'} / Driver: {driver?.nama || '-'}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-mono-num text-sm font-bold">
                          {formatRupiah(calcWorkshopCost(w.parts))}
                        </div>
                        <div className="font-mono-num text-[11px] text-[var(--text-muted)]">
                          Downtime {calcDowntimeDays(w.tglMasuk, w.tglSelesai)} hari
                        </div>
                      </div>
                    </div>

                    {w.parts.length > 0 && (
                      <div className="mt-4">
                        <div className="text-xs font-medium text-[var(--text-muted)] mb-2">
                          Sparepart Diganti
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                          {w.parts.map((p) => (
                            <div
                              key={p.id}
                              className="flex items-center justify-between px-3 py-2 bg-[var(--bg-canvas)]"
                            >
                              <span>
                                {p.namaSparepart}{' '}
                                <span className="font-mono-num text-[var(--text-muted)]">
                                  x{p.qty}
                                </span>
                              </span>
                              <span className="font-mono-num font-medium">
                                {formatRupiah(p.qty * p.hargaSatuan)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Modal Form */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={form.id ? 'Ubah Log Perbaikan' : 'Catat Perbaikan Armada'}
        subtitle="Catat pekerjaan bengkel, mekanik, dan daftar sparepart yang diganti."
        maxWidth="xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              label="Kode Servis"
              value={form.kodeServis}
              onChange={(e) => setForm({ ...form, kodeServis: e.target.value })}
              className="font-mono-num"
              required
            />
            <Input
              label="Tanggal Masuk"
              type="date"
              value={form.tglMasuk}
              onChange={(e) => setForm({ ...form, tglMasuk: e.target.value })}
              error={errors.tglMasuk}
              required
            />
            <Input
              label="Tanggal Selesai"
              type="date"
              value={form.tglSelesai}
              onChange={(e) => setForm({ ...form, tglSelesai: e.target.value })}
              hint="Kosongkan jika belum selesai"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <Select
              label="Unit (No. Polisi)"
              value={form.unitId}
              onChange={(e) => setForm({ ...form, unitId: e.target.value })}
              error={errors.unitId}
              required
            >
              {data.units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nopol}
                </option>
              ))}
            </Select>
            <Select
              label="Driver Pelapor"
              value={form.driverId}
              onChange={(e) => setForm({ ...form, driverId: e.target.value })}
            >
              {drivers.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.nama}
                </option>
              ))}
            </Select>
            <Select
              label="Mekanik"
              value={form.mechanicId}
              onChange={(e) => setForm({ ...form, mechanicId: e.target.value })}
            >
              {mechanics.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nama}
                </option>
              ))}
            </Select>
            <Select
              label="Status"
              value={form.status}
              onChange={(e) =>
                setForm({ ...form, status: e.target.value as WorkshopStatus })
              }
            >
              <option value="Antre">Antre</option>
              <option value="Proses">Proses</option>
              <option value="Selesai">Selesai</option>
            </Select>
          </div>

          <Textarea
            label="Deskripsi Perbaikan"
            rows={2}
            value={form.perbaikan}
            onChange={(e) => setForm({ ...form, perbaikan: e.target.value })}
            error={errors.perbaikan}
            placeholder="Daftar pekerjaan perbaikan yang dilakukan..."
            required
          />

          {/* Dynamic Parts Builder */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                Barang / Sparepart yang Diganti
              </span>
              <Button type="button" variant="secondary" size="sm" onClick={addPartRow}>
                <Plus className="w-3.5 h-3.5" />
                Tambah Item
              </Button>
            </div>

            <div className="space-y-2">
              {form.parts.map((part) => (
                <div
                  key={part.id}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-2 p-3 bg-[var(--bg-canvas)] items-end"
                >
                  <div className="sm:col-span-4">
                    <label className="text-[11px] text-[var(--text-muted)] block mb-1">
                      Pilih dari Master
                    </label>
                    <select
                      value={part.sparepartId || ''}
                      onChange={(e) => handleSelectSparepart(part.id, e.target.value)}
                      className="w-full rounded-[2px] border-0 bg-[var(--bg-surface)] px-2.5 py-2 text-xs flat-focus"
                    >
                      <option value="">Input Manual</option>
                      {data.spareparts.map((sp) => (
                        <option key={sp.id} value={sp.id}>
                          {sp.namaBarang}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-3">
                    <label className="text-[11px] text-[var(--text-muted)] block mb-1">
                      Nama Sparepart
                    </label>
                    <input
                      type="text"
                      value={part.namaSparepart}
                      onChange={(e) =>
                        updatePartField(part.id, 'namaSparepart', e.target.value)
                      }
                      placeholder="Nama barang"
                      className="w-full rounded-[2px] border-0 bg-[var(--bg-surface)] px-2.5 py-2 text-xs flat-focus"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="text-[11px] text-[var(--text-muted)] block mb-1">
                      Qty
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={part.qty}
                      onChange={(e) => updatePartField(part.id, 'qty', e.target.value)}
                      className="w-full rounded-[2px] border-0 bg-[var(--bg-surface)] px-2.5 py-2 text-xs font-mono-num flat-focus"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="text-[11px] text-[var(--text-muted)] block mb-1">
                      Harga Satuan
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={part.hargaSatuan}
                      onChange={(e) =>
                        updatePartField(part.id, 'hargaSatuan', e.target.value)
                      }
                      className="w-full rounded-[2px] border-0 bg-[var(--bg-surface)] px-2.5 py-2 text-xs font-mono-num flat-focus"
                    />
                  </div>
                  <div className="sm:col-span-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() => removePartRow(part.id)}
                      className="p-2 text-[var(--danger)] hover:bg-[var(--danger-soft)]"
                      aria-label="Hapus item sparepart"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="p-3.5 bg-[var(--bg-canvas)] flex items-center justify-between text-xs">
              <span className="font-semibold text-[var(--text-secondary)]">
                Estimasi Total Biaya Sparepart
              </span>
              <span className="font-mono-num text-sm font-bold">
                {formatRupiah(calcWorkshopCost(form.parts))}
              </span>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit">Simpan Log Perbaikan</Button>
          </div>
        </form>
      </Modal>

      <ImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        entity="workshop"
        title="Impor Laporan Perbengkelan (Excel / CSV)"
        onImport={(rows) => bulkImport('workshop', rows)}
      />
    </div>
  );
};
