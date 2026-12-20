import type { VercelRequest, VercelResponse } from '@vercel/node';
import { neon } from '@neondatabase/serverless';
import crypto from 'node:crypto';

type UserRole = 'master_admin' | 'admin' | 'supervisor';

interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  active: boolean;
}

const DATABASE_URL = process.env.DATABASE_URL;
const AUTH_SECRET = process.env.AUTH_SECRET || 'cpo-ops-secret-change-in-prod';

function getSql() {
  if (!DATABASE_URL) {
    throw new Error('DATABASE_URL environment variable is not set');
  }
  return neon(DATABASE_URL);
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(':');
  if (!salt || !hash) return false;
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(derived, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function signToken(user: AuthUser): string {
  const payload = Buffer.from(
    JSON.stringify({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      exp: Date.now() + 1000 * 60 * 60 * 24 * 7, // 7 days
    })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', AUTH_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token: string): AuthUser | null {
  try {
    const [payload, sig] = token.split('.');
    if (!payload || !sig) return null;
    const expected = crypto
      .createHmac('sha256', AUTH_SECRET)
      .update(payload)
      .digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data.exp || Date.now() > data.exp) return null;
    return {
      id: data.id,
      name: data.name,
      email: data.email,
      role: data.role,
      active: true,
    };
  } catch {
    return null;
  }
}

function genId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`;
}

let initialized = false;

async function ensureInitialized() {
  if (initialized) return;
  const sql = getSql();

  await sql`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('master_admin', 'admin', 'supervisor')),
      active BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS units (
      id TEXT PRIMARY KEY,
      nopol TEXT UNIQUE NOT NULL,
      jenis_tangki TEXT NOT NULL,
      kapasitas_kg NUMERIC NOT NULL,
      status TEXT NOT NULL DEFAULT 'Aktif'
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS personnel (
      id TEXT PRIMARY KEY,
      nama TEXT NOT NULL,
      peran TEXT NOT NULL CHECK (peran IN ('Driver', 'Mekanik')),
      kontak TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Aktif'
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS routes (
      id TEXT PRIMARY KEY,
      nama_tujuan TEXT NOT NULL,
      lokasi TEXT NOT NULL,
      tarif_per_kg NUMERIC NOT NULL
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS spareparts (
      id TEXT PRIMARY KEY,
      nama_barang TEXT NOT NULL,
      satuan TEXT NOT NULL,
      harga_standar NUMERIC NOT NULL DEFAULT 0,
      stok INTEGER NOT NULL DEFAULT 0
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS slip_disbursements (
      id TEXT PRIMARY KEY,
      kode_transaksi TEXT NOT NULL,
      tgl_cair TEXT NOT NULL,
      route_id TEXT NOT NULL,
      upah_ot NUMERIC NOT NULL,
      total_unit_naik INTEGER NOT NULL,
      retase INTEGER NOT NULL,
      volume_kg NUMERIC NOT NULL,
      total_pencairan NUMERIC NOT NULL,
      potongan_slip NUMERIC NOT NULL DEFAULT 0,
      catatan_potongan TEXT NOT NULL DEFAULT '',
      pph_23_rate NUMERIC NOT NULL DEFAULT 2,
      pph_23 NUMERIC NOT NULL,
      total_pembayaran NUMERIC NOT NULL,
      status_approval TEXT NOT NULL DEFAULT 'Menunggu',
      approved_by TEXT,
      approved_at TEXT,
      bukti_foto TEXT,
      created_by TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`
    ALTER TABLE slip_disbursements ADD COLUMN IF NOT EXISTS unit_id TEXT
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS bbm_logs (
      id TEXT PRIMARY KEY,
      tanggal TEXT NOT NULL,
      unit_id TEXT NOT NULL,
      driver_id TEXT NOT NULL,
      route_id TEXT NOT NULL,
      retase INTEGER NOT NULL DEFAULT 1,
      jenis_bbm TEXT NOT NULL,
      liter NUMERIC NOT NULL,
      harga_per_liter NUMERIC NOT NULL,
      total_biaya NUMERIC NOT NULL,
      no_nota TEXT NOT NULL DEFAULT '-',
      keterangan TEXT NOT NULL DEFAULT ''
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS workshop_logs (
      id TEXT PRIMARY KEY,
      kode_servis TEXT NOT NULL,
      tgl_masuk TEXT NOT NULL,
      tgl_selesai TEXT,
      unit_id TEXT NOT NULL,
      driver_id TEXT NOT NULL,
      mechanic_id TEXT NOT NULL,
      perbaikan TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Antre'
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS workshop_parts (
      id TEXT PRIMARY KEY,
      workshop_log_id TEXT NOT NULL REFERENCES workshop_logs(id) ON DELETE CASCADE,
      sparepart_id TEXT,
      nama_sparepart TEXT NOT NULL,
      qty INTEGER NOT NULL,
      harga_satuan NUMERIC NOT NULL
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      user_name TEXT NOT NULL,
      user_role TEXT NOT NULL,
      module TEXT NOT NULL,
      action TEXT NOT NULL,
      summary TEXT NOT NULL
    )
  `;

  // Seed ONLY the 3 role-named initial accounts (no dummy names, no dummy operational data)
  const initialAccounts: Array<{
    id: string;
    name: string;
    email: string;
    password: string;
    role: UserRole;
  }> = [
    {
      id: 'usr-master-admin',
      name: 'Master Admin',
      email: 'master@data-cpo.id',
      password: 'master123',
      role: 'master_admin',
    },
    {
      id: 'usr-admin',
      name: 'Admin',
      email: 'admin@data-cpo.id',
      password: 'admin123',
      role: 'admin',
    },
    {
      id: 'usr-supervisor',
      name: 'Supervisor',
      email: 'supervisor@data-cpo.id',
      password: 'supervisor123',
      role: 'supervisor',
    },
  ];

  for (const acc of initialAccounts) {
    const pwHash = hashPassword(acc.password);
    await sql`
      INSERT INTO users (id, name, email, password_hash, role, active)
      VALUES (${acc.id}, ${acc.name}, ${acc.email}, ${pwHash}, ${acc.role}, true)
      ON CONFLICT (email) DO NOTHING
    `;
  }

  initialized = true;
}

async function logAudit(
  user: AuthUser,
  module: string,
  action: string,
  summary: string
) {
  const sql = getSql();
  await sql`
    INSERT INTO audit_logs (id, user_name, user_role, module, action, summary)
    VALUES (${genId('aud')}, ${user.name}, ${user.role}, ${module}, ${action}, ${summary})
  `;
}

async function getAuthUser(req: VercelRequest): Promise<AuthUser | null> {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  const decoded = verifyToken(token);
  if (!decoded) return null;
  const sql = getSql();
  const rows = await sql`
    SELECT id, name, email, role, active FROM users WHERE id = ${decoded.id} LIMIT 1
  `;
  if (rows.length === 0 || !rows[0].active) return null;
  return {
    id: String(rows[0].id),
    name: String(rows[0].name),
    email: String(rows[0].email),
    role: rows[0].role as UserRole,
    active: Boolean(rows[0].active),
  };
}

function requireRole(user: AuthUser | null, allowed: UserRole[], res: VercelResponse): user is AuthUser {
  if (!user) {
    res.status(401).json({ error: 'Sesi tidak valid. Silakan masuk kembali.' });
    return false;
  }
  if (!allowed.includes(user.role)) {
    res.status(403).json({ error: 'Anda tidak memiliki hak akses untuk tindakan ini.' });
    return false;
  }
  return true;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  try {
    await ensureInitialized();
    const sql = getSql();

    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = url.pathname.replace(/^\/api/, '') || '/';
    const parts = pathname.split('/').filter(Boolean);
    const method = req.method || 'GET';
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};

    // --- Health ---
    if (parts[0] === 'health' && method === 'GET') {
      return res.status(200).json({ ok: true, db: 'neon' });
    }

    // --- Auth ---
    if (parts[0] === 'auth' && parts[1] === 'login' && method === 'POST') {
      const email = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '');
      const rows = await sql`
        SELECT id, name, email, password_hash, role, active
        FROM users WHERE LOWER(email) = ${email} LIMIT 1
      `;
      if (rows.length === 0) {
        return res.status(401).json({ error: 'Email atau kata sandi tidak sesuai.' });
      }
      const row = rows[0];
      if (!row.active) {
        return res.status(403).json({ error: 'Akun Anda sedang dinonaktifkan.' });
      }
      if (!verifyPassword(password, String(row.password_hash))) {
        return res.status(401).json({ error: 'Email atau kata sandi tidak sesuai.' });
      }
      const user: AuthUser = {
        id: String(row.id),
        name: String(row.name),
        email: String(row.email),
        role: row.role as UserRole,
        active: Boolean(row.active),
      };
      const token = signToken(user);
      return res.status(200).json({ token, user });
    }

    if (parts[0] === 'auth' && parts[1] === 'me' && method === 'GET') {
      const user = await getAuthUser(req);
      if (!user) return res.status(401).json({ error: 'Unauthorized' });
      return res.status(200).json({ user });
    }

    // All endpoints below require authentication
    const user = await getAuthUser(req);
    if (!user) {
      return res.status(401).json({ error: 'Sesi tidak valid. Silakan masuk kembali.' });
    }

    // --- Bootstrap ---
    if (parts[0] === 'bootstrap' && method === 'GET') {
      const [
        units,
        personnel,
        routes,
        spareparts,
        slips,
        bbmLogs,
        workshopLogs,
        workshopParts,
        auditLogs,
        users,
      ] = await Promise.all([
        sql`SELECT * FROM units ORDER BY nopol ASC`,
        sql`SELECT * FROM personnel ORDER BY nama ASC`,
        sql`SELECT * FROM routes ORDER BY nama_tujuan ASC`,
        sql`SELECT * FROM spareparts ORDER BY nama_barang ASC`,
        sql`SELECT * FROM slip_disbursements ORDER BY tgl_cair DESC, created_at DESC`,
        sql`SELECT * FROM bbm_logs ORDER BY tanggal DESC, id DESC`,
        sql`SELECT * FROM workshop_logs ORDER BY tgl_masuk DESC, id DESC`,
        sql`SELECT * FROM workshop_parts`,
        sql`SELECT * FROM audit_logs ORDER BY timestamp DESC LIMIT 200`,
        user.role === 'master_admin'
          ? sql`SELECT id, name, email, role, active, created_at FROM users ORDER BY created_at ASC`
          : Promise.resolve([]),
      ]);

      const partsByLog = new Map<string, Array<{
        id: string;
        sparepartId?: string;
        namaSparepart: string;
        qty: number;
        hargaSatuan: number;
      }>>();

      for (const p of workshopParts) {
        const logId = String(p.workshop_log_id);
        const list = partsByLog.get(logId) || [];
        list.push({
          id: String(p.id),
          sparepartId: p.sparepart_id ? String(p.sparepart_id) : undefined,
          namaSparepart: String(p.nama_sparepart),
          qty: Number(p.qty),
          hargaSatuan: Number(p.harga_satuan),
        });
        partsByLog.set(logId, list);
      }

      return res.status(200).json({
        units: units.map((u) => ({
          id: String(u.id),
          nopol: String(u.nopol),
          jenisTangki: String(u.jenis_tangki),
          kapasitasKg: Number(u.kapasitas_kg),
          status: String(u.status),
        })),
        personnel: personnel.map((p) => ({
          id: String(p.id),
          nama: String(p.nama),
          peran: String(p.peran),
          kontak: String(p.kontak || ''),
          status: String(p.status),
        })),
        routes: routes.map((r) => ({
          id: String(r.id),
          namaTujuan: String(r.nama_tujuan),
          lokasi: String(r.lokasi),
          tarifPerKg: Number(r.tarif_per_kg),
        })),
        spareparts: spareparts.map((s) => ({
          id: String(s.id),
          namaBarang: String(s.nama_barang),
          satuan: String(s.satuan),
          hargaStandar: Number(s.harga_standar),
          stok: Number(s.stok),
        })),
        slips: slips.map((s) => ({
          id: String(s.id),
          kodeTransaksi: String(s.kode_transaksi),
          tglCair: String(s.tgl_cair),
          routeId: String(s.route_id),
          unitId: s.unit_id ? String(s.unit_id) : undefined,
          upahOt: Number(s.upah_ot),
          totalUnitNaik: Number(s.total_unit_naik),
          retase: Number(s.retase),
          volumeKg: Number(s.volume_kg),
          totalPencairan: Number(s.total_pencairan),
          potonganSlip: Number(s.potongan_slip),
          catatanPotongan: String(s.catatan_potongan || ''),
          pph23Rate: Number(s.pph_23_rate),
          pph23: Number(s.pph_23),
          totalPembayaran: Number(s.total_pembayaran),
          statusApproval: String(s.status_approval),
          approvedBy: s.approved_by ? String(s.approved_by) : undefined,
          approvedAt: s.approved_at ? String(s.approved_at) : undefined,
          buktiFoto: s.bukti_foto ? String(s.bukti_foto) : undefined,
          createdBy: String(s.created_by),
          createdAt: String(s.created_at),
        })),
        bbmLogs: bbmLogs.map((b) => ({
          id: String(b.id),
          tanggal: String(b.tanggal),
          unitId: String(b.unit_id),
          driverId: String(b.driver_id),
          routeId: String(b.route_id),
          retase: Number(b.retase),
          jenisBbm: String(b.jenis_bbm),
          liter: Number(b.liter),
          hargaPerLiter: Number(b.harga_per_liter),
          totalBiaya: Number(b.total_biaya),
          noNota: String(b.no_nota || '-'),
          keterangan: String(b.keterangan || ''),
        })),
        workshopLogs: workshopLogs.map((w) => ({
          id: String(w.id),
          kodeServis: String(w.kode_servis),
          tglMasuk: String(w.tgl_masuk),
          tglSelesai: w.tgl_selesai ? String(w.tgl_selesai) : undefined,
          unitId: String(w.unit_id),
          driverId: String(w.driver_id),
          mechanicId: String(w.mechanic_id),
          perbaikan: String(w.perbaikan),
          status: String(w.status),
          parts: partsByLog.get(String(w.id)) || [],
        })),
        auditLogs: auditLogs.map((a) => ({
          id: String(a.id),
          timestamp: String(a.timestamp),
          userName: String(a.user_name),
          userRole: String(a.user_role),
          module: String(a.module),
          action: String(a.action),
          summary: String(a.summary),
        })),
        users: users.map((u) => ({
          id: String(u.id),
          name: String(u.name),
          email: String(u.email),
          role: String(u.role),
          active: Boolean(u.active),
          createdAt: String(u.created_at),
        })),
      });
    }

    // --- Users Management (master_admin only) ---
    if (parts[0] === 'users') {
      if (!requireRole(user, ['master_admin'], res)) return;

      if (method === 'POST' && !parts[1]) {
        const name = String(body.name || '').trim();
        const email = String(body.email || '').trim().toLowerCase();
        const password = String(body.password || '');
        const role = String(body.role || 'admin') as UserRole;
        const active = body.active !== false;

        if (!name || !email || password.length < 6) {
          return res.status(400).json({ error: 'Nama, email, dan kata sandi (min. 6 karakter) wajib diisi.' });
        }
        const dup = await sql`SELECT id FROM users WHERE LOWER(email) = ${email} LIMIT 1`;
        if (dup.length > 0) {
          return res.status(400).json({ error: `Email ${email} sudah terdaftar.` });
        }
        const id = genId('usr');
        await sql`
          INSERT INTO users (id, name, email, password_hash, role, active)
          VALUES (${id}, ${name}, ${email}, ${hashPassword(password)}, ${role}, ${active})
        `;
        await logAudit(user, 'Manajemen Akun', 'CREATE', `Buat akun ${name} (${email}, peran: ${role})`);
        return res.status(201).json({ id });
      }

      if (method === 'PUT' && parts[1]) {
        const id = parts[1];
        const name = String(body.name || '').trim();
        const email = String(body.email || '').trim().toLowerCase();
        const role = String(body.role || 'admin') as UserRole;
        const active = Boolean(body.active);
        const password = String(body.password || '');

        const dup = await sql`SELECT id FROM users WHERE LOWER(email) = ${email} AND id <> ${id} LIMIT 1`;
        if (dup.length > 0) {
          return res.status(400).json({ error: `Email ${email} sudah digunakan akun lain.` });
        }

        if (password.length > 0) {
          if (password.length < 6) {
            return res.status(400).json({ error: 'Kata sandi baru minimal 6 karakter.' });
          }
          await sql`
            UPDATE users
            SET name = ${name}, email = ${email}, role = ${role}, active = ${active}, password_hash = ${hashPassword(password)}
            WHERE id = ${id}
          `;
        } else {
          await sql`
            UPDATE users
            SET name = ${name}, email = ${email}, role = ${role}, active = ${active}
            WHERE id = ${id}
          `;
        }
        await logAudit(user, 'Manajemen Akun', 'UPDATE', `Perbarui akun ${name} (${email}, peran: ${role})`);
        return res.status(200).json({ ok: true });
      }

      if (method === 'DELETE' && parts[1]) {
        const id = parts[1];
        if (id === user.id) {
          return res.status(400).json({ error: 'Tidak dapat menghapus akun yang sedang digunakan.' });
        }
        const target = await sql`SELECT name, email FROM users WHERE id = ${id} LIMIT 1`;
        await sql`DELETE FROM users WHERE id = ${id}`;
        await logAudit(user, 'Manajemen Akun', 'DELETE', `Hapus akun ${target[0]?.name || id}`);
        return res.status(200).json({ ok: true });
      }
    }

    // --- Units (admin only) ---
    if (parts[0] === 'units') {
      if (!requireRole(user, ['admin'], res)) return;

      if (method === 'POST' && !parts[1]) {
        const nopol = String(body.nopol || '').trim().toUpperCase().replace(/\s+/g, ' ');
        const dup = await sql`SELECT id FROM units WHERE UPPER(nopol) = ${nopol} LIMIT 1`;
        if (dup.length > 0) {
          return res.status(400).json({ error: `Nomor polisi ${nopol} sudah terdaftar.` });
        }
        const id = genId('unit');
        await sql`
          INSERT INTO units (id, nopol, jenis_tangki, kapasitas_kg, status)
          VALUES (${id}, ${nopol}, ${String(body.jenisTangki || '')}, ${Number(body.kapasitasKg) || 0}, ${String(body.status || 'Aktif')})
        `;
        await logAudit(user, 'Master Armada', 'CREATE', `Tambah unit ${nopol}`);
        return res.status(201).json({ id });
      }

      if (method === 'PUT' && parts[1]) {
        const id = parts[1];
        const nopol = String(body.nopol || '').trim().toUpperCase().replace(/\s+/g, ' ');
        const dup = await sql`SELECT id FROM units WHERE UPPER(nopol) = ${nopol} AND id <> ${id} LIMIT 1`;
        if (dup.length > 0) {
          return res.status(400).json({ error: `Nomor polisi ${nopol} sudah terdaftar.` });
        }
        await sql`
          UPDATE units
          SET nopol = ${nopol}, jenis_tangki = ${String(body.jenisTangki || '')}, kapasitas_kg = ${Number(body.kapasitasKg) || 0}, status = ${String(body.status || 'Aktif')}
          WHERE id = ${id}
        `;
        await logAudit(user, 'Master Armada', 'UPDATE', `Perbarui unit ${nopol}`);
        return res.status(200).json({ ok: true });
      }

      if (method === 'DELETE' && parts[1]) {
        const id = parts[1];
        const target = await sql`SELECT nopol FROM units WHERE id = ${id} LIMIT 1`;
        await sql`DELETE FROM units WHERE id = ${id}`;
        await logAudit(user, 'Master Armada', 'DELETE', `Hapus unit ${target[0]?.nopol || id}`);
        return res.status(200).json({ ok: true });
      }
    }

    // --- Personnel (admin only) ---
    if (parts[0] === 'personnel') {
      if (!requireRole(user, ['admin'], res)) return;

      if (method === 'POST' && !parts[1]) {
        const id = genId('prs');
        const nama = String(body.nama || '').trim();
        await sql`
          INSERT INTO personnel (id, nama, peran, kontak, status)
          VALUES (${id}, ${nama}, ${String(body.peran || 'Driver')}, ${String(body.kontak || '')}, ${String(body.status || 'Aktif')})
        `;
        await logAudit(user, 'Master Personel', 'CREATE', `Tambah ${body.peran} ${nama}`);
        return res.status(201).json({ id });
      }

      if (method === 'PUT' && parts[1]) {
        const id = parts[1];
        const nama = String(body.nama || '').trim();
        await sql`
          UPDATE personnel
          SET nama = ${nama}, peran = ${String(body.peran || 'Driver')}, kontak = ${String(body.kontak || '')}, status = ${String(body.status || 'Aktif')}
          WHERE id = ${id}
        `;
        await logAudit(user, 'Master Personel', 'UPDATE', `Perbarui ${body.peran} ${nama}`);
        return res.status(200).json({ ok: true });
      }

      if (method === 'DELETE' && parts[1]) {
        const id = parts[1];
        const target = await sql`SELECT nama FROM personnel WHERE id = ${id} LIMIT 1`;
        await sql`DELETE FROM personnel WHERE id = ${id}`;
        await logAudit(user, 'Master Personel', 'DELETE', `Hapus personel ${target[0]?.nama || id}`);
        return res.status(200).json({ ok: true });
      }
    }

    // --- Routes (admin only) ---
    if (parts[0] === 'routes') {
      if (!requireRole(user, ['admin'], res)) return;

      if (method === 'POST' && !parts[1]) {
        const id = genId('rt');
        await sql`
          INSERT INTO routes (id, nama_tujuan, lokasi, tarif_per_kg)
          VALUES (${id}, ${String(body.namaTujuan || '').trim()}, ${String(body.lokasi || '').trim()}, ${Number(body.tarifPerKg) || 0})
        `;
        await logAudit(user, 'Master Tujuan', 'CREATE', `Tambah tujuan ${body.namaTujuan}`);
        return res.status(201).json({ id });
      }

      if (method === 'PUT' && parts[1]) {
        const id = parts[1];
        await sql`
          UPDATE routes
          SET nama_tujuan = ${String(body.namaTujuan || '').trim()}, lokasi = ${String(body.lokasi || '').trim()}, tarif_per_kg = ${Number(body.tarifPerKg) || 0}
          WHERE id = ${id}
        `;
        await logAudit(user, 'Master Tujuan', 'UPDATE', `Perbarui tujuan ${body.namaTujuan}`);
        return res.status(200).json({ ok: true });
      }

      if (method === 'DELETE' && parts[1]) {
        const id = parts[1];
        const target = await sql`SELECT nama_tujuan FROM routes WHERE id = ${id} LIMIT 1`;
        await sql`DELETE FROM routes WHERE id = ${id}`;
        await logAudit(user, 'Master Tujuan', 'DELETE', `Hapus tujuan ${target[0]?.nama_tujuan || id}`);
        return res.status(200).json({ ok: true });
      }
    }

    // --- Spareparts (admin only) ---
    if (parts[0] === 'spareparts') {
      if (!requireRole(user, ['admin'], res)) return;

      if (method === 'POST' && !parts[1]) {
        const id = genId('sp');
        await sql`
          INSERT INTO spareparts (id, nama_barang, satuan, harga_standar, stok)
          VALUES (${id}, ${String(body.namaBarang || '').trim()}, ${String(body.satuan || 'Pcs')}, ${Number(body.hargaStandar) || 0}, ${Number(body.stok) || 0})
        `;
        await logAudit(user, 'Master Sparepart', 'CREATE', `Tambah sparepart ${body.namaBarang}`);
        return res.status(201).json({ id });
      }

      if (method === 'PUT' && parts[1]) {
        const id = parts[1];
        await sql`
          UPDATE spareparts
          SET nama_barang = ${String(body.namaBarang || '').trim()}, satuan = ${String(body.satuan || 'Pcs')}, harga_standar = ${Number(body.hargaStandar) || 0}, stok = ${Number(body.stok) || 0}
          WHERE id = ${id}
        `;
        await logAudit(user, 'Master Sparepart', 'UPDATE', `Perbarui sparepart ${body.namaBarang}`);
        return res.status(200).json({ ok: true });
      }

      if (method === 'DELETE' && parts[1]) {
        const id = parts[1];
        const target = await sql`SELECT nama_barang FROM spareparts WHERE id = ${id} LIMIT 1`;
        await sql`DELETE FROM spareparts WHERE id = ${id}`;
        await logAudit(user, 'Master Sparepart', 'DELETE', `Hapus sparepart ${target[0]?.nama_barang || id}`);
        return res.status(200).json({ ok: true });
      }
    }

    // --- Slips ---
    if (parts[0] === 'slips') {
      if (method === 'POST' && parts[1] && parts[2] === 'approval') {
        if (!requireRole(user, ['supervisor'], res)) return;
        const id = parts[1];
        const status = body.status === 'Ditolak' ? 'Ditolak' : 'Disetujui';
        const nowIso = new Date().toISOString();
        const target = await sql`SELECT kode_transaksi FROM slip_disbursements WHERE id = ${id} LIMIT 1`;
        await sql`
          UPDATE slip_disbursements
          SET status_approval = ${status}, approved_by = ${user.name}, approved_at = ${nowIso}
          WHERE id = ${id}
        `;
        await logAudit(
          user,
          'Pencairan Slip',
          status === 'Disetujui' ? 'APPROVE' : 'REJECT',
          `${status === 'Disetujui' ? 'Menyetujui' : 'Menolak'} slip ${target[0]?.kode_transaksi || id}`
        );
        return res.status(200).json({ ok: true });
      }

      if (!requireRole(user, ['admin'], res)) return;

      if (method === 'POST' && !parts[1]) {
        const id = genId('slp');
        await sql`
          INSERT INTO slip_disbursements (
            id, kode_transaksi, tgl_cair, route_id, unit_id, upah_ot, total_unit_naik, retase,
            volume_kg, total_pencairan, potongan_slip, catatan_potongan, pph_23_rate,
            pph_23, total_pembayaran, status_approval, bukti_foto, created_by
          ) VALUES (
            ${id}, ${String(body.kodeTransaksi)}, ${String(body.tglCair)}, ${String(body.routeId)},
            ${body.unitId || null}, ${Number(body.upahOt)}, ${Number(body.totalUnitNaik)}, ${Number(body.retase)},
            ${Number(body.volumeKg)}, ${Number(body.totalPencairan)}, ${Number(body.potonganSlip) || 0},
            ${String(body.catatanPotongan || '')}, ${Number(body.pph23Rate) || 2},
            ${Number(body.pph23)}, ${Number(body.totalPembayaran)}, 'Menunggu',
            ${body.buktiFoto || null}, ${user.name}
          )
        `;
        await logAudit(user, 'Pencairan Slip', 'CREATE', `Input slip ${body.kodeTransaksi}`);
        return res.status(201).json({ id });
      }

      if (method === 'PUT' && parts[1]) {
        const id = parts[1];
        await sql`
          UPDATE slip_disbursements SET
            kode_transaksi = ${String(body.kodeTransaksi)},
            tgl_cair = ${String(body.tglCair)},
            route_id = ${String(body.routeId)},
            unit_id = ${body.unitId || null},
            upah_ot = ${Number(body.upahOt)},
            total_unit_naik = ${Number(body.totalUnitNaik)},
            retase = ${Number(body.retase)},
            volume_kg = ${Number(body.volumeKg)},
            total_pencairan = ${Number(body.totalPencairan)},
            potongan_slip = ${Number(body.potonganSlip) || 0},
            catatan_potongan = ${String(body.catatanPotongan || '')},
            pph_23_rate = ${Number(body.pph23Rate) || 2},
            pph_23 = ${Number(body.pph23)},
            total_pembayaran = ${Number(body.totalPembayaran)},
            bukti_foto = ${body.buktiFoto || null}
          WHERE id = ${id}
        `;
        await logAudit(user, 'Pencairan Slip', 'UPDATE', `Ubah slip ${body.kodeTransaksi}`);
        return res.status(200).json({ ok: true });
      }

      if (method === 'DELETE' && parts[1]) {
        const id = parts[1];
        const target = await sql`SELECT kode_transaksi FROM slip_disbursements WHERE id = ${id} LIMIT 1`;
        await sql`DELETE FROM slip_disbursements WHERE id = ${id}`;
        await logAudit(user, 'Pencairan Slip', 'DELETE', `Hapus slip ${target[0]?.kode_transaksi || id}`);
        return res.status(200).json({ ok: true });
      }
    }

    // --- BBM (admin only) ---
    if (parts[0] === 'bbm') {
      if (!requireRole(user, ['admin'], res)) return;

      if (method === 'POST' && !parts[1]) {
        const id = genId('bbm');
        await sql`
          INSERT INTO bbm_logs (
            id, tanggal, unit_id, driver_id, route_id, retase, jenis_bbm,
            liter, harga_per_liter, total_biaya, no_nota, keterangan
          ) VALUES (
            ${id}, ${String(body.tanggal)}, ${String(body.unitId)}, ${String(body.driverId)},
            ${String(body.routeId || '')}, ${Number(body.retase) || 1}, ${String(body.jenisBbm)},
            ${Number(body.liter)}, ${Number(body.hargaPerLiter)}, ${Number(body.totalBiaya)},
            ${String(body.noNota || '-')}, ${String(body.keterangan || '')}
          )
        `;
        await logAudit(user, 'Laporan BBM', 'CREATE', `Catat BBM nota ${body.noNota || '-'} (${body.liter} L)`);
        return res.status(201).json({ id });
      }

      if (method === 'PUT' && parts[1]) {
        const id = parts[1];
        await sql`
          UPDATE bbm_logs SET
            tanggal = ${String(body.tanggal)},
            unit_id = ${String(body.unitId)},
            driver_id = ${String(body.driverId)},
            route_id = ${String(body.routeId || '')},
            retase = ${Number(body.retase) || 1},
            jenis_bbm = ${String(body.jenisBbm)},
            liter = ${Number(body.liter)},
            harga_per_liter = ${Number(body.hargaPerLiter)},
            total_biaya = ${Number(body.totalBiaya)},
            no_nota = ${String(body.noNota || '-')},
            keterangan = ${String(body.keterangan || '')}
          WHERE id = ${id}
        `;
        await logAudit(user, 'Laporan BBM', 'UPDATE', `Ubah BBM nota ${body.noNota || '-'}`);
        return res.status(200).json({ ok: true });
      }

      if (method === 'DELETE' && parts[1]) {
        const id = parts[1];
        await sql`DELETE FROM bbm_logs WHERE id = ${id}`;
        await logAudit(user, 'Laporan BBM', 'DELETE', `Hapus catatan BBM ${id}`);
        return res.status(200).json({ ok: true });
      }
    }

    // --- Workshop (admin only) ---
    if (parts[0] === 'workshop') {
      if (!requireRole(user, ['admin'], res)) return;

      const syncUnitStatus = async (unitId: string) => {
        const active = await sql`
          SELECT id FROM workshop_logs WHERE unit_id = ${unitId} AND status <> 'Selesai' LIMIT 1
        `;
        const nextStatus = active.length > 0 ? 'Servis' : 'Aktif';
        await sql`
          UPDATE units SET status = ${nextStatus} WHERE id = ${unitId} AND status <> 'Nonaktif'
        `;
      };

      if (method === 'PATCH' && parts[1] && parts[2] === 'status') {
        const id = parts[1];
        const status = String(body.status || 'Proses');
        const tglSelesai = body.tglSelesai || null;
        const target = await sql`SELECT kode_servis, unit_id FROM workshop_logs WHERE id = ${id} LIMIT 1`;
        await sql`
          UPDATE workshop_logs
          SET status = ${status}, tgl_selesai = COALESCE(${tglSelesai}, tgl_selesai)
          WHERE id = ${id}
        `;
        if (target[0]?.unit_id) await syncUnitStatus(String(target[0].unit_id));
        await logAudit(user, 'Perbengkelan', 'UPDATE', `Ubah status ${target[0]?.kode_servis || id} menjadi ${status}`);
        return res.status(200).json({ ok: true });
      }

      if (method === 'POST' && !parts[1]) {
        const id = genId('wrk');
        await sql`
          INSERT INTO workshop_logs (
            id, kode_servis, tgl_masuk, tgl_selesai, unit_id, driver_id, mechanic_id, perbaikan, status
          ) VALUES (
            ${id}, ${String(body.kodeServis)}, ${String(body.tglMasuk)}, ${body.tglSelesai || null},
            ${String(body.unitId)}, ${String(body.driverId || '')}, ${String(body.mechanicId || '')},
            ${String(body.perbaikan)}, ${String(body.status || 'Antre')}
          )
        `;
        const wpList = Array.isArray(body.parts) ? body.parts : [];
        for (const p of wpList) {
          await sql`
            INSERT INTO workshop_parts (id, workshop_log_id, sparepart_id, nama_sparepart, qty, harga_satuan)
            VALUES (${genId('wp')}, ${id}, ${p.sparepartId || null}, ${String(p.namaSparepart)}, ${Number(p.qty) || 1}, ${Number(p.hargaSatuan) || 0})
          `;
        }
        await syncUnitStatus(String(body.unitId));
        await logAudit(user, 'Perbengkelan', 'CREATE', `Catat perbaikan ${body.kodeServis}`);
        return res.status(201).json({ id });
      }

      if (method === 'PUT' && parts[1]) {
        const id = parts[1];
        await sql`
          UPDATE workshop_logs SET
            kode_servis = ${String(body.kodeServis)},
            tgl_masuk = ${String(body.tglMasuk)},
            tgl_selesai = ${body.tglSelesai || null},
            unit_id = ${String(body.unitId)},
            driver_id = ${String(body.driverId || '')},
            mechanic_id = ${String(body.mechanicId || '')},
            perbaikan = ${String(body.perbaikan)},
            status = ${String(body.status || 'Antre')}
          WHERE id = ${id}
        `;
        await sql`DELETE FROM workshop_parts WHERE workshop_log_id = ${id}`;
        const wpList = Array.isArray(body.parts) ? body.parts : [];
        for (const p of wpList) {
          await sql`
            INSERT INTO workshop_parts (id, workshop_log_id, sparepart_id, nama_sparepart, qty, harga_satuan)
            VALUES (${genId('wp')}, ${id}, ${p.sparepartId || null}, ${String(p.namaSparepart)}, ${Number(p.qty) || 1}, ${Number(p.hargaSatuan) || 0})
          `;
        }
        await syncUnitStatus(String(body.unitId));
        await logAudit(user, 'Perbengkelan', 'UPDATE', `Perbarui perbaikan ${body.kodeServis}`);
        return res.status(200).json({ ok: true });
      }

      if (method === 'DELETE' && parts[1]) {
        const id = parts[1];
        const target = await sql`SELECT kode_servis, unit_id FROM workshop_logs WHERE id = ${id} LIMIT 1`;
        await sql`DELETE FROM workshop_logs WHERE id = ${id}`;
        if (target[0]?.unit_id) await syncUnitStatus(String(target[0].unit_id));
        await logAudit(user, 'Perbengkelan', 'DELETE', `Hapus perbaikan ${target[0]?.kode_servis || id}`);
        return res.status(200).json({ ok: true });
      }
    }

    // --- Bulk Import (admin only) ---
    if (parts[0] === 'import' && parts[1] && method === 'POST') {
      if (!requireRole(user, ['admin'], res)) return;
      const entity = parts[1];
      const rows = Array.isArray(body.rows) ? (body.rows as Array<Record<string, string>>) : [];
      if (rows.length === 0) {
        return res.status(400).json({ error: 'Tidak ada baris data untuk diimpor.' });
      }

      const pick = (row: Record<string, string>, ...keys: string[]) => {
        for (const k of keys) {
          const found = Object.keys(row).find(
            (rk) => rk.toLowerCase().replace(/[^a-z0-9]/g, '') === k.toLowerCase().replace(/[^a-z0-9]/g, '')
          );
          if (found && row[found] !== undefined && String(row[found]).trim() !== '') {
            return String(row[found]).trim();
          }
        }
        return '';
      };

      const num = (val: string, fallback = 0) => {
        const cleaned = val.replace(/[^0-9.-]/g, '');
        const n = Number(cleaned);
        return Number.isNaN(n) ? fallback : n;
      };

      let imported = 0;
      let skipped = 0;

      if (entity === 'units') {
        for (const r of rows) {
          const nopol = pick(r, 'No Polisi', 'nopol').toUpperCase().replace(/\s+/g, ' ');
          if (!nopol) { skipped++; continue; }
          const dup = await sql`SELECT id FROM units WHERE UPPER(nopol) = ${nopol} LIMIT 1`;
          if (dup.length > 0) { skipped++; continue; }
          await sql`
            INSERT INTO units (id, nopol, jenis_tangki, kapasitas_kg, status)
            VALUES (${genId('unit')}, ${nopol}, ${pick(r, 'Jenis Tangki', 'jenisTangki') || 'Tangki CPO'}, ${num(pick(r, 'Kapasitas Kg', 'kapasitasKg'), 20000)}, ${pick(r, 'Status', 'status') || 'Aktif'})
          `;
          imported++;
        }
      } else if (entity === 'personnel') {
        for (const r of rows) {
          const nama = pick(r, 'Nama', 'nama');
          if (!nama) { skipped++; continue; }
          const peranRaw = pick(r, 'Peran', 'peran').toLowerCase();
          const peran = peranRaw.includes('mekanik') ? 'Mekanik' : 'Driver';
          await sql`
            INSERT INTO personnel (id, nama, peran, kontak, status)
            VALUES (${genId('prs')}, ${nama}, ${peran}, ${pick(r, 'Kontak', 'kontak')}, ${pick(r, 'Status', 'status') || 'Aktif'})
          `;
          imported++;
        }
      } else if (entity === 'routes') {
        for (const r of rows) {
          const namaTujuan = pick(r, 'Nama Tujuan', 'Tujuan', 'namaTujuan');
          if (!namaTujuan) { skipped++; continue; }
          await sql`
            INSERT INTO routes (id, nama_tujuan, lokasi, tarif_per_kg)
            VALUES (${genId('rt')}, ${namaTujuan}, ${pick(r, 'Lokasi', 'lokasi') || '-'}, ${num(pick(r, 'Tarif Per Kg', 'tarifPerKg'), 0)})
          `;
          imported++;
        }
      } else if (entity === 'spareparts') {
        for (const r of rows) {
          const namaBarang = pick(r, 'Nama Barang', 'namaBarang');
          if (!namaBarang) { skipped++; continue; }
          await sql`
            INSERT INTO spareparts (id, nama_barang, satuan, harga_standar, stok)
            VALUES (${genId('sp')}, ${namaBarang}, ${pick(r, 'Satuan', 'satuan') || 'Pcs'}, ${num(pick(r, 'Harga Standar', 'hargaStandar'), 0)}, ${Math.round(num(pick(r, 'Stok', 'stok'), 0))})
          `;
          imported++;
        }
      } else if (entity === 'slips') {
        const existingRoutes = await sql`SELECT id, nama_tujuan, tarif_per_kg FROM routes`;
        const existingUnits = await sql`SELECT id, nopol FROM units`;
        let seq = (await sql`SELECT id FROM slip_disbursements`).length;

        for (const r of rows) {
          const tglCair = pick(r, 'Tanggal Cair', 'tglCair') || new Date().toISOString().slice(0, 10);
          const tujuanName = pick(r, 'Tujuan', 'Nama Tujuan');
          const volumeKg = num(pick(r, 'Volume Kg', 'Volume', 'volumeKg'), 0);
          if (!tujuanName || volumeKg <= 0) { skipped++; continue; }

          let route = existingRoutes.find(
            (rt) => String(rt.nama_tujuan).toLowerCase() === tujuanName.toLowerCase()
          );
          const upahInput = num(pick(r, 'Upah OT', 'Upah', 'upahOt'), 0);
          if (!route) {
            const newRtId = genId('rt');
            const lokasi = pick(r, 'Lokasi', 'lokasi') || '-';
            await sql`
              INSERT INTO routes (id, nama_tujuan, lokasi, tarif_per_kg)
              VALUES (${newRtId}, ${tujuanName}, ${lokasi}, ${upahInput || 330})
            `;
            route = { id: newRtId, nama_tujuan: tujuanName, tarif_per_kg: upahInput || 330 };
            existingRoutes.push(route);
          }

          const nopolRaw = pick(r, 'No Polisi', 'Nopol').toUpperCase().replace(/\s+/g, ' ');
          let unitId: string | null = null;
          if (nopolRaw) {
            let unit = existingUnits.find((u) => String(u.nopol).toUpperCase() === nopolRaw);
            if (!unit) {
              const newUnitId = genId('unit');
              await sql`
                INSERT INTO units (id, nopol, jenis_tangki, kapasitas_kg, status)
                VALUES (${newUnitId}, ${nopolRaw}, 'Tangki CPO', 20000, 'Aktif')
              `;
              unit = { id: newUnitId, nopol: nopolRaw };
              existingUnits.push(unit);
            }
            unitId = String(unit.id);
          }

          const upahOt = upahInput > 0 ? upahInput : Number(route.tarif_per_kg) || 0;
          const totalUnitNaik = Math.max(1, Math.round(num(pick(r, 'Total Unit Naik', 'Unit Naik'), 1)));
          const retase = Math.max(1, Math.round(num(pick(r, 'Retase'), 1)));
          const potonganSlip = Math.max(0, num(pick(r, 'Potongan Slip', 'Potongan'), 0));
          const pph23Rate = Math.max(0, num(pick(r, 'PPh 23 Persen', 'PPh 23'), 2));
          const totalPencairan = Math.round(volumeKg * upahOt);
          const pph23 = Math.round((pph23Rate / 100) * totalPencairan);
          const totalPembayaran = totalPencairan - potonganSlip - pph23;
          seq++;
          const ym = tglCair.slice(0, 7).replace('-', '');
          const kode = `SLP-${ym}-${String(seq).padStart(3, '0')}`;

          await sql`
            INSERT INTO slip_disbursements (
              id, kode_transaksi, tgl_cair, route_id, unit_id, upah_ot, total_unit_naik, retase,
              volume_kg, total_pencairan, potongan_slip, catatan_potongan, pph_23_rate,
              pph_23, total_pembayaran, status_approval, created_by
            ) VALUES (
              ${genId('slp')}, ${kode}, ${tglCair}, ${String(route.id)}, ${unitId},
              ${upahOt}, ${totalUnitNaik}, ${retase}, ${volumeKg}, ${totalPencairan},
              ${potonganSlip}, ${pick(r, 'Catatan Potongan', 'Catatan')}, ${pph23Rate},
              ${pph23}, ${totalPembayaran}, 'Menunggu', ${user.name}
            )
          `;
          imported++;
        }
      } else if (entity === 'bbm') {
        const existingUnits = await sql`SELECT id, nopol FROM units`;
        const existingPersonnel = await sql`SELECT id, nama, peran FROM personnel`;
        const existingRoutes = await sql`SELECT id, nama_tujuan FROM routes`;

        for (const r of rows) {
          const nopolRaw = pick(r, 'No Polisi', 'Nopol').toUpperCase().replace(/\s+/g, ' ');
          const liter = num(pick(r, 'Liter'), 0);
          if (!nopolRaw || liter <= 0) { skipped++; continue; }

          let unit = existingUnits.find((u) => String(u.nopol).toUpperCase() === nopolRaw);
          if (!unit) {
            const newId = genId('unit');
            await sql`INSERT INTO units (id, nopol, jenis_tangki, kapasitas_kg, status) VALUES (${newId}, ${nopolRaw}, 'Tangki CPO', 20000, 'Aktif')`;
            unit = { id: newId, nopol: nopolRaw };
            existingUnits.push(unit);
          }

          const driverName = pick(r, 'Driver') || 'Driver';
          let driver = existingPersonnel.find((p) => String(p.nama).toLowerCase() === driverName.toLowerCase());
          if (!driver) {
            const newId = genId('prs');
            await sql`INSERT INTO personnel (id, nama, peran, kontak, status) VALUES (${newId}, ${driverName}, 'Driver', '', 'Aktif')`;
            driver = { id: newId, nama: driverName, peran: 'Driver' };
            existingPersonnel.push(driver);
          }

          const tujuanName = pick(r, 'Tujuan');
          const route = existingRoutes.find((rt) => String(rt.nama_tujuan).toLowerCase() === tujuanName.toLowerCase());
          const harga = num(pick(r, 'Harga Per Liter', 'Harga'), 6800);
          const totalBiaya = Math.round(liter * harga);

          await sql`
            INSERT INTO bbm_logs (
              id, tanggal, unit_id, driver_id, route_id, retase, jenis_bbm,
              liter, harga_per_liter, total_biaya, no_nota, keterangan
            ) VALUES (
              ${genId('bbm')}, ${pick(r, 'Tanggal') || new Date().toISOString().slice(0, 10)},
              ${String(unit.id)}, ${String(driver.id)}, ${route ? String(route.id) : ''},
              ${Math.max(1, Math.round(num(pick(r, 'Retase'), 1)))},
              ${pick(r, 'Jenis BBM') || 'Solar Subsidi'}, ${liter}, ${harga}, ${totalBiaya},
              ${pick(r, 'No Nota') || '-'}, ${pick(r, 'Keterangan')}
            )
          `;
          imported++;
        }
      } else if (entity === 'workshop') {
        const existingUnits = await sql`SELECT id, nopol FROM units`;
        const existingPersonnel = await sql`SELECT id, nama, peran FROM personnel`;
        let seq = (await sql`SELECT id FROM workshop_logs`).length;

        for (const r of rows) {
          const nopolRaw = pick(r, 'No Polisi', 'Nopol').toUpperCase().replace(/\s+/g, ' ');
          const perbaikan = pick(r, 'Perbaikan');
          if (!nopolRaw || !perbaikan) { skipped++; continue; }

          let unit = existingUnits.find((u) => String(u.nopol).toUpperCase() === nopolRaw);
          if (!unit) {
            const newId = genId('unit');
            await sql`INSERT INTO units (id, nopol, jenis_tangki, kapasitas_kg, status) VALUES (${newId}, ${nopolRaw}, 'Tangki CPO', 20000, 'Aktif')`;
            unit = { id: newId, nopol: nopolRaw };
            existingUnits.push(unit);
          }

          const driverName = pick(r, 'Driver');
          let driverId = '';
          if (driverName) {
            let d = existingPersonnel.find((p) => String(p.nama).toLowerCase() === driverName.toLowerCase());
            if (!d) {
              const newId = genId('prs');
              await sql`INSERT INTO personnel (id, nama, peran, kontak, status) VALUES (${newId}, ${driverName}, 'Driver', '', 'Aktif')`;
              d = { id: newId, nama: driverName, peran: 'Driver' };
              existingPersonnel.push(d);
            }
            driverId = String(d.id);
          }

          const mechName = pick(r, 'Mekanik');
          let mechId = '';
          if (mechName) {
            let m = existingPersonnel.find((p) => String(p.nama).toLowerCase() === mechName.toLowerCase());
            if (!m) {
              const newId = genId('prs');
              await sql`INSERT INTO personnel (id, nama, peran, kontak, status) VALUES (${newId}, ${mechName}, 'Mekanik', '', 'Aktif')`;
              m = { id: newId, nama: mechName, peran: 'Mekanik' };
              existingPersonnel.push(m);
            }
            mechId = String(m.id);
          }

          seq++;
          const tglMasuk = pick(r, 'Tanggal Masuk', 'Tanggal') || new Date().toISOString().slice(0, 10);
          const tglSelesai = pick(r, 'Tanggal Selesai') || null;
          const status = pick(r, 'Status') || (tglSelesai ? 'Selesai' : 'Antre');
          const ym = tglMasuk.slice(0, 7).replace('-', '');
          const kodeServis = `SRV-${ym}-${String(seq).padStart(3, '0')}`;
          const logId = genId('wrk');

          await sql`
            INSERT INTO workshop_logs (
              id, kode_servis, tgl_masuk, tgl_selesai, unit_id, driver_id, mechanic_id, perbaikan, status
            ) VALUES (
              ${logId}, ${kodeServis}, ${tglMasuk}, ${tglSelesai}, ${String(unit.id)},
              ${driverId}, ${mechId}, ${perbaikan}, ${status}
            )
          `;

          const spName = pick(r, 'Sparepart', 'Barang yg diganti');
          if (spName) {
            await sql`
              INSERT INTO workshop_parts (id, workshop_log_id, sparepart_id, nama_sparepart, qty, harga_satuan)
              VALUES (${genId('wp')}, ${logId}, NULL, ${spName}, ${Math.max(1, Math.round(num(pick(r, 'Qty'), 1)))}, ${num(pick(r, 'Harga Satuan', 'Harga'), 0)})
            `;
          }
          imported++;
        }
      } else {
        return res.status(400).json({ error: 'Jenis impor tidak dikenali.' });
      }

      await logAudit(user, `Impor ${entity}`, 'CREATE', `Impor ${imported} baris data dari Excel/CSV`);
      return res.status(200).json({ imported, skipped });
    }

    return res.status(404).json({ error: 'Endpoint tidak ditemukan.' });
  } catch (err) {
    console.error('API Error:', err);
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Terjadi kesalahan server.',
    });
  }
}
