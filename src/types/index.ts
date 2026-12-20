export type UserRole = 'master_admin' | 'admin' | 'supervisor';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  active: boolean;
  createdAt?: string;
}

export const ROLE_LABELS: Record<UserRole, string> = {
  master_admin: 'Master Admin',
  admin: 'Admin',
  supervisor: 'Supervisor',
};

export type UnitStatus = 'Aktif' | 'Servis' | 'Nonaktif';

export interface Unit {
  id: string;
  nopol: string;
  jenisTangki: string;
  kapasitasKg: number;
  status: UnitStatus;
}

export type PersonnelRole = 'Driver' | 'Mekanik';
export type PersonnelStatus = 'Aktif' | 'Nonaktif';

export interface Personnel {
  id: string;
  nama: string;
  peran: PersonnelRole;
  kontak: string;
  status: PersonnelStatus;
}

export interface RouteTariff {
  id: string;
  namaTujuan: string;
  lokasi: string;
  tarifPerKg: number;
}

export interface Sparepart {
  id: string;
  namaBarang: string;
  satuan: string;
  hargaStandar: number;
  stok: number;
}

export type ApprovalStatus = 'Menunggu' | 'Disetujui' | 'Ditolak';

export interface SlipDisbursement {
  id: string;
  kodeTransaksi: string;
  tglCair: string; // YYYY-MM-DD
  routeId: string;
  unitId?: string;
  upahOt: number;
  totalUnitNaik: number;
  retase: number;
  volumeKg: number;
  totalPencairan: number;
  potonganSlip: number;
  catatanPotongan?: string;
  pph23Rate: number;
  pph23: number;
  totalPembayaran: number;
  statusApproval: ApprovalStatus;
  approvedBy?: string;
  approvedAt?: string;
  buktiFoto?: string;
  createdBy: string;
  createdAt: string;
}

export type FuelType = 'Solar Subsidi' | 'Dexlite' | 'Pertamina Dex';

export interface BbmLog {
  id: string;
  tanggal: string;
  unitId: string;
  driverId: string;
  routeId: string;
  retase: number;
  jenisBbm: FuelType;
  liter: number;
  hargaPerLiter: number;
  totalBiaya: number;
  noNota: string;
  keterangan: string;
}

export type WorkshopStatus = 'Antre' | 'Proses' | 'Selesai';

export interface WorkshopPart {
  id: string;
  sparepartId?: string;
  namaSparepart: string;
  qty: number;
  hargaSatuan: number;
}

export interface WorkshopLog {
  id: string;
  kodeServis: string;
  tglMasuk: string;
  tglSelesai?: string;
  unitId: string;
  driverId: string;
  mechanicId: string;
  perbaikan: string;
  status: WorkshopStatus;
  parts: WorkshopPart[];
}

export type AuditAction = 'CREATE' | 'UPDATE' | 'DELETE' | 'APPROVE' | 'REJECT' | 'SYSTEM';

export interface AuditLog {
  id: string;
  timestamp: string;
  userName: string;
  userRole: UserRole;
  module: string;
  action: AuditAction;
  summary: string;
}

export interface AppDataState {
  units: Unit[];
  personnel: Personnel[];
  routes: RouteTariff[];
  spareparts: Sparepart[];
  slips: SlipDisbursement[];
  bbmLogs: BbmLog[];
  workshopLogs: WorkshopLog[];
  auditLogs: AuditLog[];
  users: User[];
}

export type NavPage =
  | 'dashboard'
  | 'slip'
  | 'bbm'
  | 'workshop'
  | 'master'
  | 'reports'
  | 'users'
  | 'audit';

export type Permission =
  | 'view_dashboard'
  | 'view_slip'
  | 'crud_slip'
  | 'approve_slip'
  | 'view_bbm'
  | 'crud_bbm'
  | 'view_workshop'
  | 'crud_workshop'
  | 'view_master'
  | 'crud_master'
  | 'view_reports'
  | 'view_audit'
  | 'manage_users';
