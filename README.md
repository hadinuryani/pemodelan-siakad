# SIAKAD KRS & KPRS UTM — Panduan & Skenario Demonstrasi (Model BPMN To-Be)

Aplikasi prototipe *full-stack* Sistem Informasi Akademik (**SIAKAD**) Universitas Trunojoyo Madura untuk proses bisnis **Kartu Rencana Studi (KRS)** dan **Kartu Perubahan Rencana Studi (KPRS)** berbasis hasil redesain **BPMN 2.0 To-Be** dan kerangka **BPI (ESIA + Parallelize, Standardize, Control)**.

- **Frontend:** React + Vite + Tailwind CSS (`http://localhost:5173`)
- **Backend:** Go (`net/http`) REST API + JWT & RBAC (`http://localhost:8080`)
- **Database:** MySQL (`siakad_db`)

---

## 1. Persiapan Wajib Sebelum Presentasi (H-10 Menit)

### A. Reset Database ke Kondisi Awal (`Pra-KRS`)
Jalankan perintah ini di terminal `backend` agar sisa latihan terhapus bersih dan kembali ke titik *Start Event* BPMN (`BELUM_DIBUKA / PRA_KRS`, seluruh mahasiswa `DRAFT`, kuota utuh, dan 2.829 riwayat nilai siap):

```powershell
cd d:\coding\project\siakad\backend
go run ./cmd/seed -reset
```

### B. Siapkan Pemicu Cepat untuk Demo Fase 3 (Kelas Penuh & Kelas Baru FIFO)
Secara standar setiap kelas berkuota `40` kursi dan ambang rekomendasi kelas baru `20` antrean. Agar saat presentasi cukup **1 mahasiswa mengisi kelas** dan **1 mahasiswa berikutnya langsung memicu Waiting List FIFO + Rekomendasi Kelas Baru Kaprodi**, jalankan 1 baris perintah ini setelah `-reset`:

```powershell
mysql -u root siakad_db -e "UPDATE courses SET min_antrean_baru = 1 WHERE kode = 'IF2221'; UPDATE classes cl JOIN courses c ON cl.course_id = c.id SET cl.kuota = 1 WHERE c.kode = 'IF2221' AND cl.nama_kelas = 'A';"
```
*(Catatan: sesuaikan `-u root -p` bila MySQL Anda memakai password. Dengan setelan ini, `IF2221 - Basis Data I` Kelas `A` berkapasitas `1` kursi dan langsung merekomendasikan pembukaan kelas baru begitu ada `1` pengantre).*

### C. Jalankan Server Backend & Frontend
Buka 2 terminal terpisah:

```powershell
# Terminal 1 — Backend Go API (Port 8080)
cd d:\coding\project\siakad\backend
go run ./cmd/api
```

```powershell
# Terminal 2 — Frontend React Vite (Port 5173)
cd d:\coding\project\siakad\frontend
npm run dev
```

### D. Buka 3 Jendela Browser Terpisah (Mewakili Swimlane BPMN)
Agar tidak bolak-balik *logout/login* di tengah presentasi, siapkan **3 profil/jendela browser** ke `http://localhost:5173/login`:
1. **Jendela 1 (Chrome Utama):** untuk **Kaprodi**
2. **Jendela 2 (Chrome Incognito):** untuk **Dosen Pembimbing Akademik (DPA)**
3. **Jendela 3 (Chrome Profil Tamu / Edge):** untuk **Mahasiswa**

---

## 2. Daftar Akun Demonstrasi (Password Semua Akun: `password123`)

Seluruh data mahasiswa telah menggunakan **nama acak sintetis** lintas 3 angkatan untuk mendemokan aturan prasyarat semester, prasyarat jumlah SKS, dan batas SKS berdasarkan IPS semester lalu. Keenam akun mahasiswa utama di bawah sudah terhubung ke **1 akun DPA yang sama (`Dr. Rika Yunitarini, S.T., MT`)**.

### Akun Struktural & Dosen
| Peran Swimlane | Username (NIP) | Nama | Kegunaan saat Demo |
|---|---|---|---|
| **Kaprodi** | `198303052006042002` | Dr. Fika Hastarita Rachman, S.T., M.Eng. | Kelola periode, MK/kuota, Auto-Plot, otorisasi kelas baru, pengesahan susulan & audit log *(juga mewarisi hak akses DPA)* |
| **Dosen DPA** | `197807252005012001` | Dr. Rika Yunitarini, S.T., MT | Buka slot bimbingan PA, pantau anak wali, evaluasi riwayat IPS, revisi/sahkan KRS |

### Akun Mahasiswa Lintas Angkatan (Diurutkan Berdasarkan Skenario Uji)
| NIM | Nama Sintetis | Angkatan / Sem | IPK / IPS Lalu | Maks SKS | Skenario Validasi yang Didemokan |
|---|---|---|---|---|---|
| `250411100001` | **Dimas Arya Nugroho** | 2025 / **Sem 3** | `3.83` / `3.85` | **`24 SKS`** | **Akun Utama Demo:** Lulus semua 14 MK Sem 1–2 (`39 SKS`). Bebas ambil MK Sem 3, tetapi **terblokir** jika mencoba ambil MK Sem 5 (`IF2232` butuh `70 SKS` / prasyarat Sem 4). |
| `250411100002` | **Sinta Dewi Lestari** | 2025 / **Sem 3** | `2.10` / `1.80` | **`15 SKS`** | **Uji Gagal Prasyarat Nilai `D` & IPS Rendah:** Nilai **`D` pada `IF2214` & `IF2218`**. Otomatis **terkunci** saat memilih `IF2221 Basis Data I` atau `IF2222 Jarkom I`, serta batas maksimal terkunci di **`15 SKS`**. |
| `250411100003` | **Salsa Yuda Pangestu** | 2025 / **Sem 3** | `2.90` / `2.96` | **`21 SKS`** | **Uji Antrean FIFO & Tier `21 SKS`:** Lulus `IF2214` (`B`), dipakai mendaftar **Waiting List FIFO** pada `IF2221` Kelas A yang penuh. |
| `240411100001` | **Raka Pratama Wijaya** | 2024 / **Sem 5** | `3.80` / `3.83` | **`24 SKS`** | **Uji Prasyarat Tingkat Atas (`50/70 SKS`):** Lulus 27 MK Sem 1–4 (`78 SKS`). Lolos mengambil MK Sem 5 termasuk `IF2232 Metodologi Penelitian (70 SKS)` & `IF2260 Pemodelan Proses Bisnis`. |
| `240411100002` | **Nabila Putri Kusuma** | 2024 / **Sem 5** | `2.24` / `1.94` | **`15 SKS`** | **Uji Gagal Prasyarat Sem 5 & Eskalasi:** Nilai **`D` pada `IF2225` & `IF2226`** — terblokir di `IF2229 Proyek PL` & `IF2260`, serta dipakai sebagai contoh berkas tertinggal untuk eskalasi Kaprodi. |
| `260411100001` | **Bima Sakti Ramadhan** | 2026 / **Sem 1** | `0.00` / `0.00` | **`20 SKS`** | **Uji Mahasiswa Baru (MABA):** Tanpa riwayat IPS, jatah paket **`20 SKS`**, hanya bisa mengambil MK Sem 1 tanpa prasyarat. |
| `260411100002` | **Citra Ayu Permatasari** | 2026 / **Sem 1** | `0.00` / `0.00` | **`20 SKS`** | Cadangan uji kuota / permohonan validasi susulan pasca-KPRS. |

---

## 3. Urutan Skenario Demonstrasi Tahap demi Tahap (Sesuai BPMN To-Be)

Durasi ideal: **10–15 menit**, mengalir lurus dari **Fase 1 hingga Fase 4**.

---

### FASE 1 — Pra-KRS, Auto-Plotting Kaprodi & Persiapan Bimbingan Paralel
> **Masalah As-Is yang Diselesaikan:** Plotting jadwal dosen-ruang manual yang rawan bentrok (`PP-08`), jadwal perwalian terpisah di Google Sheets (`PP-04`), dan ketiadaan visibilitas katalog awal (`PP-01`).
> **Alur `.bpm`:** *Start Event* `Periode Akademik & Pra-KRS Dibuka` → *Parallel Gateway* `Persiapan Paralel` → `Kesiapan Pra-KRS Lengkap` → `Masuk ke Portal SIAKAD` → `Peninjauan Pra-KRS Selesai`.

1. **[Jendela Kaprodi] Login `198303052006042002` → Buka `Penetapan MK & Jadwal` (`/kaprodi/penetapan-matakuliah`)**
   - Tunjukkan status periode masih **`Pra-KRS` (`BELUM_DIBUKA`)** (*task* `Menetapkan Jadwal Periode, Penawaran MK & Kuota`).
   - Klik tab **`Dosen Pengampu & Ruang`** (`109 Rombel`).
   - Klik tombol **`Auto-Plot Atasi Bentrok`** lalu **`Seimbangkan Semua`** (*task* `Mengelola Rombel, Realokasi & Plotting Dosen-Ruang` → `Memeriksa Bentrok Ruang, Dosen & Meratakan SKS` → *gateway* **`Jadwal Bebas Bentrok?` `[Bebas Bentrok]`** → `Memublikasikan Katalog & Lonceng Pengingat Pra-KRS`).
   - **Poin bicara:** *"Di kondisi As-Is Kaprodi mengecek jadwal ruang dan dosen satu per satu secara manual. Di model To-Be, algoritma Auto-Plot memastikan 0 bentrok ruang/dosen sekaligus meratakan beban mengajar dosen."*
2. **[Jendela DPA] Login `197807252005012001` → Buka `Jadwal Bimbingan PA` (`/dosen/jadwal-bimbingan`)**
   - Sesuai *Parallel Gateway* `Persiapan Paralel` & *Inclusive Gateway* **`Metode Bimbingan yang Dibuka?`**, buat 2 sesi bimbingan (`[Tatap Muka]` dan `[Daring / Online]`):
     - **Sesi 1 (Tatap Muka):** Tanggal minggu ini, `09:00 - 11:00`, lokasi `Ruang Dosen TI Lt. 2`, kuota `10`.
     - **Sesi 2 (Online):** Tanggal besoknya, `13:00 - 15:00`, link `https://meet.google.com/utm-perwalian`, kuota `15`.
   - **Poin bicara:** *"Setelah kedua slot dibuat, sistem langsung `Menyinkronkan Jadwal Bimbingan ke Portal` menggantikan Google Sheets dan pengumuman WA dari HIMATIF (`Eliminate` & `Integrate`)."*
3. **[Jendela Mahasiswa] Uji `Akun Valid?` & `Tahap Periode & Status KRS?` (`/login` → `/mahasiswa/krs`)**
   - *(Opsional cepat)* Coba masukkan password salah sekali untuk menunjukkan *gateway* **`Akun Valid?` `[Tidak Valid]`** (`Menampilkan Pesan Kesalahan Masuk` → `[Coba Lagi]`).
   - Login valid sebagai **`250411100001`** (Dimas — Sem 3) → masuk *gateway* **`Tahap Periode & Status KRS?` `[Pra-KRS]`**.
   - Tunjukkan mahasiswa sudah bisa **`Meninjau Katalog Jadwal & Prasyarat Pra-KRS`**, namun kotak centang pengambilan MK masih terkunci (*End Event* **`Peninjauan Pra-KRS Selesai`**).

---

### FASE 2 — Pembukaan KRS, Booking Bimbingan & Validasi Akademik Real-Time
> **Masalah As-Is yang Diselesaikan:** Jadwal akses semrawut (`PP-01`), bimbingan tanpa rekam jejak (`PP-04`), dan *rework* tinggi karena salah pilih MK/prasyarat/bentrok (`PP-07`).
> **Alur `.bpm`:** `Tahap Periode & Status KRS?` `[Aktif (Belum Sah / Masa KPRS)]` → `Pilih Aksi Penyusunan Studi?` (`[Bimbingan DPA]`, `[Batal / Drop MK]`, `[Tambah / Tukar MK]`) → `Lolos Validasi Akademik?` → `Kuota Tersedia?`.

1. **[Jendela Kaprodi] Buka Periode KRS Serentak Prodi**
   - Pada `/kaprodi/penetapan-matakuliah`, klik **`Atur Jadwal KRS & KPRS`**.
   - Pilih **`Periode Buka (Aktif)`** → pastikan di **`Tahap 1: Pengisian KRS Awal`** → klik **`Simpan Pengaturan Masa KRS`**.
2. **[Jendela Mahasiswa — Dimas `250411100001`] Cabang `[Bimbingan DPA (Belum Sah)]`**
   - Buka menu **`Jadwal Bimbingan DPA`** (`/mahasiswa/bimbingan`) → *gateway* **`Aksi Bimbingan DPA?` `[Pesan Slot]`**.
   - Pilih slot **Tatap Muka**, isi topik *"Konsultasi Rencana Studi Semester 3"*, lalu simpan. Sistem mengecek *gateway* **`Slot Tersedia?` `[Tersedia]`** dan kuota kursi langsung terpotong `1/10` *(bila ingin menunjukkan `[Batal Booking]`, batalkan lalu pesan ulang)*.
3. **[Jendela Mahasiswa] Cabang `[Tambah / Tukar MK]` & `[Batal / Drop MK]` (`/mahasiswa/krs`)**
   - **Skenario A — Mahasiswa Sem 3 IPK Tinggi (`250411100001`, Dimas — IPK `3.83`, Maks `24 SKS`):**
     - Filter **Semester 3**: ambil `IF2220 Pengembangan Aplikasi Web (P)`, `IF2222 Jaringan Komputer I (P)`, dan **`IF2221 Basis Data I` Kelas A** (*gateway* `Lolos Validasi Akademik?` `[Lolos]` → `Kuota Tersedia?` `[Tersedia]` → `Menyimpan Pilihan MK & Mengurangi Kuota Kelas`; kursi `IF2221-A` menjadi `1/1` penuh!).
     - Tunjukkan cabang **`Lolos Validasi Akademik?` `[Tidak Lolos]`**: pilih kelas yang jamnya bertabrakan → sistem `Menampilkan Alasan & Mengunci Pilihan Invalid`.
     - Tunjukkan **Tukar Kelas** (`Tambah atau Tukar MK?` `[Tukar Kelas]`) pada MK selain `IF2221` (misal pindah `IF2220` dari Kelas A ke B lalu kembali ke A) dan **Drop MK** (`Pilih Aksi Penyusunan Studi?` `[Batal / Drop MK]` → `Menghapus MK & Melepas Kuota Kelas`).
     - Filter **Semester 5**: tunjukkan bahwa `IF2232 Metodologi Penelitian (70 SKS)` dan `IF2229 Proyek PL` **otomatis terkunci** pada akun Dimas karena baru menempuh `39 SKS` dan belum lulus MK Semester 4.
   - **Skenario B — Mahasiswa Sem 3 Gagal Prasyarat Nilai `D` & IPS Rendah (`250411100002`, Sinta — IPS Lalu `1.80`, Maks `15 SKS`):**
     - Logout Mahasiswa → login **`250411100002`**.
     - Buka `/mahasiswa/krs` filter **Semester 3**: tunjukkan batas atas di panel kanan terkunci pada **`15 SKS`** (sesuai IPS semester lalu `1.80`), dan mata kuliah **`IF2221 Basis Data I`** serta **`IF2222 Jaringan Komputer I`** **terkunci merah** karena nilai prasyarat `IF2214` & `IF2218` pada semester lalu adalah **`D`** (belum memenuhi minimal `C`).
   - **Skenario C — Mahasiswa Sem 5 (`240411100001`, Raka — 78 SKS Lulus, Maks `24 SKS`) vs MABA Sem 1 (`260411100001`, Bima — Maks `20 SKS`):**
     - Login **`240411100001`** (Raka, Angkatan 2024 Sem 5): filter **Semester 5** → tunjukkan `IF2232 Metodologi Penelitian (70 SKS)` dan `IF2260 Pemodelan Proses Bisnis` **terbuka & berhasil dipilih** karena Raka sudah meluluskan `78 SKS` (Sem 1–4). Ambil 2–3 MK lalu klik **`Submit & Ajukan KRS`** *(disiapkan untuk demo `Minta Revisi` / `Eskalasi Kaprodi` di Fase 4)*.
     - Login singkat **`260411100001`** (Bima, MABA Angkatan 2026 Sem 1): ambil 1 MK Sem 1 (mis. `IF2211`) sebagai **`DRAFT` aktif** *(jangan di-submit, supaya di Fase 4 saat periode ditutup Bima langsung memicu cabang `Status Berkas saat Ditutup?` `[Belum Diajukan (Draft / Revisi)]` → `Ajukan Validasi Susulan + Alasan`!)*.

---

### FASE 3 — Kelas Penuh, Waiting List FIFO & Pembukaan Kelas Baru (Tanpa HIMATIF)
> **Masalah As-Is yang Diselesaikan:** Rebutan kursi tanpa daftar tunggu (`PP-02`) dan birokrasi pelaporan manual lewat Google Form/WA HIMATIF (`PP-03`).
> **Alur `.bpm`:** `Kuota Tersedia?` `[Penuh (Tambah)]` → `Mendaftar Antrean Kuota Kelas (Waiting List)` → `Status Antrean & Aksi?` (`Kelola Antrean` / `Tinjauan Kaprodi`) → `Disetujui Buka Kelas Baru?` → `Lolos Cek Ulang Bentrok & SKS?` → `Status KRS Sudah Sah?`.

1. **[Jendela Mahasiswa] Daftar Antrean FIFO & `Tindakan di Tab Antrean?`**
   - Login menggunakan **`250411100003`** (**Salsa Yuda Pangestu** — Sem 3, lulus `IF2214`, sandi `password123`).
   - Buka `/mahasiswa/krs` → cari **`IF2221 - Basis Data I`**. Kelas `A` sudah tertulis **Penuh (`1/1`)**.
   - Klik tombol **`Daftar Antrean`** pada Kelas `A` (*gateway* `Kuota Tersedia?` `[Penuh (Tambah)]` → `Mencatat Antrean FIFO & Hitung Jumlah Pengantre`).
   - Buka tab **`Antrean Kuota`** (`/mahasiswa/krs?tab=antrean`) untuk menunjukkan *gateway* **`Tindakan di Tab Antrean?`**: nomor urut antrean **FIFO (`#1`)**, opsi `[Batal Antrean]`, dan kartu **`[MK Alternatif]`** (`Memilih MK Alternatif yang Masih Tersedia`).
2. **[Jendela Kaprodi] `Tinjauan Kaprodi` & Auto-Enroll FIFO**
   - Buka **`Otorisasi & Pengesahan`** (`/kaprodi/pengesahan`) tab **`Otorisasi Kelas Baru`**.
   - Karena ambang `min_antrean_baru = 1` terpenuhi, rekomendasi otomatis tampil (*task* `Mengirim Rekomendasi / Daftar Antrean ke Kaprodi` → `Meninjau Usulan & Ketersediaan Ruang-Dosen`).
   - Klik **Sahkan Kelas Baru** (*gateway* **`Disetujui Buka Kelas Baru?` `[Disetujui (Cukup Kuota)]`**), pilih Dosen Pengampu & Ruangan bebas bentrok, dan atur **Kapasitas** sesuai **Pembatasan Kuota Kelas Baru (`1 – Kapasitas Ruangan`, mis. maks `40`/`50` kursi)** *(bisa didemokan juga penolakan bila kapasitas melebihi kapasitas ruang)*, lalu klik **`Sahkan & Jalankan Auto-Enroll`** *(bila menekan **Tolak**, sistem masuk cabang `[Ditolak]` → `Mencatat Penolakan & Info Kelas Belum Dibuka` dan menawarkan `Pilih MK Alternatif?` di sisi mahasiswa)*.
   - **Poin bicara:** *"Sistem menjalankan `Membuka Kelas Baru (Sesuai Kapasitas Ruang) & Daftarkan Antrean FIFO`, lalu mengecek ulang **`Lolos Cek Ulang Bentrok & SKS?` `[Lolos]`** → `Memasukkan Mahasiswa & Kirim Notifikasi Lonceng` → cek `Status KRS Sudah Sah?` `[Tidak (Belum Sah)]` (atau jika sudah Sah otomatis mengembalikan ke `Menunggu Validasi DPA` untuk revalidasi). Pembatasan kuota mencegah kelas baru melebihi daya tampung ruang, dan pengantre berlebih tetap menunggu FIFO. Seluruh lane HIMATIF pada As-Is tereliminasi."*

---

### FASE 4 — Pengajuan KRS, Evaluasi IPS DPA, Revisi KPRS & Eskalasi Kaprodi
> **Masalah As-Is yang Diselesaikan:** Validasi DPA lambat tanpa pengingat (`PP-05`), risiko berkas mahasiswa tidak sah saat tenggat kalender (`PP-06`), dan perwalian berulang saat KPRS (`PP-07`).
> **Alur `.bpm`:** `Siap Ajukan KRS ke DPA?` `[Siap Ajukan]` → `Periode KPRS Masih Aktif?` (`[Periode Aktif]` / `[Periode Ditutup Serentak]`) → `Setujui KRS?` / `Sahkan Susulan atau Buka Kembali?` → `Menerbitkan Nomor & Dokumen KRS Sah Digital` → `Ingin Revisi KPRS?` → `KRS Sah Resmi & Proses Selesai`.

1. **[Jendela Mahasiswa — Dimas `250411100001`] Submit Rencana Studi ke DPA**
   - Login kembali ke **`250411100001`** → buka `/mahasiswa/krs`.
   - Klik **`Submit & Ajukan KRS`**, isi catatan pengajuan, lalu konfirmasi (*gateway* **`Siap Ajukan KRS ke DPA?` `[Siap Ajukan]`** → `Mengisi Catatan & Mengajukan KRS ke DPA` → `Mengirim ke Antrean DPA & Menyiapkan Evaluasi IPS`). Status menjadi **`Menunggu Validasi DPA` (`MENUNGGU_DPA`)**.
   - **Poin bicara:** *"Tidak ada auto-approval buta di model To-Be kami, agar mahasiswa tetap leluasa menyusun draf sebelum dikunci dan peran konsultasi akademik DPA tetap berjalan."*
2. **[Jendela DPA — Dr. Rika `197807252005012001`] Lonceng Notifikasi, Evaluasi IPS, Revisi & Pengesahan**
   - Klik **Ikon Lonceng** di kanan atas Navbar DPA (`Menampilkan Pengingat Antrean di Lonceng DPA`) dan buka **`Evaluasi & Approval KRS`** (`/dosen/approval-krs`).
   - Masuk *gateway* **`Periode KPRS Masih Aktif?` `[Periode Aktif]`** → **`Memantau Progres & Evaluasi Riwayat IPS Mahasiswa`**:
     - **Uji `[Minta Revisi]` *(pada berkas Raka `240411100001`)*:** Klik **`Evaluasi`**, klik **`Minta Revisi`**, centang 1 MK dan isi catatan (*task* `Memberi Catatan Revisi per Mata Kuliah` → `Mengembalikan Berkas & Notifikasi Lonceng Revisi`). Di Jendela Mahasiswa, login sebentar **`240411100001`**, tunjukkan notifikasi revisi lalu klik **`Submit & Ajukan KRS`** kembali agar status Raka siap diuji untuk eskalasi otomatis saat penutupan! *(Atau bila ingin singkat, langsung biarkan Raka di `MENUNGGU_DPA`).*
     - **Uji `[Setuju & Sahkan]` *(pada berkas Dimas `250411100001`)*:** Klik **`Evaluasi`**, tunjukkan panel **Riwayat IPS & Nilai Matkul (Smt 1–3)** (klik tab `Smt 1` & `Smt 2`), lalu klik **`Setujui & Sahkan KRS`** → `Mengesahkan KRS Mahasiswa` → `Mencatat Pengesahan DPA & Waktu Sah KRS` → `Menerbitkan Nomor & Dokumen KRS Sah Digital`.
3. **[Jendela Mahasiswa — Dimas `250411100001`] Dokumen KRS Sah & Penguncian Bimbingan PA**
   - Buka **`Dokumen KRS Sah`** (`/mahasiswa/dokumen-krs`): tunjukkan nomor registrasi resmi (`KRS/2026-GANJIL/IF/0001`) dan tombol **`Cetak / Unduh PDF`** (*task* `Mengunduh / Mencetak Dokumen KRS Sah`).
   - Buka **`Jadwal Bimbingan DPA`** (`/mahasiswa/bimbingan`): tunjukkan banner hijau penguncian otomatis ***"KRS Sudah Sah — Tidak Perlu Bimbingan PA Lagi"***.
4. **[Jendela Kaprodi, Mahasiswa & DPA] `Ingin Revisi KPRS?` `[Revisi KPRS (Masa KPRS)]` Wajib Perizinan Dosen Pembimbing**
   - Di **Jendela Kaprodi** (`/kaprodi/penetapan-matakuliah` → `Atur Jadwal KRS & KPRS`), pindahkan tahap ke **`Tahap 2: Masa Perubahan (KPRS)`** → Simpan.
   - Kembali ke **Jendela Mahasiswa (`250411100001`)** di `/mahasiswa/dokumen-krs` atau `/mahasiswa/krs`: tunjukkan bahwa pilihan MK **tetap terkunci sebelum ada izin DPA**, dan kini muncul tombol **`Ajukan Izin KPRS`**.
   - Klik **`Ajukan Izin KPRS`** → isi alasan perubahan (misal: *"Ingin menukar kelas mata kuliah"*) → kirim (*task* `Mengajukan Permohonan & Alasan Izin KPRS` → `Mencatat Permohonan & Notifikasi Izin KPRS DPA`). Status izin menjadi **`MENUNGGU_IZIN`**.
   - Di **Jendela DPA (`197807252005012001`)** pada `/dosen/approval-krs` tab **`Izin KPRS`**, klik **`Putuskan Izin KPRS`** (*task* `Meninjau & Memutuskan Izin Perubahan KPRS` → *gateway* **`Izin KPRS Disetujui?`**):
     - *(Opsional uji penolakan: bila menekan **Tolak Izin KPRS**, KRS awal mahasiswa tetap `KRS Sah` dan perubahan tetap dikunci).*
     - Klik **`Izinkan KPRS`** (**`[Diizinkan]`** → `Membuka Akses KPRS & Status Menunggu Revisi` → *gateway* **`Pilih Revisi KPRS? (Sudah Izin DPA)`**).
   - Kembali ke **Jendela Mahasiswa (`250411100001`)**: refresh/sinkronkan — banner hijau **"Izin KPRS Disetujui"** aktif dan checklist MK terbuka! Ubah/tambah 1 MK, submit ulang ke DPA, lalu DPA klik **`Setujui & Sahkan KRS`** kembali.
5. **[Jendela Kaprodi & Mahasiswa] Penutupan Serentak, Eskalasi Otomatis (`ESKALASI_KAPRODI`), Validasi Susulan & Audit Log**
   - Di **Jendela Kaprodi** (`/kaprodi/pengesahan`), klik **`Akhiri Masa KPRS (Tutup Validasi DPA)`** → Konfirmasi (*gateway* `Periode KPRS Masih Aktif?` **`[Periode Ditutup Serentak]`**).
   - Ini memicu dua cabang *gateway* **`Status Berkas saat Ditutup?`**:
     1. **Cabang `[Sudah Diajukan (Menunggu DPA)]` (Raka `240411100001`):** Sistem `Menutup Hak DPA & Alihkan Otomatis ke Antrean Kaprodi` (`ESKALASI_KAPRODI`) dan langsung muncul di tab **`Validasi Susulan (Pasca-KPRS)`**.
     2. **Cabang `[Belum Diajukan (Draft / Revisi)]` (Bima `260411100001`):** Di Jendela Mahasiswa, login **`260411100001`**, buka `/mahasiswa/krs` → tunjukkan form **`Ajukan Validasi Susulan + Alasan`** (*task* `Mengajukan Permohonan Validasi Susulan + Alasan` → `Mencatat Permohonan Eskalasi ke Kaprodi`).
   - Di **Jendela Kaprodi** (`/kaprodi/pengesahan` tab **`Validasi Susulan`**), hadapkan pada *gateway* **`Sahkan Susulan atau Buka Kembali?`**:
     - Klik **`Sahkan Susulan`** pada berkas Raka/Bima (`Meninjau & Mengesahkan Langsung Berkas Eskalasi` → `Mencatat Pengesahan Susulan & Riwayat Audit Kaprodi` → `Menerbitkan Nomor & Dokumen KRS Sah Digital` → *End Event* **`KRS Sah Resmi & Proses Selesai`**).
     - Tunjukkan juga tombol **`Buka Kembali Masa KRS & KPRS`** (`[Buka Kembali]` → `Mengembalikan Status Eskalasi ke Menunggu Validasi DPA`), lalu akhiri demo dengan membuka tab **`Riwayat Otorisasi`** untuk memperlihatkan **Audit Log**.

---

## 4. Cheat Sheet Darurat Saat Demo
- **Ingin ulang bersih dari nol dalam 5 detik:**
  ```powershell
  cd d:\coding\project\siakad\backend
  go run ./cmd/seed -reset
  ```
- **Ingin Kaprodi ikut membuka menu Dosen DPA (bukti relasi generalisasi Use Case `Kaprodi --|> DPA`):**
  Saat sedang login sebagai Kaprodi (`198303052006042002`), arahkan URL ke `http://localhost:5173/dosen` — Kaprodi dapat mengakses antarmuka pembimbingan & evaluasi DPA berkat pewarisan hak akses pada RBAC backend dan *AuthGuard* frontend.
