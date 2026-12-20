import React, { useState } from 'react';
import { Truck, Lock, Sun, Moon } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';

const INITIAL_ROLE_ACCOUNTS = [
  {
    label: 'Master Admin',
    desc: 'Kelola akun pengguna sistem',
    email: 'master@data-cpo.id',
    password: 'master123',
  },
  {
    label: 'Admin',
    desc: 'Input data master, slip, BBM, dan bengkel',
    email: 'admin@data-cpo.id',
    password: 'admin123',
  },
  {
    label: 'Supervisor',
    desc: 'Pantau laporan, ekspor, dan approval slip',
    email: 'supervisor@data-cpo.id',
    password: 'supervisor123',
  },
];

export const LoginPage: React.FC = () => {
  const { login, theme, toggleTheme } = useApp();
  const [email, setEmail] = useState('admin@data-cpo.id');
  const [password, setPassword] = useState('admin123');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    const res = await login(email, password);
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error || 'Gagal masuk.');
    }
  };

  const quickLogin = async (demoEmail: string, demoPassword: string) => {
    setEmail(demoEmail);
    setPassword(demoPassword);
    setError('');
    setSubmitting(true);
    const res = await login(demoEmail, demoPassword);
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error || 'Gagal masuk.');
    }
  };

  return (
    <div className="min-h-[100dvh] grid grid-cols-1 lg:grid-cols-12 bg-[var(--bg-canvas)]">
      {/* Left Split */}
      <div className="lg:col-span-6 bg-[#18181B] text-white p-8 md:p-14 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-[#0066FF] flex items-center justify-center">
                <Truck className="w-5 h-5 text-white" />
              </div>
              <div>
                <div className="text-base font-bold tracking-tight">DATA CPO</div>
                <div className="text-xs text-[#A1A1AA]">
                  Sistem Operasional Angkutan CPO
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              className="p-2.5 bg-[#242429] text-[#B8B8C4] hover:text-white hover:bg-[#2F2F36]"
              aria-label="Ubah tema"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
          </div>

          <div className="mt-14 max-w-lg">
            <h1 className="text-3xl md:text-4xl font-bold tracking-tight leading-tight">
              Pencatatan slip angkutan, BBM, dan perbengkelan armada CPO.
            </h1>
          </div>
        </div>

        <p className="mt-12 text-xs text-[#A1A1AA]">
          Gunakan akun yang diberikan Master Admin untuk masuk.
        </p>
      </div>

      {/* Right Split */}
      <div className="lg:col-span-6 p-6 md:p-14 flex items-center justify-center">
        <div className="w-full max-w-md space-y-6">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
              Masuk ke Sistem
            </h2>
            <p className="text-sm text-[var(--text-muted)] mt-1">
              Gunakan akun sesuai peran operasional Anda.
            </p>
          </div>

          <form
            onSubmit={handleSubmit}
            className="bg-[var(--bg-surface)] p-6 space-y-4"
          >
            <Input
              label="Email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@data-cpo.id"
              required
            />
            <Input
              label="Kata Sandi"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Masukkan kata sandi"
              required
            />

            {error && (
              <div className="p-3 bg-[var(--danger-soft)] text-xs font-medium text-[var(--danger)]">
                {error}
              </div>
            )}

            <Button type="submit" size="lg" className="w-full" disabled={submitting}>
              <Lock className="w-4 h-4" />
              {submitting ? 'Memproses...' : 'Masuk'}
            </Button>
          </form>

          <div className="space-y-2">
            <div className="text-xs font-medium text-[var(--text-muted)]">
              Akun Awal
            </div>
            <div className="space-y-2">
              {INITIAL_ROLE_ACCOUNTS.map((u) => (
                <button
                  key={u.email}
                  type="button"
                  disabled={submitting}
                  onClick={() => quickLogin(u.email, u.password)}
                  className="w-full flex items-center justify-between gap-3 px-4 py-3 bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-left transition-colors flat-focus"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
                      {u.label}
                    </div>
                    <div className="text-[11px] font-mono-num text-[var(--text-muted)] truncate">
                      {u.email} ({u.desc})
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-[var(--accent)] shrink-0">
                    Masuk
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
