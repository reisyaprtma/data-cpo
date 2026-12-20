# Panduan Penggunaan Aplikasi DATA CPO

Aplikasi **DATA CPO** digunakan untuk mencatat operasional harian angkutan CPO, meliputi pencairan slip, laporan BBM, dan laporan perbengkelan per unit kendaraan.

- **Alamat Aplikasi:** https://data-cpo.vercel.app
- **Perangkat:** Dapat dibuka melalui komputer (desktop) maupun ponsel (mobile).

---

## 1. Akun Awal & Pembagian Peran

Saat pertama kali digunakan, tersedia tiga akun awal sesuai peran masing-masing:

| Peran | Email | Kata Sandi | Tugas Utama |
| --- | --- | --- | --- |
| **Master Admin** | `master@data-cpo.id` | `master123` | Membuat, mengubah, menonaktifkan, atau menghapus akun pengguna (Admin dan Supervisor). |
| **Admin** | `admin@data-cpo.id` | `admin123` | Mengisi dan mengubah seluruh data master, pencairan slip, laporan BBM, dan perbengkelan. |
| **Supervisor** | `supervisor@data-cpo.id` | `supervisor123` | Memantau dashboard, menyetujui atau menolak pencairan slip, serta mencetak atau mengunduh laporan. |

> **Catatan keamanan:** Setelah masuk pertama kali, Master Admin disarankan mengubah kata sandi akun awal melalui menu **Manajemen Akun**.

---

## 2. Panduan untuk Master Admin

1. Masuk menggunakan akun `master@data-cpo.id`.
2. Buka menu **Manajemen Akun** di sidebar sebelah kiri.
3. Klik tombol **Buat Akun Baru** untuk menambahkan akun staf (pilih peran **Admin** atau **Supervisor**).
4. Isi Nama Akun, Email Login, Peran, Status (`Aktif` / `Nonaktif`), dan Kata Sandi (minimal 6 karakter), lalu klik **Simpan Akun**.
5. Untuk mengubah peran, menonaktifkan akun, atau mereset kata sandi, klik ikon pensil pada baris akun yang diinginkan.

---

## 3. Panduan untuk Admin (Input Data)

### A. Mengisi Master Data
Sebelum mencatat transaksi harian, lengkapi data referensi di menu **Master Data**:
- **Armada:** Masukkan Nomor Polisi (contoh: `KB 8563 GF`), jenis tangki, kapasitas (kg), dan status (`Aktif`, `Servis`, atau `Nonaktif`). Nomor polisi yang sama tidak dapat didaftarkan dua kali.
- **Driver & Mekanik:** Daftarkan nama lengkap, peran (`Driver` atau `Mekanik`), nomor kontak, dan status aktif.
- **Tujuan & Tarif:** Daftarkan nama PKS/tujuan (contoh: `BBNM`), lokasi/rute (contoh: `Pelang`), dan tarif dasar per kg (contoh: `330`).
- **Sparepart:** Daftarkan nama barang, satuan, harga standar, dan stok.

### B. Mencatat Pencairan Slip
1. Buka menu **Pencairan Slip** lalu klik **Input Slip Baru**.
2. Pilih **Tanggal Cair** dan **Tujuan (PKS)**. Kolom **Upah / OT** otomatis terisi sesuai tarif di Master Tujuan, tetapi tetap dapat diubah jika ada penyesuaian.
3. Isi **Total Unit Naik**, **Retase**, **Volume Angkut (kg)**, dan **Potongan Slip** (jika ada susut atau biaya lain).
4. Sistem menghitung otomatis:
   - `Total Pencairan` = Volume Angkut (kg) x Upah/OT
   - `PPh Pasal 23` = 2% x Total Pencairan (persentase dapat disesuaikan)
   - `Total Pembayaran Bersih` = Total Pencairan - Potongan Slip - PPh 23
5. Jika ada bukti fisik, klik **Unggah Foto Slip** untuk melampirkan foto.
6. Klik **Simpan Transaksi Slip**. Status awal transaksi adalah **Menunggu** sampai diperiksa Supervisor.

### C. Mencatat Sistem Minyak / Laporan BBM
1. Buka menu **Sistem Minyak / BBM** lalu klik **Catat BBM**.
2. Pilih tanggal, unit (No. Polisi), driver, tujuan/rute, jumlah retase, jenis BBM, jumlah liter, harga per liter, dan nomor nota SPBU. Total biaya BBM dihitung otomatis.
3. Gunakan tab **Rekap per Unit** untuk melihat total liter, total biaya, dan rata-rata liter per retase per truk. Jika konsumsi jauh di atas rata-rata armada, sistem menandainya dengan label **Indikasi Boros**.

### D. Mencatat Laporan Perbengkelan
1. Buka menu **Perbengkelan** lalu klik **Catat Perbaikan**.
2. Pilih unit (No. Polisi), tanggal masuk, driver pelapor, mekanik, deskripsi perbaikan, dan status (`Antre`, `Proses`, atau `Selesai`).
3. Pada bagian **Barang / Sparepart yang Diganti**, klik **Tambah Item** untuk memilih sparepart dari Master Data (harga otomatis terisi) atau mengetik secara manual.
4. Pada tabel daftar perbaikan, gunakan tombol aksi cepat untuk mengubah status dari `Antre` ke `Proses` lalu `Selesai`. Status unit di Master Armada ikut diperbarui otomatis.
5. Buka tab **Timeline Riwayat per Unit** dan pilih Nomor Polisi (contoh: `KB 8563 GF`) untuk melihat seluruh riwayat servis, total downtime (hari), total biaya sparepart, dan komponen yang paling sering diganti.

---

## 4. Panduan untuk Supervisor (Laporan & Approval)

1. **Dashboard:** Pantau Estimasi Pendapatan Bersih, Pencairan Bruto, PPh 23, Biaya BBM, Biaya Bengkel, Total Volume Angkut, serta daftar slip yang menunggu persetujuan. Gunakan filter **Periode** di kanan atas untuk memilih bulan tertentu atau semua periode.
2. **Approval Pencairan Slip:** Buka menu **Pencairan Slip**. Pada baris berstatus **Menunggu**, klik ikon centang untuk menyetujui (**Disetujui**) atau ikon silang untuk menolak (**Ditolak**).
3. **Laporan & Cetak:** Buka menu **Laporan & Cetak**, lalu pilih jenis laporan:
   - **Rekap Pencairan & PPh 23**
   - **Biaya BBM per Unit**
   - **Kartu Riwayat Servis** (pilih Nomor Polisi unit)
   Klik **Ekspor CSV (Excel)** untuk mengunduh file tabel, atau **Cetak / Simpan PDF** untuk mencetak langsung dari browser.
4. **Audit & Backup:** Buka menu **Audit & Backup** untuk melihat riwayat siapa yang menambah, mengubah, menghapus, atau menyetujui data, serta mengunduh salinan cadangan data.

---

## 5. Input Cepat Desktop & Impor Excel / CSV

Untuk mempercepat pencatatan harian di komputer (desktop):
- **Input Cepat Baris:** Pada halaman **Pencairan Slip**, **Sistem Minyak / BBM**, dan **Perbengkelan**, tersedia baris input cepat langsung di atas tabel. Admin cukup berpindah kolom menggunakan tombol `Tab` lalu menekan `Enter` untuk menyimpan dan langsung mengisi baris berikutnya.
- **Impor Excel / CSV & Template Resmi:** Pada halaman **Pencairan Slip**, **Sistem Minyak / BBM**, **Perbengkelan**, dan **Master Data**, klik **Template Excel** untuk mengunduh file `.xlsx` siap pakai, isi datanya di Excel, lalu klik **Impor Excel / CSV** untuk mengunggah dan mempratinjau data sebelum disimpan sekaligus.
- **Laporan Terpadu:** Di menu **Laporan & Cetak**, tab **Laporan Terpadu (Slip + Bengkel)** menampilkan tabel Pencairan Slip (beserta PPh 23) dan Laporan Perbengkelan per Nomor Polisi dalam satu lembar cetak.

---

## 6. Data Awal yang Tersedia

Sesuai catatan awal operasional, database telah diisi dengan data awal berikut:
- **Tujuan & Tarif:** `BBNM` (Pelang), tarif `Rp330/kg`.
- **Armada:** `KB 8563 GF` (Tangki CPO, kapasitas `20.000 kg`, status `Aktif`).
- **Pencairan Slip:** `SLP-202612-001`, tanggal cair `10/12/26`, tujuan `BBNM (Pelang)`, `10` unit naik, `4 Ret`, volume `300 kg`, total pencairan `Rp99.000`, potongan slip `Rp2.000`, PPh 23 (2%) `Rp1.980`, pembayaran bersih `Rp95.020` (status `Menunggu`).
