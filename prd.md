# Product Requirements Document (PRD): Sistem Informasi Operasional Angkutan CPO

**Versi:** 1.0

**Target Platform:** Aplikasi Web (Responsif Desktop & Mobile)

**Domain:** Manajemen Armada & Logistik Angkutan CPO (*Crude Palm Oil*)

---

## 1. Ringkasan Eksekutif & Tujuan Produk

Aplikasi web ini dirancang untuk mendigitalisasi dan mengintegrasikan pencatatan operasional armada angkutan CPO yang sebelumnya dilakukan secara manual. Sistem berfokus pada tiga pilar utama operasional: pencatatan **Pencairan Slip Angkutan**, **Sistem Minyak / Laporan BBM**, dan **Laporan Perbengkelan** per unit kendaraan.

**Tujuan Utama:**

* Mengurangi kesalahan hitung manual pada total pencairan, potongan slip, dan perhitungan pajak **PPh Pasal 23**.
* Memberikan visibilitas *real-time* terhadap alur operasional mulai dari unit berangkat (*unit naik*), pencairan slip, hingga riwayat servis armada.
* Memudahkan pelacakan biaya operasional per unit (BBM dan sparepart) agar manajemen dapat memantau profitabilitas setiap truk.

---

## 2. Peran Pengguna & Hak Akses (RBAC)

| Peran (Role) | Tanggung Jawab Utama | Hak Akses Modul |
| --- | --- | --- |
| **Owner / Manajemen** | Memantau arus kas, pajak, dan kesehatan armada | *Read-only* semua modul, Dashboard Analitik, Approval Pencairan, Ekspor Laporan |
| **Admin Operasional / Keuangan** | Mengelola transaksi pencairan slip dan laporan BBM | CRUD Master Data, CRUD Pencairan Slip, CRUD Laporan BBM, Cetak/Ekspor |
| **Admin Bengkel / Mekanik** | Mencatat riwayat perbaikan dan penggantian sparepart | CRUD Laporan Perbengkelan, *Read* Master Unit & Driver |

---

## 3. Kebutuhan Fungsional (Functional Requirements)

### 3.1. Modul Master Data

Menyediakan data referensi agar input transaksi konsisten dan cepat:

* **Data Armada (Unit):** Nomor Polisi (contoh: `KB 8563 GF`), jenis/kapasitas tangki, status aktif/servis.


* **Data Driver & Mekanik:** Nama lengkap, kontak, status aktif.
* **Data Tujuan & Tarif (Upah/OT):** Nama PKS/Tujuan (contoh: `BBNM`), wilayah/rute (contoh: `Pelang`), dan tarif dasar per kg (contoh: `Rp330/kg`).


* **Data Sparepart:** Nama barang, satuan, harga standar (opsional untuk estimasi biaya bengkel).

### 3.2. Modul Sistem Pencairan Slip

Mengikuti alur operasional: **Unit Naik $\rightarrow$ Tanggal Pencairan Slip $\rightarrow$ Tujuan**.

* **Input Transaksi:**
* Nomor Urut / Kode Transaksi (otomatis).
* Tanggal Cair (contoh: `10/12/26`).
* Tujuan (memilih dari Master Tujuan, otomatis memunculkan tarif/upah).
* Upah / OT (*Ongkos Transport*, dapat disesuaikan jika ada perubahan tarif insidental).
* Total Unit Naik (jumlah armada yang beroperasi).
* Retase (jumlah perjalanan/rit, contoh: `4 Ret`).
* Volume Angkut (dalam satuan `kg`).
* Potongan Slip (nominal potongan jika ada susut/denda/biaya lain).




* **Kalkulasi Otomatis:**
* `Total Pencairan` = $\text{Volume Angkut (kg)} \times \text{Upah/OT}$
* `PPh 23` = $\text{Tarif PPh 23 (default 2\%)} \times \text{Total Pencairan}$ (persentase dapat dikonfigurasi)
* `Total Pembayaran Bersih` = $\text{Total Pencairan} - \text{Potongan Slip} - \text{PPh 23}$


* **Fitur Pendukung:** Filter berdasarkan rentang tanggal dan tujuan, unggah foto bukti slip fisik, serta ekspor rekap ke Excel/PDF.

### 3.3. Modul Sistem Minyak / Laporan BBM

Mengontrol pengeluaran bahan bakar armada yang terhubung dengan aktivitas pengiriman:

* **Input Transaksi BBM:** Tanggal, Nomor Polisi/Unit, Driver, Tujuan/Rute, Jenis BBM, Jumlah Liter, Harga per Liter, Total Biaya BBM, dan Nomor Nota/SPBU.
* **Kontrol & Pelacakan:**
* Tautkan pengeluaran BBM dengan data retase/tujuan untuk mendeteksi pemborosan.
* Rekap total konsumsi dan biaya BBM harian, mingguan, dan bulanan per unit.



### 3.4. Modul Laporan Perbengkelan

Mencatat riwayat perawatan dan perbaikan yang dikelompokkan berdasarkan Nomor Polisi unit (contoh: `KB 8563 GF`).

* **Input Log Perbaikan:**
* Nomor Polisi / Unit (sebagai acuan riwayat servis).
* Tanggal Masuk & Tanggal Selesai *(tambahan untuk pelacakan downtime)*.
* Driver yang melaporkan/membawa unit.
* Deskripsi Perbaikan (daftar pekerjaan yang dilakukan).
* Barang yang Diganti / Sparepart (bisa memilih lebih dari satu item beserta jumlah dan estimasi biaya).
* Mekanik yang menangani.




* **Fitur Pendukung:**
* Tampilan *timeline* riwayat perbaikan per nomor polisi untuk memantau komponen yang sering rusak.
* Status perbaikan (`Antre`, `Proses`, `Selesai`).



### 3.5. Modul Dashboard & Pelaporan

* **Ringkasan KPI (Bulan Berjalan):** Total Volume Angkut (kg/ton), Total Pencairan Bruto, Total PPh 23, Total Biaya BBM, Total Biaya Bengkel, dan Estimasi Pendapatan Bersih.
* **Laporan Siap Cetak:** Laporan Rekap Pencairan Slip (beserta rincian PPh 23), Laporan Biaya BBM per Unit, dan Kartu Riwayat Servis per Unit.

---

## 4. Struktur Entitas Data Utama

| Nama Tabel | Atribut Kunci | Relasi |
| --- | --- | --- |
| `units` | `id`, `nopol` (unique), `kapasitas_kg`, `status` | 1-to-Many ke `bbm_logs`, `workshop_logs` |
| `routes` | `id`, `nama_tujuan`, `lokasi`, `tarif_per_kg` | 1-to-Many ke `slip_disbursements` |
| `slip_disbursements` | `id`, `tgl_cair`, `route_id`, `upah_ot`, `total_unit_naik`, `retase`, `volume_kg`, `total_pencairan`, `potongan_slip`, `pph_23`, `total_pembayaran` | Many-to-1 ke `routes` |
| `bbm_logs` | `id`, `tanggal`, `unit_id`, `driver_id`, `liter`, `total_biaya`, `keterangan` | Many-to-1 ke `units`, `drivers` |
| `workshop_logs` | `id`, `tanggal`, `unit_id`, `driver_id`, `mechanic_id`, `perbaikan`, `status` | Many-to-1 ke `units`, 1-to-Many ke `workshop_parts` |
| `workshop_parts` | `id`, `workshop_log_id`, `nama_sparepart`, `qty`, `harga_satuan` | Many-to-1 ke `workshop_logs` |

---

## 5. Kebutuhan Non-Fungsional

* **Antarmuka Responsif:** Tampilan tabel dan form harus nyaman diakses melalui *desktop* (untuk admin kantor) maupun *smartphone* (untuk mekanik bengkel atau pengecekan owner di lapangan).
* **Keamanan & Audit:** Autentikasi berbasis *email/password*, pembatasan akses sesuai peran (RBAC), dan pencatatan *audit log* (siapa yang membuat/mengubah data pencairan slip dan kapan).
* **Integritas Data:** Validasi input angka (tidak boleh negatif pada volume/tarif), pencegahan duplikasi nomor polisi, serta *backup* database otomatis harian.
* **Performa:** Waktu muat halaman dan pencarian tabel di bawah 2 detik untuk dataset hingga puluhan ribu transaksi.

---

## 6. Rencana Tahapan Pengembangan (Roadmap)

1. **Fase 1 (MVP — Fokus Pencatatan Inti):** Autentikasi & RBAC, Master Data, Modul Pencairan Slip (dengan kalkulasi PPh 23 otomatis), dan Modul Laporan Perbengkelan.
2. **Fase 2 (Kontrol Biaya & Analitik):** Modul Sistem Minyak / Laporan BBM, Dashboard Ringkasan Keuangan, dan fitur Ekspor Excel/PDF.
3. **Fase 3 (Optimasi):** Manajemen Stok Gudang Sparepart (pengurangan stok otomatis saat dipakai di bengkel), unggah foto bukti nota/slip, dan pengingat servis berkala berdasarkan kilometer/tanggal.

---
