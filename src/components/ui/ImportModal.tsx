import React, { useState } from 'react';
import { Upload, Download, FileSpreadsheet } from 'lucide-react';
import {
  downloadExcelTemplate,
  ImportEntity,
  parseSpreadsheetFile,
  TEMPLATE_CONFIGS,
} from '../../utils/excel';
import { Modal } from './Modal';
import { Button } from './Button';

interface ImportModalProps {
  open: boolean;
  onClose: () => void;
  entity: ImportEntity;
  title: string;
  onImport: (rows: Array<Record<string, string>>) => Promise<{ ok: boolean; error?: string }>;
}

export const ImportModal: React.FC<ImportModalProps> = ({
  open,
  onClose,
  entity,
  title,
  onImport,
}) => {
  const [rows, setRows] = useState<Array<Record<string, string>>>([]);
  const [fileName, setFileName] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const cfg = TEMPLATE_CONFIGS[entity];

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setFileName(file.name);
    try {
      const parsed = await parseSpreadsheetFile(file);
      if (parsed.length === 0) {
        setError('File kosong atau tidak memiliki baris data yang valid.');
        setRows([]);
        return;
      }
      setRows(parsed);
    } catch {
      setError('File tidak dapat dibaca. Pastikan formatnya .xlsx, .xls, atau .csv.');
      setRows([]);
    }
    e.target.value = '';
  };

  const handleConfirm = async () => {
    if (rows.length === 0) return;
    setSubmitting(true);
    setError('');
    const res = await onImport(rows);
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error || 'Gagal mengimpor data.');
      return;
    }
    setRows([]);
    setFileName('');
    onClose();
  };

  const handleClose = () => {
    setRows([]);
    setFileName('');
    setError('');
    onClose();
  };

  const previewCols = rows.length > 0 ? Object.keys(rows[0]).slice(0, 8) : cfg.headers.slice(0, 8);

  return (
    <Modal open={open} onClose={handleClose} title={title} maxWidth="xl">
      <div className="space-y-4">
        {/* Template Download Bar */}
        <div className="p-4 bg-[var(--bg-canvas)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs">
            <div className="font-semibold text-[var(--text-primary)]">
              Gunakan Template Excel Resmi
            </div>
            <div className="text-[var(--text-muted)] mt-0.5">
              Unduh file .xlsx, isi data sesuai kolom, lalu unggah kembali di bawah ini.
            </div>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => downloadExcelTemplate(entity)}
          >
            <Download className="w-3.5 h-3.5" />
            Unduh Template (.xlsx)
          </Button>
        </div>

        {/* File Picker */}
        <label className="flex flex-col items-center justify-center gap-2 p-6 bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] transition-colors cursor-pointer text-center">
          <FileSpreadsheet className="w-6 h-6 text-[var(--accent)]" />
          <div className="text-xs font-semibold text-[var(--text-primary)]">
            {fileName ? `File dipilih: ${fileName}` : 'Pilih file Excel (.xlsx, .xls) atau CSV (.csv)'}
          </div>
          <div className="text-[11px] text-[var(--text-muted)]">
            Klik di sini untuk memilih file dari komputer Anda
          </div>
          <input
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleFile}
            className="hidden"
          />
        </label>

        {error && (
          <div className="p-3 bg-[var(--danger-soft)] text-xs font-medium text-[var(--danger)]">
            {error}
          </div>
        )}

        {/* Preview Table */}
        {rows.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[var(--text-primary)]">
                Pratinjau Data ({rows.length} baris siap diimpor)
              </span>
              {rows.length > 8 && (
                <span className="text-[var(--text-muted)]">
                  Menampilkan 8 baris pertama
                </span>
              )}
            </div>
            <div className="overflow-x-auto bg-[var(--bg-canvas)]">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                    {previewCols.map((col) => (
                      <th key={col} className="py-2.5 px-3 font-semibold whitespace-nowrap">
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(0, 8).map((r, idx) => (
                    <tr key={idx} className="even:bg-[var(--bg-surface)]">
                      {previewCols.map((col) => (
                        <td key={col} className="py-2 px-3 whitespace-nowrap font-mono-num">
                          {r[col] || '-'}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={handleClose}>
            Batal
          </Button>
          <Button
            type="button"
            disabled={rows.length === 0 || submitting}
            onClick={handleConfirm}
          >
            <Upload className="w-3.5 h-3.5" />
            {submitting ? 'Mengimpor...' : `Impor ${rows.length} Baris`}
          </Button>
        </div>
      </div>
    </Modal>
  );
};
