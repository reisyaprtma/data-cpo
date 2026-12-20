import React, { useState } from 'react';
import { Plus, Pencil, Trash2, Truck, Users, MapPin, Package, Upload, Download } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Personnel, RouteTariff, Sparepart, Unit } from '../types';
import { formatNumber, formatRupiah } from '../utils/format';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Input, Select } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { ImportModal } from '../components/ui/ImportModal';
import { downloadExcelTemplate } from '../utils/excel';

type MasterTab = 'units' | 'personnel' | 'routes' | 'spareparts';

export const MasterDataPage: React.FC = () => {
  const {
    data,
    can,
    saveUnit,
    deleteUnit,
    savePersonnel,
    deletePersonnel,
    saveRoute,
    deleteRoute,
    saveSparepart,
    deleteSparepart,
    bulkImport,
  } = useApp();

  const canEdit = can('crud_master');
  const [tab, setTab] = useState<MasterTab>('units');
  const [importOpen, setImportOpen] = useState(false);

  const [unitModal, setUnitModal] = useState(false);
  const [unitError, setUnitError] = useState('');
  const [unitForm, setUnitForm] = useState({
    id: undefined as string | undefined,
    nopol: '',
    jenisTangki: '',
    kapasitasKg: '20000',
    status: 'Aktif' as Unit['status'],
  });

  const [prsModal, setPrsModal] = useState(false);
  const [prsForm, setPrsForm] = useState({
    id: undefined as string | undefined,
    nama: '',
    peran: 'Driver' as Personnel['peran'],
    kontak: '',
    status: 'Aktif' as Personnel['status'],
  });

  const [rtModal, setRtModal] = useState(false);
  const [rtForm, setRtForm] = useState({
    id: undefined as string | undefined,
    namaTujuan: '',
    lokasi: '',
    tarifPerKg: '330',
  });

  const [spModal, setSpModal] = useState(false);
  const [spForm, setSpForm] = useState({
    id: undefined as string | undefined,
    namaBarang: '',
    satuan: 'Pcs',
    hargaStandar: '0',
    stok: '0',
  });

  const handleSaveUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    setUnitError('');
    const kap = Number(unitForm.kapasitasKg);
    if (!unitForm.nopol.trim()) {
      setUnitError('Nomor polisi wajib diisi.');
      return;
    }
    if (Number.isNaN(kap) || kap <= 0) {
      setUnitError('Kapasitas tangki harus lebih dari 0 kg.');
      return;
    }
    const res = await saveUnit({
      id: unitForm.id,
      nopol: unitForm.nopol,
      jenisTangki: unitForm.jenisTangki || 'Tangki CPO',
      kapasitasKg: kap,
      status: unitForm.status,
    });
    if (!res.ok) {
      setUnitError(res.error || 'Gagal menyimpan unit.');
      return;
    }
    setUnitModal(false);
  };

  const handleSavePersonnel = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prsForm.nama.trim()) return;
    savePersonnel({
      id: prsForm.id,
      nama: prsForm.nama,
      peran: prsForm.peran,
      kontak: prsForm.kontak,
      status: prsForm.status,
    });
    setPrsModal(false);
  };

  const handleSaveRoute = (e: React.FormEvent) => {
    e.preventDefault();
    const tarif = Number(rtForm.tarifPerKg);
    if (!rtForm.namaTujuan.trim() || Number.isNaN(tarif) || tarif <= 0) return;
    saveRoute({
      id: rtForm.id,
      namaTujuan: rtForm.namaTujuan,
      lokasi: rtForm.lokasi,
      tarifPerKg: tarif,
    });
    setRtModal(false);
  };

  const handleSaveSparepart = (e: React.FormEvent) => {
    e.preventDefault();
    const harga = Math.max(0, Number(spForm.hargaStandar) || 0);
    const stok = Math.max(0, Number(spForm.stok) || 0);
    if (!spForm.namaBarang.trim()) return;
    saveSparepart({
      id: spForm.id,
      namaBarang: spForm.namaBarang,
      satuan: spForm.satuan || 'Pcs',
      hargaStandar: harga,
      stok,
    });
    setSpModal(false);
  };

  const tabs: Array<{ id: MasterTab; label: string; icon: React.FC<{ className?: string }> }> = [
    { id: 'units', label: `Armada (${data.units.length})`, icon: Truck },
    { id: 'personnel', label: `Driver & Mekanik (${data.personnel.length})`, icon: Users },
    { id: 'routes', label: `Tujuan & Tarif (${data.routes.length})`, icon: MapPin },
    { id: 'spareparts', label: `Sparepart (${data.spareparts.length})`, icon: Package },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 bg-[var(--bg-subtle)] p-1">
          {tabs.map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold transition-colors ${
                    tab === t.id
                      ? 'bg-[var(--accent)] text-white'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {t.label}
                </button>
              );
            })}
        </div>

        {canEdit && (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => downloadExcelTemplate(tab)}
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
            <Button
              size="sm"
              onClick={() => {
                if (tab === 'units') {
                  setUnitError('');
                  setUnitForm({
                    id: undefined,
                    nopol: '',
                    jenisTangki: 'Tangki CPO 20T',
                    kapasitasKg: '20000',
                    status: 'Aktif',
                  });
                  setUnitModal(true);
                } else if (tab === 'personnel') {
                  setPrsForm({
                    id: undefined,
                    nama: '',
                    peran: 'Driver',
                    kontak: '',
                    status: 'Aktif',
                  });
                  setPrsModal(true);
                } else if (tab === 'routes') {
                  setRtForm({ id: undefined, namaTujuan: '', lokasi: '', tarifPerKg: '330' });
                  setRtModal(true);
                } else {
                  setSpForm({
                    id: undefined,
                    namaBarang: '',
                    satuan: 'Pcs',
                    hargaStandar: '0',
                    stok: '0',
                  });
                  setSpModal(true);
                }
              }}
            >
              <Plus className="w-4 h-4" />
              Tambah Data
            </Button>
          </div>
        )}
      </div>

      {/* Units Table */}
      {tab === 'units' && (
        <Card padded={false} className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                  <th className="py-3.5 px-4 font-semibold">No. Polisi</th>
                  <th className="py-3.5 px-4 font-semibold">Jenis / Model Tangki</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Kapasitas</th>
                  <th className="py-3.5 px-4 font-semibold">Status</th>
                  {canEdit && <th className="py-3.5 px-4 font-semibold text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody>
                {data.units.map((u) => (
                  <tr
                    key={u.id}
                    className="even:bg-[var(--bg-canvas)]/60 hover:bg-[var(--bg-subtle)]/70 transition-colors"
                  >
                    <td className="py-3.5 px-4 font-mono-num font-bold">{u.nopol}</td>
                    <td className="py-3.5 px-4">{u.jenisTangki}</td>
                    <td className="py-3.5 px-4 text-right font-mono-num">
                      {formatNumber(u.kapasitasKg)} kg
                    </td>
                    <td className="py-3.5 px-4">
                      <Badge
                        tone={
                          u.status === 'Aktif'
                            ? 'success'
                            : u.status === 'Servis'
                              ? 'warning'
                              : 'neutral'
                        }
                      >
                        {u.status}
                      </Badge>
                    </td>
                    {canEdit && (
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setUnitError('');
                              setUnitForm({
                                id: u.id,
                                nopol: u.nopol,
                                jenisTangki: u.jenisTangki,
                                kapasitasKg: String(u.kapasitasKg),
                                status: u.status,
                              });
                              setUnitModal(true);
                            }}
                            className="p-2 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm(`Hapus unit ${u.nopol}?`)) deleteUnit(u.id);
                            }}
                            className="p-2 text-[var(--danger)] hover:bg-[var(--danger-soft)]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Personnel Table */}
      {tab === 'personnel' && (
        <Card padded={false} className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                  <th className="py-3.5 px-4 font-semibold">Nama Lengkap</th>
                  <th className="py-3.5 px-4 font-semibold">Peran</th>
                  <th className="py-3.5 px-4 font-semibold">Kontak</th>
                  <th className="py-3.5 px-4 font-semibold">Status</th>
                  {canEdit && <th className="py-3.5 px-4 font-semibold text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody>
                {data.personnel.map((p) => (
                  <tr
                    key={p.id}
                    className="even:bg-[var(--bg-canvas)]/60 hover:bg-[var(--bg-subtle)]/70 transition-colors"
                  >
                    <td className="py-3.5 px-4 font-semibold">{p.nama}</td>
                    <td className="py-3.5 px-4">
                      <Badge tone={p.peran === 'Driver' ? 'accent' : 'warning'}>
                        {p.peran}
                      </Badge>
                    </td>
                    <td className="py-3.5 px-4 font-mono-num">{p.kontak}</td>
                    <td className="py-3.5 px-4">
                      <Badge tone={p.status === 'Aktif' ? 'success' : 'neutral'}>
                        {p.status}
                      </Badge>
                    </td>
                    {canEdit && (
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setPrsForm({
                                id: p.id,
                                nama: p.nama,
                                peran: p.peran,
                                kontak: p.kontak,
                                status: p.status,
                              });
                              setPrsModal(true);
                            }}
                            className="p-2 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm(`Hapus ${p.nama}?`)) deletePersonnel(p.id);
                            }}
                            className="p-2 text-[var(--danger)] hover:bg-[var(--danger-soft)]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Routes Table */}
      {tab === 'routes' && (
        <Card padded={false} className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                  <th className="py-3.5 px-4 font-semibold">Nama PKS / Tujuan</th>
                  <th className="py-3.5 px-4 font-semibold">Wilayah / Rute</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Tarif Dasar (Upah/OT)</th>
                  {canEdit && <th className="py-3.5 px-4 font-semibold text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody>
                {data.routes.map((r: RouteTariff) => (
                  <tr
                    key={r.id}
                    className="even:bg-[var(--bg-canvas)]/60 hover:bg-[var(--bg-subtle)]/70 transition-colors"
                  >
                    <td className="py-3.5 px-4 font-semibold">{r.namaTujuan}</td>
                    <td className="py-3.5 px-4">{r.lokasi}</td>
                    <td className="py-3.5 px-4 text-right font-mono-num font-bold text-[var(--accent)]">
                      {formatRupiah(r.tarifPerKg)}/kg
                    </td>
                    {canEdit && (
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setRtForm({
                                id: r.id,
                                namaTujuan: r.namaTujuan,
                                lokasi: r.lokasi,
                                tarifPerKg: String(r.tarifPerKg),
                              });
                              setRtModal(true);
                            }}
                            className="p-2 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm(`Hapus tujuan ${r.namaTujuan}?`)) deleteRoute(r.id);
                            }}
                            className="p-2 text-[var(--danger)] hover:bg-[var(--danger-soft)]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Spareparts Table */}
      {tab === 'spareparts' && (
        <Card padded={false} className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                  <th className="py-3.5 px-4 font-semibold">Nama Sparepart</th>
                  <th className="py-3.5 px-4 font-semibold">Satuan</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Harga Standar</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Stok</th>
                  {canEdit && <th className="py-3.5 px-4 font-semibold text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody>
                {data.spareparts.map((sp: Sparepart) => (
                  <tr
                    key={sp.id}
                    className="even:bg-[var(--bg-canvas)]/60 hover:bg-[var(--bg-subtle)]/70 transition-colors"
                  >
                    <td className="py-3.5 px-4 font-semibold">{sp.namaBarang}</td>
                    <td className="py-3.5 px-4">{sp.satuan}</td>
                    <td className="py-3.5 px-4 text-right font-mono-num">
                      {formatRupiah(sp.hargaStandar)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-num">
                      <Badge tone={sp.stok <= 4 ? 'warning' : 'neutral'}>
                        {sp.stok} {sp.satuan}
                      </Badge>
                    </td>
                    {canEdit && (
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setSpForm({
                                id: sp.id,
                                namaBarang: sp.namaBarang,
                                satuan: sp.satuan,
                                hargaStandar: String(sp.hargaStandar),
                                stok: String(sp.stok),
                              });
                              setSpModal(true);
                            }}
                            className="p-2 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm(`Hapus sparepart ${sp.namaBarang}?`)) {
                                deleteSparepart(sp.id);
                              }
                            }}
                            className="p-2 text-[var(--danger)] hover:bg-[var(--danger-soft)]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Modals */}
      <Modal
        open={unitModal}
        onClose={() => setUnitModal(false)}
        title={unitForm.id ? 'Edit Data Armada' : 'Tambah Armada Baru'}
        maxWidth="md"
      >
        <form onSubmit={handleSaveUnit} className="space-y-3">
          <Input
            label="Nomor Polisi"
            value={unitForm.nopol}
            onChange={(e) => setUnitForm({ ...unitForm, nopol: e.target.value })}
            placeholder="Contoh: KB 8563 GF"
            className="font-mono-num uppercase"
            error={unitError}
            required
          />
          <Input
            label="Jenis / Model Tangki"
            value={unitForm.jenisTangki}
            onChange={(e) => setUnitForm({ ...unitForm, jenisTangki: e.target.value })}
            placeholder="Tangki CPO 20T (Hino 500)"
            required
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Kapasitas (kg)"
              type="number"
              min="1"
              value={unitForm.kapasitasKg}
              onChange={(e) => setUnitForm({ ...unitForm, kapasitasKg: e.target.value })}
              className="font-mono-num"
              required
            />
            <Select
              label="Status"
              value={unitForm.status}
              onChange={(e) =>
                setUnitForm({ ...unitForm, status: e.target.value as Unit['status'] })
              }
            >
              <option value="Aktif">Aktif</option>
              <option value="Servis">Servis</option>
              <option value="Nonaktif">Nonaktif</option>
            </Select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setUnitModal(false)}>
              Batal
            </Button>
            <Button type="submit">Simpan Armada</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={prsModal}
        onClose={() => setPrsModal(false)}
        title={prsForm.id ? 'Edit Personel' : 'Tambah Driver / Mekanik'}
        maxWidth="md"
      >
        <form onSubmit={handleSavePersonnel} className="space-y-3">
          <Input
            label="Nama Lengkap"
            value={prsForm.nama}
            onChange={(e) => setPrsForm({ ...prsForm, nama: e.target.value })}
            required
          />
          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Peran"
              value={prsForm.peran}
              onChange={(e) =>
                setPrsForm({ ...prsForm, peran: e.target.value as Personnel['peran'] })
              }
            >
              <option value="Driver">Driver</option>
              <option value="Mekanik">Mekanik</option>
            </Select>
            <Select
              label="Status"
              value={prsForm.status}
              onChange={(e) =>
                setPrsForm({ ...prsForm, status: e.target.value as Personnel['status'] })
              }
            >
              <option value="Aktif">Aktif</option>
              <option value="Nonaktif">Nonaktif</option>
            </Select>
          </div>
          <Input
            label="Nomor Kontak"
            value={prsForm.kontak}
            onChange={(e) => setPrsForm({ ...prsForm, kontak: e.target.value })}
            placeholder="0812-XXXX-XXXX"
            className="font-mono-num"
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setPrsModal(false)}>
              Batal
            </Button>
            <Button type="submit">Simpan Personel</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={rtModal}
        onClose={() => setRtModal(false)}
        title={rtForm.id ? 'Edit Tujuan & Tarif' : 'Tambah Tujuan & Tarif'}
        maxWidth="md"
      >
        <form onSubmit={handleSaveRoute} className="space-y-3">
          <Input
            label="Nama PKS / Tujuan"
            value={rtForm.namaTujuan}
            onChange={(e) => setRtForm({ ...rtForm, namaTujuan: e.target.value })}
            placeholder="Contoh: BBNM"
            required
          />
          <Input
            label="Wilayah / Rute"
            value={rtForm.lokasi}
            onChange={(e) => setRtForm({ ...rtForm, lokasi: e.target.value })}
            placeholder="Contoh: Pelang"
            required
          />
          <Input
            label="Tarif Dasar per kg (Rp)"
            type="number"
            min="1"
            value={rtForm.tarifPerKg}
            onChange={(e) => setRtForm({ ...rtForm, tarifPerKg: e.target.value })}
            className="font-mono-num"
            required
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setRtModal(false)}>
              Batal
            </Button>
            <Button type="submit">Simpan Tujuan</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={spModal}
        onClose={() => setSpModal(false)}
        title={spForm.id ? 'Edit Sparepart' : 'Tambah Sparepart'}
        maxWidth="md"
      >
        <form onSubmit={handleSaveSparepart} className="space-y-3">
          <Input
            label="Nama Barang"
            value={spForm.namaBarang}
            onChange={(e) => setSpForm({ ...spForm, namaBarang: e.target.value })}
            required
          />
          <div className="grid grid-cols-3 gap-3">
            <Input
              label="Satuan"
              value={spForm.satuan}
              onChange={(e) => setSpForm({ ...spForm, satuan: e.target.value })}
              placeholder="Pcs / Set / Galon"
              required
            />
            <Input
              label="Harga Standar (Rp)"
              type="number"
              min="0"
              value={spForm.hargaStandar}
              onChange={(e) => setSpForm({ ...spForm, hargaStandar: e.target.value })}
              className="font-mono-num"
            />
            <Input
              label="Stok"
              type="number"
              min="0"
              value={spForm.stok}
              onChange={(e) => setSpForm({ ...spForm, stok: e.target.value })}
              className="font-mono-num"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setSpModal(false)}>
              Batal
            </Button>
            <Button type="submit">Simpan Sparepart</Button>
          </div>
        </form>
      </Modal>

      <ImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        entity={tab}
        title={`Impor Master ${
          tab === 'units'
            ? 'Armada'
            : tab === 'personnel'
              ? 'Driver & Mekanik'
              : tab === 'routes'
                ? 'Tujuan & Tarif'
                : 'Sparepart'
        } (Excel / CSV)`}
        onImport={(rows) => bulkImport(tab, rows)}
      />
    </div>
  );
};
