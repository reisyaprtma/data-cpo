import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  AppDataState,
  BbmLog,
  Permission,
  Personnel,
  RouteTariff,
  SlipDisbursement,
  Sparepart,
  Unit,
  User,
  UserRole,
  WorkshopLog,
} from '../types';
import { generateId } from '../utils/format';

const TOKEN_KEY = 'cpo_ops_token_v2';
const THEME_KEY = 'cpo_ops_theme_v1';

export interface ToastItem {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info';
}

const EMPTY_DATA: AppDataState = {
  units: [],
  personnel: [],
  routes: [],
  spareparts: [],
  slips: [],
  bbmLogs: [],
  workshopLogs: [],
  auditLogs: [],
  users: [],
};

const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  master_admin: [
    'manage_users',
    'view_dashboard',
    'view_slip',
    'view_bbm',
    'view_workshop',
    'view_master',
    'view_reports',
    'view_audit',
  ],
  admin: [
    'view_dashboard',
    'view_slip',
    'crud_slip',
    'view_bbm',
    'crud_bbm',
    'view_workshop',
    'crud_workshop',
    'view_master',
    'crud_master',
    'view_reports',
    'view_audit',
  ],
  supervisor: [
    'view_dashboard',
    'view_slip',
    'approve_slip',
    'view_bbm',
    'view_workshop',
    'view_master',
    'view_reports',
    'view_audit',
  ],
};

interface AppContextValue {
  data: AppDataState;
  currentUser: User | null;
  loading: boolean;
  theme: 'light' | 'dark';
  toasts: ToastItem[];
  toggleTheme: () => void;
  login: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  logout: () => void;
  refreshData: () => Promise<void>;
  can: (perm: Permission) => boolean;
  addToast: (message: string, type?: ToastItem['type']) => void;
  dismissToast: (id: string) => void;
  // Users (master_admin)
  saveUser: (u: {
    id?: string;
    name: string;
    email: string;
    role: UserRole;
    active: boolean;
    password?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  deleteUser: (id: string) => Promise<void>;
  // Units
  saveUnit: (unit: Omit<Unit, 'id'> & { id?: string }) => Promise<{ ok: boolean; error?: string }>;
  deleteUnit: (id: string) => Promise<void>;
  // Personnel
  savePersonnel: (p: Omit<Personnel, 'id'> & { id?: string }) => Promise<void>;
  deletePersonnel: (id: string) => Promise<void>;
  // Routes
  saveRoute: (r: Omit<RouteTariff, 'id'> & { id?: string }) => Promise<void>;
  deleteRoute: (id: string) => Promise<void>;
  // Spareparts
  saveSparepart: (s: Omit<Sparepart, 'id'> & { id?: string }) => Promise<void>;
  deleteSparepart: (id: string) => Promise<void>;
  // Slips
  saveSlip: (
    s: Omit<SlipDisbursement, 'id' | 'createdBy' | 'createdAt'> & { id?: string }
  ) => Promise<void>;
  deleteSlip: (id: string) => Promise<void>;
  approveSlip: (id: string, status: 'Disetujui' | 'Ditolak') => Promise<void>;
  // BBM
  saveBbm: (b: Omit<BbmLog, 'id'> & { id?: string }) => Promise<void>;
  deleteBbm: (id: string) => Promise<void>;
  // Workshop
  saveWorkshop: (w: Omit<WorkshopLog, 'id'> & { id?: string }) => Promise<void>;
  deleteWorkshop: (id: string) => Promise<void>;
  updateWorkshopStatus: (
    id: string,
    status: WorkshopLog['status'],
    tglSelesai?: string
  ) => Promise<void>;
  bulkImport: (
    entity: string,
    rows: Array<Record<string, string>>
  ) => Promise<{ ok: boolean; error?: string }>;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [data, setData] = useState<AppDataState>(EMPTY_DATA);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === 'dark' ? 'dark' : 'light';
  });
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  const addToast = useCallback((message: string, type: ToastItem['type'] = 'success') => {
    const id = generateId('toast');
    setToasts((prev) => [...prev, { id, message, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const apiFetch = useCallback(
    async <T,>(path: string, init?: RequestInit): Promise<{ ok: boolean; data?: T; error?: string }> => {
      const token = localStorage.getItem(TOKEN_KEY);
      try {
        const res = await fetch(`/api${path}`, {
          ...init,
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...(init?.headers || {}),
          },
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          return { ok: false, error: json.error || `Gagal memproses permintaan (${res.status}).` };
        }
        return { ok: true, data: json as T };
      } catch {
        return { ok: false, error: 'Koneksi gagal. Periksa jaringan lalu coba lagi.' };
      }
    },
    []
  );

  const refreshData = useCallback(async () => {
    const res = await apiFetch<AppDataState>('/bootstrap');
    if (res.ok && res.data) {
      setData(res.data);
    }
  }, [apiFetch]);

  // Restore session on mount
  useEffect(() => {
    const restore = async () => {
      const token = localStorage.getItem(TOKEN_KEY);
      if (!token) {
        setLoading(false);
        return;
      }
      const me = await apiFetch<{ user: User }>('/auth/me');
      if (me.ok && me.data?.user) {
        setCurrentUser(me.data.user);
        await refreshData();
      } else {
        localStorage.removeItem(TOKEN_KEY);
      }
      setLoading(false);
    };
    restore();
  }, [apiFetch, refreshData]);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await apiFetch<{ token: string; user: User }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      if (!res.ok || !res.data) {
        return { ok: false, error: res.error || 'Gagal masuk.' };
      }
      localStorage.setItem(TOKEN_KEY, res.data.token);
      setCurrentUser(res.data.user);
      await refreshData();
      return { ok: true };
    },
    [apiFetch, refreshData]
  );

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setCurrentUser(null);
    setData(EMPTY_DATA);
  }, []);

  const can = useCallback(
    (perm: Permission): boolean => {
      if (!currentUser) return false;
      return ROLE_PERMISSIONS[currentUser.role].includes(perm);
    },
    [currentUser]
  );

  // --- Users ---
  const saveUser = useCallback(
    async (u: {
      id?: string;
      name: string;
      email: string;
      role: UserRole;
      active: boolean;
      password?: string;
    }) => {
      const res = await apiFetch(u.id ? `/users/${u.id}` : '/users', {
        method: u.id ? 'PUT' : 'POST',
        body: JSON.stringify(u),
      });
      if (!res.ok) return { ok: false, error: res.error };
      await refreshData();
      addToast(`Akun ${u.name} berhasil disimpan.`);
      return { ok: true };
    },
    [apiFetch, refreshData, addToast]
  );

  const deleteUser = useCallback(
    async (id: string) => {
      const res = await apiFetch(`/users/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        addToast(res.error || 'Gagal menghapus akun.', 'error');
        return;
      }
      await refreshData();
      addToast('Akun pengguna dihapus.', 'info');
    },
    [apiFetch, refreshData, addToast]
  );

  // --- Units ---
  const saveUnit = useCallback(
    async (unit: Omit<Unit, 'id'> & { id?: string }) => {
      const res = await apiFetch(unit.id ? `/units/${unit.id}` : '/units', {
        method: unit.id ? 'PUT' : 'POST',
        body: JSON.stringify(unit),
      });
      if (!res.ok) return { ok: false, error: res.error };
      await refreshData();
      addToast(`Data armada ${unit.nopol.toUpperCase()} berhasil disimpan.`);
      return { ok: true };
    },
    [apiFetch, refreshData, addToast]
  );

  const deleteUnit = useCallback(
    async (id: string) => {
      const res = await apiFetch(`/units/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        addToast(res.error || 'Gagal menghapus armada.', 'error');
        return;
      }
      await refreshData();
      addToast('Data armada dihapus.', 'info');
    },
    [apiFetch, refreshData, addToast]
  );

  // --- Personnel ---
  const savePersonnel = useCallback(
    async (p: Omit<Personnel, 'id'> & { id?: string }) => {
      const res = await apiFetch(p.id ? `/personnel/${p.id}` : '/personnel', {
        method: p.id ? 'PUT' : 'POST',
        body: JSON.stringify(p),
      });
      if (!res.ok) {
        addToast(res.error || 'Gagal menyimpan personel.', 'error');
        return;
      }
      await refreshData();
      addToast(`Data ${p.peran} ${p.nama} berhasil disimpan.`);
    },
    [apiFetch, refreshData, addToast]
  );

  const deletePersonnel = useCallback(
    async (id: string) => {
      const res = await apiFetch(`/personnel/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        addToast(res.error || 'Gagal menghapus personel.', 'error');
        return;
      }
      await refreshData();
      addToast('Data personel dihapus.', 'info');
    },
    [apiFetch, refreshData, addToast]
  );

  // --- Routes ---
  const saveRoute = useCallback(
    async (r: Omit<RouteTariff, 'id'> & { id?: string }) => {
      const res = await apiFetch(r.id ? `/routes/${r.id}` : '/routes', {
        method: r.id ? 'PUT' : 'POST',
        body: JSON.stringify(r),
      });
      if (!res.ok) {
        addToast(res.error || 'Gagal menyimpan tujuan.', 'error');
        return;
      }
      await refreshData();
      addToast(`Data tujuan ${r.namaTujuan} berhasil disimpan.`);
    },
    [apiFetch, refreshData, addToast]
  );

  const deleteRoute = useCallback(
    async (id: string) => {
      const res = await apiFetch(`/routes/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        addToast(res.error || 'Gagal menghapus tujuan.', 'error');
        return;
      }
      await refreshData();
      addToast('Data tujuan dihapus.', 'info');
    },
    [apiFetch, refreshData, addToast]
  );

  // --- Spareparts ---
  const saveSparepart = useCallback(
    async (s: Omit<Sparepart, 'id'> & { id?: string }) => {
      const res = await apiFetch(s.id ? `/spareparts/${s.id}` : '/spareparts', {
        method: s.id ? 'PUT' : 'POST',
        body: JSON.stringify(s),
      });
      if (!res.ok) {
        addToast(res.error || 'Gagal menyimpan sparepart.', 'error');
        return;
      }
      await refreshData();
      addToast(`Data sparepart ${s.namaBarang} berhasil disimpan.`);
    },
    [apiFetch, refreshData, addToast]
  );

  const deleteSparepart = useCallback(
    async (id: string) => {
      const res = await apiFetch(`/spareparts/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        addToast(res.error || 'Gagal menghapus sparepart.', 'error');
        return;
      }
      await refreshData();
      addToast('Data sparepart dihapus.', 'info');
    },
    [apiFetch, refreshData, addToast]
  );

  // --- Slips ---
  const saveSlip = useCallback(
    async (s: Omit<SlipDisbursement, 'id' | 'createdBy' | 'createdAt'> & { id?: string }) => {
      const res = await apiFetch(s.id ? `/slips/${s.id}` : '/slips', {
        method: s.id ? 'PUT' : 'POST',
        body: JSON.stringify(s),
      });
      if (!res.ok) {
        addToast(res.error || 'Gagal menyimpan slip.', 'error');
        return;
      }
      await refreshData();
      addToast(`Transaksi slip ${s.kodeTransaksi} berhasil disimpan.`);
    },
    [apiFetch, refreshData, addToast]
  );

  const deleteSlip = useCallback(
    async (id: string) => {
      const res = await apiFetch(`/slips/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        addToast(res.error || 'Gagal menghapus slip.', 'error');
        return;
      }
      await refreshData();
      addToast('Transaksi pencairan slip dihapus.', 'info');
    },
    [apiFetch, refreshData, addToast]
  );

  const approveSlip = useCallback(
    async (id: string, status: 'Disetujui' | 'Ditolak') => {
      const res = await apiFetch(`/slips/${id}/approval`, {
        method: 'POST',
        body: JSON.stringify({ status }),
      });
      if (!res.ok) {
        addToast(res.error || 'Gagal memproses approval.', 'error');
        return;
      }
      await refreshData();
      addToast(
        status === 'Disetujui' ? 'Pencairan slip disetujui.' : 'Pencairan slip ditolak.',
        status === 'Disetujui' ? 'success' : 'info'
      );
    },
    [apiFetch, refreshData, addToast]
  );

  // --- BBM ---
  const saveBbm = useCallback(
    async (b: Omit<BbmLog, 'id'> & { id?: string }) => {
      const res = await apiFetch(b.id ? `/bbm/${b.id}` : '/bbm', {
        method: b.id ? 'PUT' : 'POST',
        body: JSON.stringify(b),
      });
      if (!res.ok) {
        addToast(res.error || 'Gagal menyimpan BBM.', 'error');
        return;
      }
      await refreshData();
      addToast('Transaksi BBM berhasil disimpan.');
    },
    [apiFetch, refreshData, addToast]
  );

  const deleteBbm = useCallback(
    async (id: string) => {
      const res = await apiFetch(`/bbm/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        addToast(res.error || 'Gagal menghapus BBM.', 'error');
        return;
      }
      await refreshData();
      addToast('Transaksi BBM dihapus.', 'info');
    },
    [apiFetch, refreshData, addToast]
  );

  // --- Workshop ---
  const saveWorkshop = useCallback(
    async (w: Omit<WorkshopLog, 'id'> & { id?: string }) => {
      const res = await apiFetch(w.id ? `/workshop/${w.id}` : '/workshop', {
        method: w.id ? 'PUT' : 'POST',
        body: JSON.stringify(w),
      });
      if (!res.ok) {
        addToast(res.error || 'Gagal menyimpan log perbengkelan.', 'error');
        return;
      }
      await refreshData();
      addToast(`Log perbengkelan ${w.kodeServis} berhasil disimpan.`);
    },
    [apiFetch, refreshData, addToast]
  );

  const deleteWorkshop = useCallback(
    async (id: string) => {
      const res = await apiFetch(`/workshop/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        addToast(res.error || 'Gagal menghapus log perbengkelan.', 'error');
        return;
      }
      await refreshData();
      addToast('Log perbengkelan dihapus.', 'info');
    },
    [apiFetch, refreshData, addToast]
  );

  const updateWorkshopStatus = useCallback(
    async (id: string, status: WorkshopLog['status'], tglSelesai?: string) => {
      const res = await apiFetch(`/workshop/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status, tglSelesai }),
      });
      if (!res.ok) {
        addToast(res.error || 'Gagal memperbarui status.', 'error');
        return;
      }
      await refreshData();
      addToast(`Status perbaikan diperbarui menjadi ${status}.`);
    },
    [apiFetch, refreshData, addToast]
  );

  const bulkImport = useCallback(
    async (entity: string, rows: Array<Record<string, string>>) => {
      const res = await apiFetch<{ imported: number; skipped: number }>(
        `/import/${entity}`,
        {
          method: 'POST',
          body: JSON.stringify({ rows }),
        }
      );
      if (!res.ok || !res.data) {
        return { ok: false, error: res.error || 'Gagal mengimpor data.' };
      }
      await refreshData();
      addToast(
        `${res.data.imported} baris berhasil diimpor${
          res.data.skipped > 0 ? ` (${res.data.skipped} dilewati)` : ''
        }.`
      );
      return { ok: true };
    },
    [apiFetch, refreshData, addToast]
  );

  return (
    <AppContext.Provider
      value={{
        data,
        currentUser,
        loading,
        theme,
        toasts,
        toggleTheme,
        login,
        logout,
        refreshData,
        can,
        addToast,
        dismissToast,
        saveUser,
        deleteUser,
        saveUnit,
        deleteUnit,
        savePersonnel,
        deletePersonnel,
        saveRoute,
        deleteRoute,
        saveSparepart,
        deleteSparepart,
        saveSlip,
        deleteSlip,
        approveSlip,
        saveBbm,
        deleteBbm,
        saveWorkshop,
        deleteWorkshop,
        updateWorkshopStatus,
        bulkImport,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
