import React, { useState } from 'react';
import { Plus, Pencil, Trash2, Users } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ROLE_LABELS, User, UserRole } from '../types';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Input, Select } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { EmptyState } from '../components/ui/EmptyState';

export const UsersPage: React.FC = () => {
  const { data, currentUser, saveUser, deleteUser } = useApp();
  const [modalOpen, setModalOpen] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    id: undefined as string | undefined,
    name: '',
    email: '',
    role: 'admin' as UserRole,
    active: true,
    password: '',
  });

  const openCreate = () => {
    setError('');
    setForm({
      id: undefined,
      name: '',
      email: '',
      role: 'admin',
      active: true,
      password: '',
    });
    setModalOpen(true);
  };

  const openEdit = (u: User) => {
    setError('');
    setForm({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      active: u.active,
      password: '',
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!form.name.trim() || !form.email.trim()) {
      setError('Nama dan email wajib diisi.');
      return;
    }
    if (!form.id && form.password.length < 6) {
      setError('Kata sandi minimal 6 karakter.');
      return;
    }
    setSubmitting(true);
    const res = await saveUser({
      id: form.id,
      name: form.name.trim(),
      email: form.email.trim(),
      role: form.role,
      active: form.active,
      password: form.password || undefined,
    });
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error || 'Gagal menyimpan akun.');
      return;
    }
    setModalOpen(false);
  };

  const roleTone = (role: UserRole) =>
    role === 'master_admin' ? 'accent' : role === 'admin' ? 'success' : 'warning';

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-sm text-[var(--text-secondary)]">
          Kelola akun Admin, Supervisor, dan Master Admin yang memiliki akses ke sistem.
        </p>
        <Button size="sm" onClick={openCreate}>
          <Plus className="w-4 h-4" />
          Buat Akun Baru
        </Button>
      </div>

      {data.users.length === 0 ? (
        <EmptyState
          title="Belum ada akun terdaftar"
          description="Buat akun untuk Admin atau Supervisor agar dapat mengakses sistem."
          icon={<Users className="w-5 h-5" />}
          actionLabel="Buat Akun Baru"
          onAction={openCreate}
        />
      ) : (
        <Card padded={false} className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                  <th className="py-3.5 px-4 font-semibold">Nama Akun</th>
                  <th className="py-3.5 px-4 font-semibold">Email</th>
                  <th className="py-3.5 px-4 font-semibold">Peran</th>
                  <th className="py-3.5 px-4 font-semibold">Status</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {data.users.map((u) => {
                  const isSelf = u.id === currentUser?.id;
                  return (
                    <tr
                      key={u.id}
                      className="even:bg-[var(--bg-canvas)]/60 hover:bg-[var(--bg-subtle)]/70 transition-colors"
                    >
                      <td className="py-3.5 px-4 font-semibold text-[var(--text-primary)]">
                        {u.name}
                        {isSelf && (
                          <span className="ml-2 text-[11px] font-normal text-[var(--text-muted)]">
                            (Akun Anda)
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 font-mono-num text-[var(--text-secondary)]">
                        {u.email}
                      </td>
                      <td className="py-3.5 px-4">
                        <Badge tone={roleTone(u.role)}>{ROLE_LABELS[u.role]}</Badge>
                      </td>
                      <td className="py-3.5 px-4">
                        <Badge tone={u.active ? 'success' : 'neutral'}>
                          {u.active ? 'Aktif' : 'Nonaktif'}
                        </Badge>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(u)}
                            className="p-2 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                            title="Edit Akun"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          {!isSelf && (
                            <button
                              type="button"
                              onClick={() => {
                                if (window.confirm(`Hapus akun ${u.name}?`)) {
                                  deleteUser(u.id);
                                }
                              }}
                              className="p-2 text-[var(--danger)] hover:bg-[var(--danger-soft)]"
                              title="Hapus Akun"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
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

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={form.id ? 'Ubah Akun Pengguna' : 'Buat Akun Pengguna Baru'}
        subtitle="Master Admin mengatur akun Admin (input data) dan Supervisor (laporan & approval)."
        maxWidth="md"
      >
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <Input
            label="Nama Akun"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="Contoh: Admin Operasional 1"
            required
          />
          <Input
            label="Email Login"
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            placeholder="nama@data-cpo.id"
            className="font-mono-num"
            required
          />
          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Peran (Role)"
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value as UserRole })}
            >
              <option value="admin">Admin (Input Data & Master)</option>
              <option value="supervisor">Supervisor (Laporan & Approval)</option>
              <option value="master_admin">Master Admin (Kelola Akun)</option>
            </Select>
            <Select
              label="Status"
              value={form.active ? 'aktif' : 'nonaktif'}
              onChange={(e) => setForm({ ...form, active: e.target.value === 'aktif' })}
            >
              <option value="aktif">Aktif</option>
              <option value="nonaktif">Nonaktif</option>
            </Select>
          </div>
          <Input
            label={form.id ? 'Kata Sandi Baru (Opsional)' : 'Kata Sandi'}
            type="password"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            placeholder={
              form.id
                ? 'Kosongkan jika tidak ingin mengubah sandi'
                : 'Minimal 6 karakter'
            }
            required={!form.id}
          />

          {error && (
            <div className="p-3 bg-[var(--danger-soft)] text-xs font-medium text-[var(--danger)]">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Menyimpan...' : 'Simpan Akun'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
