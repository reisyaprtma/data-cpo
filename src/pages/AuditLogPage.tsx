import React, { useMemo, useState } from 'react';
import { Download, RefreshCw, ShieldCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { AuditAction } from '../types';
import { formatDateTimeID, todayISO } from '../utils/format';
import { exportJsonBackup } from '../utils/export';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Input, Select } from '../components/ui/Input';

export const AuditLogPage: React.FC = () => {
  const { data, refreshData, addToast } = useApp();
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('ALL');
  const [syncing, setSyncing] = useState(false);

  const filtered = useMemo(() => {
    return data.auditLogs.filter((a) => {
      if (actionFilter !== 'ALL' && a.action !== actionFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = `${a.userName} ${a.module} ${a.summary}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data.auditLogs, search, actionFilter]);

  const handleRefresh = async () => {
    setSyncing(true);
    await refreshData();
    setSyncing(false);
    addToast('Data berhasil disinkronkan dari Neon Database.', 'info');
  };

  const actionTone = (act: AuditAction) => {
    if (act === 'CREATE' || act === 'APPROVE') return 'success';
    if (act === 'DELETE' || act === 'REJECT') return 'danger';
    if (act === 'UPDATE') return 'accent';
    return 'neutral';
  };

  return (
    <div className="space-y-5">
      <Card>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[var(--accent)]" />
              Cadangan Data & Sinkronisasi Neon PostgreSQL
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              Seluruh data tersimpan otomatis di Neon PostgreSQL. Unduh salinan JSON kapan saja untuk arsip lokal.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={syncing}
              onClick={handleRefresh}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              Sinkronkan Data
            </Button>
            <Button
              size="sm"
              onClick={() => exportJsonBackup(`data-cpo-backup-${todayISO()}.json`, data)}
            >
              <Download className="w-3.5 h-3.5" />
              Unduh Backup JSON
            </Button>
          </div>
        </div>
      </Card>

      <Card>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-xl">
          <Input
            label="Cari Aktivitas"
            placeholder="Nama pengguna, modul, kode..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <Select
            label="Jenis Aksi"
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
          >
            <option value="ALL">Semua Aksi</option>
            <option value="CREATE">CREATE</option>
            <option value="UPDATE">UPDATE</option>
            <option value="DELETE">DELETE</option>
            <option value="APPROVE">APPROVE</option>
            <option value="REJECT">REJECT</option>
          </Select>
        </div>
      </Card>

      <Card padded={false} className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                <th className="py-3.5 px-4 font-semibold">Waktu</th>
                <th className="py-3.5 px-4 font-semibold">Pengguna</th>
                <th className="py-3.5 px-4 font-semibold">Modul</th>
                <th className="py-3.5 px-4 font-semibold">Aksi</th>
                <th className="py-3.5 px-4 font-semibold">Ringkasan Perubahan</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((a) => (
                <tr
                  key={a.id}
                  className="even:bg-[var(--bg-canvas)]/60 hover:bg-[var(--bg-subtle)]/70 transition-colors"
                >
                  <td className="py-3.5 px-4 font-mono-num whitespace-nowrap text-[var(--text-muted)]">
                    {formatDateTimeID(a.timestamp)}
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap font-medium">{a.userName}</td>
                  <td className="py-3.5 px-4 whitespace-nowrap">{a.module}</td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <Badge tone={actionTone(a.action)}>{a.action}</Badge>
                  </td>
                  <td className="py-3.5 px-4">{a.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};
