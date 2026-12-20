import React, { useMemo, useState } from 'react';
import { Printer, Download, FileSpreadsheet, Fuel, Wrench, Layers } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  calcDowntimeDays,
  calcWorkshopCost,
  formatDateID,
  formatNumber,
  formatRupiah,
  formatShortDate,
  todayISO,
} from '../utils/format';
import { exportToCsv } from '../utils/export';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Select } from '../components/ui/Input';

type ReportType = 'combined' | 'slip' | 'bbm' | 'service';

export const ReportsPage: React.FC = () => {
  const { data, currentUser } = useApp();

  const [reportType, setReportType] = useState<ReportType>('combined');
  const [selectedUnitId, setSelectedUnitId] = useState<string>(
    data.units[0]?.id || ''
  );

  const selectedUnit = data.units.find((u) => u.id === selectedUnitId);

  const unitServiceLogs = useMemo(
    () =>
      data.workshopLogs
        .filter((w) => w.unitId === selectedUnitId)
        .sort((a, b) => b.tglMasuk.localeCompare(a.tglMasuk)),
    [data.workshopLogs, selectedUnitId]
  );

  const bbmByUnit = useMemo(() => {
    return data.units.map((u) => {
      const logs = data.bbmLogs.filter((b) => b.unitId === u.id);
      const liter = logs.reduce((s, b) => s + b.liter, 0);
      const biaya = logs.reduce((s, b) => s + b.totalBiaya, 0);
      const retase = logs.reduce((s, b) => s + Math.max(1, b.retase), 0);
      return { unit: u, count: logs.length, liter, biaya, retase };
    });
  }, [data.units, data.bbmLogs]);

  const handleExportCsv = () => {
    if (reportType === 'slip') {
      exportToCsv(
        `laporan-rekap-slip-pph23-${todayISO()}.csv`,
        ['Kode', 'Tanggal', 'Tujuan', 'Volume (kg)', 'Bruto', 'Potongan', 'PPh 23', 'Pembayaran Bersih'],
        data.slips.map((s) => [
          s.kodeTransaksi,
          s.tglCair,
          data.routes.find((r) => r.id === s.routeId)?.namaTujuan || '-',
          s.volumeKg,
          s.totalPencairan,
          s.potonganSlip,
          s.pph23,
          s.totalPembayaran,
        ])
      );
    } else if (reportType === 'bbm') {
      exportToCsv(
        `laporan-biaya-bbm-unit-${todayISO()}.csv`,
        ['No. Polisi', 'Jenis Tangki', 'Transaksi', 'Total Retase', 'Total Liter', 'Total Biaya BBM'],
        bbmByUnit.map((r) => [
          r.unit.nopol,
          r.unit.jenisTangki,
          r.count,
          r.retase,
          r.liter,
          r.biaya,
        ])
      );
    } else {
      exportToCsv(
        `kartu-servis-${selectedUnit?.nopol || 'unit'}-${todayISO()}.csv`,
        ['Kode Servis', 'Tgl Masuk', 'Tgl Selesai', 'Perbaikan', 'Status', 'Biaya Sparepart'],
        unitServiceLogs.map((w) => [
          w.kodeServis,
          w.tglMasuk,
          w.tglSelesai || '-',
          w.perbaikan,
          w.status,
          calcWorkshopCost(w.parts),
        ])
      );
    }
  };

  return (
    <div className="space-y-5">
      {/* Selector & Actions */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 no-print">
        <div className="flex flex-wrap items-center gap-1 bg-[var(--bg-subtle)] p-1">
          <button
            type="button"
            onClick={() => setReportType('combined')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold ${
              reportType === 'combined'
                ? 'bg-[var(--accent)] text-white'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            Laporan Terpadu (Slip + Bengkel)
          </button>
          <button
            type="button"
            onClick={() => setReportType('slip')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold ${
              reportType === 'slip'
                ? 'bg-[var(--accent)] text-white'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Rekap Pencairan & PPh 23
          </button>
          <button
            type="button"
            onClick={() => setReportType('bbm')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold ${
              reportType === 'bbm'
                ? 'bg-[var(--accent)] text-white'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Fuel className="w-3.5 h-3.5" />
            Biaya BBM per Unit
          </button>
          <button
            type="button"
            onClick={() => setReportType('service')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold ${
              reportType === 'service'
                ? 'bg-[var(--accent)] text-white'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Wrench className="w-3.5 h-3.5" />
            Kartu Riwayat Servis
          </button>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={handleExportCsv}>
            <Download className="w-3.5 h-3.5" />
            Ekspor CSV (Excel)
          </Button>
          <Button size="sm" onClick={() => window.print()}>
            <Printer className="w-3.5 h-3.5" />
            Cetak / Simpan PDF
          </Button>
        </div>
      </div>

      {(reportType === 'service' || reportType === 'combined') && (
        <div className="max-w-xs no-print">
          <Select
            label="Pilih Unit (No. Polisi)"
            value={selectedUnitId}
            onChange={(e) => setSelectedUnitId(e.target.value)}
          >
            {data.units.map((u) => (
              <option key={u.id} value={u.id}>
                {u.nopol} ({u.jenisTangki})
              </option>
            ))}
          </Select>
        </div>
      )}

      {/* Printable Report Sheet */}
      <Card className="space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-2 pb-2">
          <div>
            <div className="text-xs font-bold text-[var(--accent)]">
              CPO OPS: Laporan Operasional Resmi
            </div>
            <h2 className="text-lg font-bold text-[var(--text-primary)] mt-0.5">
              {reportType === 'combined'
                ? `Laporan Operasional Terpadu: Pencairan Slip & Perbengkelan (${selectedUnit?.nopol || 'Semua Unit'})`
                : reportType === 'slip'
                  ? 'Laporan Rekap Pencairan Slip & Rincian PPh Pasal 23'
                  : reportType === 'bbm'
                    ? 'Laporan Rekap Biaya BBM per Unit Armada'
                    : `Kartu Riwayat Servis Unit ${selectedUnit?.nopol || ''}`}
            </h2>
          </div>
          <div className="text-right text-xs text-[var(--text-muted)] font-mono-num">
            <div>Dicetak: {formatDateID(todayISO())}</div>
            <div>Oleh: {currentUser?.name}</div>
          </div>
        </div>

        {(reportType === 'slip' || reportType === 'combined') && (
          <div className="space-y-2">
            {reportType === 'combined' && (
              <h3 className="text-xs font-bold text-[var(--text-primary)]">
                1. Pencairan Slip & PPh Pasal 23
              </h3>
            )}
            <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                  <th className="py-3 px-3 font-semibold">Kode</th>
                  <th className="py-3 px-3 font-semibold">Tanggal</th>
                  <th className="py-3 px-3 font-semibold">Tujuan</th>
                  <th className="py-3 px-3 font-semibold text-right">Volume (kg)</th>
                  <th className="py-3 px-3 font-semibold text-right">Bruto</th>
                  <th className="py-3 px-3 font-semibold text-right">Potongan</th>
                  <th className="py-3 px-3 font-semibold text-right">PPh 23</th>
                  <th className="py-3 px-3 font-semibold text-right">Pembayaran Bersih</th>
                </tr>
              </thead>
              <tbody>
                {data.slips.map((s) => (
                  <tr key={s.id} className="even:bg-[var(--bg-canvas)]/60">
                    <td className="py-2.5 px-3 font-mono-num">{s.kodeTransaksi}</td>
                    <td className="py-2.5 px-3 font-mono-num">{formatShortDate(s.tglCair)}</td>
                    <td className="py-2.5 px-3">
                      {data.routes.find((r) => r.id === s.routeId)?.namaTujuan || '-'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-num">
                      {formatNumber(s.volumeKg)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-num">
                      {formatRupiah(s.totalPencairan)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-num">
                      {formatRupiah(s.potonganSlip)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-num">
                      {formatRupiah(s.pph23)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-num font-bold">
                      {formatRupiah(s.totalPembayaran)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="font-bold bg-[var(--bg-subtle)]">
                  <td colSpan={3} className="py-3 px-3">
                    TOTAL ({data.slips.length} Slip)
                  </td>
                  <td className="py-3 px-3 text-right font-mono-num">
                    {formatNumber(data.slips.reduce((a, b) => a + b.volumeKg, 0))}
                  </td>
                  <td className="py-3 px-3 text-right font-mono-num">
                    {formatRupiah(data.slips.reduce((a, b) => a + b.totalPencairan, 0))}
                  </td>
                  <td className="py-3 px-3 text-right font-mono-num">
                    {formatRupiah(data.slips.reduce((a, b) => a + b.potonganSlip, 0))}
                  </td>
                  <td className="py-3 px-3 text-right font-mono-num">
                    {formatRupiah(data.slips.reduce((a, b) => a + b.pph23, 0))}
                  </td>
                  <td className="py-3 px-3 text-right font-mono-num">
                    {formatRupiah(data.slips.reduce((a, b) => a + b.totalPembayaran, 0))}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
          </div>
        )}

        {reportType === 'bbm' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                  <th className="py-3 px-3 font-semibold">No. Polisi</th>
                  <th className="py-3 px-3 font-semibold">Jenis Tangki</th>
                  <th className="py-3 px-3 font-semibold text-right">Pengisian</th>
                  <th className="py-3 px-3 font-semibold text-right">Total Retase</th>
                  <th className="py-3 px-3 font-semibold text-right">Total Liter</th>
                  <th className="py-3 px-3 font-semibold text-right">Total Biaya BBM</th>
                </tr>
              </thead>
              <tbody>
                {bbmByUnit.map((r) => (
                  <tr key={r.unit.id} className="even:bg-[var(--bg-canvas)]/60">
                    <td className="py-2.5 px-3 font-mono-num font-bold">{r.unit.nopol}</td>
                    <td className="py-2.5 px-3">{r.unit.jenisTangki}</td>
                    <td className="py-2.5 px-3 text-right font-mono-num">{r.count}</td>
                    <td className="py-2.5 px-3 text-right font-mono-num">{r.retase} Ret</td>
                    <td className="py-2.5 px-3 text-right font-mono-num">
                      {formatNumber(r.liter)} L
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-num font-bold">
                      {formatRupiah(r.biaya)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="font-bold bg-[var(--bg-subtle)]">
                  <td colSpan={4} className="py-3 px-3">
                    TOTAL ARMADA
                  </td>
                  <td className="py-3 px-3 text-right font-mono-num">
                    {formatNumber(bbmByUnit.reduce((a, b) => a + b.liter, 0))} L
                  </td>
                  <td className="py-3 px-3 text-right font-mono-num">
                    {formatRupiah(bbmByUnit.reduce((a, b) => a + b.biaya, 0))}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}

        {(reportType === 'service' || reportType === 'combined') && (
          <div className="space-y-4">
            {reportType === 'combined' && (
              <h3 className="text-xs font-bold text-[var(--text-primary)] pt-2">
                2. Laporan Perbengkelan ({selectedUnit?.nopol || '-'})
              </h3>
            )}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs p-4 bg-[var(--bg-canvas)]">
              <div>
                <div className="text-[var(--text-muted)]">No. Polisi</div>
                <div className="font-mono-num font-bold mt-0.5">{selectedUnit?.nopol || '-'}</div>
              </div>
              <div>
                <div className="text-[var(--text-muted)]">Jenis Tangki</div>
                <div className="font-semibold mt-0.5">{selectedUnit?.jenisTangki || '-'}</div>
              </div>
              <div>
                <div className="text-[var(--text-muted)]">Kapasitas</div>
                <div className="font-mono-num font-semibold mt-0.5">
                  {formatNumber(selectedUnit?.kapasitasKg || 0)} kg
                </div>
              </div>
              <div>
                <div className="text-[var(--text-muted)]">Status Saat Ini</div>
                <div className="font-semibold mt-0.5">{selectedUnit?.status || '-'}</div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                    <th className="py-3 px-3 font-semibold">Kode</th>
                    <th className="py-3 px-3 font-semibold">Tgl Masuk / Selesai</th>
                    <th className="py-3 px-3 font-semibold">Deskripsi Perbaikan & Sparepart</th>
                    <th className="py-3 px-3 font-semibold">Mekanik</th>
                    <th className="py-3 px-3 font-semibold text-right">Downtime</th>
                    <th className="py-3 px-3 font-semibold text-right">Biaya Part</th>
                  </tr>
                </thead>
                <tbody>
                  {unitServiceLogs.map((w) => (
                    <tr key={w.id} className="even:bg-[var(--bg-canvas)]/60">
                      <td className="py-2.5 px-3 font-mono-num">{w.kodeServis}</td>
                      <td className="py-2.5 px-3 font-mono-num whitespace-nowrap">
                        {formatShortDate(w.tglMasuk)} s/d {formatShortDate(w.tglSelesai)}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-medium">{w.perbaikan}</div>
                        {w.parts.length > 0 && (
                          <div className="text-[11px] text-[var(--text-muted)]">
                            {w.parts.map((p) => `${p.namaSparepart} (x${p.qty})`).join(', ')}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        {data.personnel.find((p) => p.id === w.mechanicId)?.nama || '-'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-num">
                        {calcDowntimeDays(w.tglMasuk, w.tglSelesai)} hari
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-num font-bold">
                        {formatRupiah(calcWorkshopCost(w.parts))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
};
