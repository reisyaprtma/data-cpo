import * as XLSX from 'xlsx';

export type ImportEntity =
  | 'slips'
  | 'bbm'
  | 'workshop'
  | 'units'
  | 'personnel'
  | 'routes'
  | 'spareparts';

interface TemplateConfig {
  filename: string;
  sheetName: string;
  headers: string[];
  exampleRow: Array<string | number>;
  colWidths: number[];
}

export const TEMPLATE_CONFIGS: Record<ImportEntity, TemplateConfig> = {
  slips: {
    filename: 'template-pencairan-slip.xlsx',
    sheetName: 'Pencairan Slip',
    headers: [
      'Tanggal Cair',
      'Tujuan',
      'Lokasi',
      'No Polisi',
      'Upah OT',
      'Total Unit Naik',
      'Retase',
      'Volume Kg',
      'Potongan Slip',
      'PPh 23 Persen',
      'Catatan Potongan',
    ],
    exampleRow: [
      '2026-12-10',
      'BBNM',
      'Pelang',
      'KB 8563 GF',
      330,
      10,
      4,
      300,
      2000,
      2,
      '',
    ],
    colWidths: [14, 18, 14, 14, 12, 16, 10, 12, 14, 14, 24],
  },
  bbm: {
    filename: 'template-laporan-bbm.xlsx',
    sheetName: 'Laporan BBM',
    headers: [
      'Tanggal',
      'No Polisi',
      'Driver',
      'Tujuan',
      'Retase',
      'Jenis BBM',
      'Liter',
      'Harga Per Liter',
      'No Nota',
      'Keterangan',
    ],
    exampleRow: [
      '2026-12-10',
      'KB 8563 GF',
      'Driver 1',
      'BBNM',
      2,
      'Solar Subsidi',
      160,
      6800,
      'SPBU-001',
      'Pengisian penuh',
    ],
    colWidths: [14, 14, 18, 16, 10, 16, 10, 16, 16, 24],
  },
  workshop: {
    filename: 'template-laporan-perbengkelan.xlsx',
    sheetName: 'Perbengkelan',
    headers: [
      'Tanggal Masuk',
      'Tanggal Selesai',
      'No Polisi',
      'Driver',
      'Mekanik',
      'Perbaikan',
      'Status',
      'Sparepart',
      'Qty',
      'Harga Satuan',
    ],
    exampleRow: [
      '2026-12-10',
      '2026-12-11',
      'KB 8563 GF',
      'Driver 1',
      'Mekanik 1',
      'Ganti oli mesin dan filter solar',
      'Selesai',
      'Filter Solar',
      2,
      185000,
    ],
    colWidths: [15, 15, 14, 16, 16, 30, 12, 22, 8, 14],
  },
  units: {
    filename: 'template-master-armada.xlsx',
    sheetName: 'Master Armada',
    headers: ['No Polisi', 'Jenis Tangki', 'Kapasitas Kg', 'Status'],
    exampleRow: ['KB 8563 GF', 'Tangki CPO', 20000, 'Aktif'],
    colWidths: [16, 24, 14, 12],
  },
  personnel: {
    filename: 'template-master-personel.xlsx',
    sheetName: 'Driver dan Mekanik',
    headers: ['Nama', 'Peran', 'Kontak', 'Status'],
    exampleRow: ['Nama Driver', 'Driver', '081200000000', 'Aktif'],
    colWidths: [24, 12, 18, 12],
  },
  routes: {
    filename: 'template-master-tujuan.xlsx',
    sheetName: 'Tujuan dan Tarif',
    headers: ['Nama Tujuan', 'Lokasi', 'Tarif Per Kg'],
    exampleRow: ['BBNM', 'Pelang', 330],
    colWidths: [22, 18, 14],
  },
  spareparts: {
    filename: 'template-master-sparepart.xlsx',
    sheetName: 'Master Sparepart',
    headers: ['Nama Barang', 'Satuan', 'Harga Standar', 'Stok'],
    exampleRow: ['Filter Solar', 'Pcs', 185000, 10],
    colWidths: [26, 12, 16, 10],
  },
};

export function downloadExcelTemplate(entity: ImportEntity): void {
  const cfg = TEMPLATE_CONFIGS[entity];
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([cfg.headers, cfg.exampleRow]);
  ws['!cols'] = cfg.colWidths.map((wch) => ({ wch }));
  XLSX.utils.book_append_sheet(wb, ws, cfg.sheetName);
  XLSX.writeFile(wb, cfg.filename);
}

export function normalizeDateValue(raw: unknown): string {
  if (raw === null || raw === undefined || raw === '') return '';
  if (typeof raw === 'number' && raw > 20000 && raw < 80000) {
    // Excel serial date
    const parsed = XLSX.SSF.parse_date_code(raw);
    if (parsed && parsed.y && parsed.m && parsed.d) {
      return `${parsed.y}-${String(parsed.m).padStart(2, '0')}-${String(parsed.d).padStart(2, '0')}`;
    }
  }
  const str = String(raw).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  // DD/MM/YYYY or DD/MM/YY or DD-MM-YYYY
  const m = str.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
  if (m) {
    const d = m[1].padStart(2, '0');
    const mo = m[2].padStart(2, '0');
    const y = m[3].length === 2 ? `20${m[3]}` : m[3];
    return `${y}-${mo}-${d}`;
  }
  return str;
}

export async function parseSpreadsheetFile(
  file: File
): Promise<Array<Record<string, string>>> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array', raw: true });
  const firstSheet = wb.SheetNames[0];
  if (!firstSheet) return [];
  const ws = wb.Sheets[firstSheet];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, {
    defval: '',
  });

  return rawRows
    .map((row) => {
      const normalized: Record<string, string> = {};
      for (const [k, v] of Object.entries(row)) {
        const cleanKey = k.trim();
        if (!cleanKey) continue;
        if (cleanKey.toLowerCase().includes('tanggal') || cleanKey.toLowerCase().includes('tgl')) {
          normalized[cleanKey] = normalizeDateValue(v);
        } else {
          normalized[cleanKey] = v === null || v === undefined ? '' : String(v).trim();
        }
      }
      return normalized;
    })
    .filter((r) => Object.values(r).some((val) => val !== ''));
}
