# Madrasah Diniyah Bani Husen Pangandaran

Sistem administrasi **satu aplikasi, satu database** untuk **jenjang Ula dan Wustho**.
Deploy: https://diniyah.banihusen.web.id • Repo: `sm85-code/diniyah`.

## Plan #1 — Fondasi (November 2026)

Sistem telah dirombak dari salinan awal Rajaban; data pengguna yang telah dibuat tetap dipertahankan. Modul iuran Rajaban tidak ditampilkan dan API iuran lama mengembalikan HTTP 410. Aplikasi Rajaban asli **tidak diubah**.

- Login/logout, sesi aman dan pembatasan percobaan login; pengguna dan hak akses.
- Dashboard live: jumlah santri, wali, asatidz, kelas, tahun ajaran/semester.
- Data santri tunggal (NIS opsional), data wali, data asatidz, data kelas dinamis per jenjang.
- Hubungkan beberapa wali pada satu santri dan tentukan wali utama.
- Tahun ajaran/semester dengan satu periode aktif; riwayat pendidikan lintas kelas dan jenjang.
- Profil madrasah dan unggah/ganti logo dari pengaturan (PNG/JPEG/WebP maksimal 2 MB) tanpa redeploy.
- Import/ekspor berkas Microsoft Excel `.xlsx` untuk santri, wali, asatidz.
- Log aktivitas perubahan data dengan pelaku dan waktu. Hak akses divalidasi pada API, bukan hanya UI.
- Tabel tetap tabel pada desktop maupun HP (HP dapat menggulir horizontal).

### Hak akses

| Peran | Kapabilitas Plan #1 |
|---|---|
| Administrator | Semua pengaturan, master, pengguna dan audit |
| Kepala Madrasah | Semua master, periode, profil/logo, audit |
| Operator | Santri, wali, asatidz, kelas, relasi dan riwayat |
| Bendahara | Dashboard, data santri, kelas dan kalender (baca) |
| Asatidz | Dashboard, kelas, jenjang dan kalender (baca) |
| Wali Santri | Login; portal personal disiapkan pada Plan #8 |

Akun lama dengan role Rajaban tidak diberi akses master Diniyah baru.

### Akademik

`jenjang` berisi Ula dan Wustho, tanpa aturan keras tentang berapa kelas.
`santri_master` menyimpan identitas **satu kali**; `riwayat_pendidikan` menghubungkan identitas ke kelas dan tahun ajaran. Perpindahan kelas tidak menggandakan identitas, dan riwayat tersimpan.

### Excel

Buka halaman **Santri**, **Wali**, atau **Asatidz** lalu **Ekspor Excel** untuk mendapatkan file dengan header siap diisi. Gunakan **Impor Excel** untuk memasukkan kembali file `.xlsx`. Maksimal 1.000 baris per file, 5 MB. Import dilakukan dalam satu transaksi: jika ada kesalahan atau kode/NIS duplikat, semua baris dalam file dibatalkan. Kolom `nama` wajib. Untuk santri, `jenis_kelamin` juga wajib (`L` atau `P`). Impor hanya **menambah** data, bukan menimpa.



## Plan #9 — AI Diniyah Agent (privat)

Endpoint MCP khusus owner tersedia di \`/mcp\` melalui Streamable HTTP JSON-RPC (2025-03-26).
Identitas administrator sekolah untuk panggilan API MCP adalah **akun layanan khusus**; ia tidak memakai akun/kata sandi manusia dan seluruh perubahan diaudit dengan ID layanan.
Kredensial MCP disimpan sebagai SHA-256 di environment. Identitas layanan dijalankan melalui konteks internal aplikasi, tanpa cookie sesi admin dan tanpa token administrator di environment.
Tidak ada akses MCP untuk Kepala Madrasah, Operator, Bendahara, Asatidz, Wali, atau publik.
Alat yang tersedia: \`diniyah_baca\`, \`diniyah_tambah\`, \`diniyah_ubah\`, \`diniyah_keuangan_catat\`, \`diniyah_ujian_simpan\`, \`diniyah_tindakan\`, \`diniyah_hapus\`.
Semua akses data melewati handler API Diniyah dan validasi aturan bisnis; tidak ada tool SQL bebas.
WRITE wajib idempotency key, sedangkan operasi SENSITIVE_WRITE perlu approval yang dapat diperiksa oleh Administrator di \`/pengaturan/ai\`.
Permintaan approval berlaku 15 menit, diikat ke parameter persis dan hanya bisa digunakan sekali. Jika sebuah write memiliki status tidak pasti, jangan ulangi secara otomatis.

## Infrastruktur

- Next.js 16, React 19, TypeScript, PostgreSQL 18, Node 22, Docker, Caddy HTTPS.
- Database produksi: **`app_diniyah`**, terpisah dari ERP, Store, SIABUMDes dan Rajaban.
- Variabel rahasia: `DATABASE_URL`, `DINIYAH_SETUP_KEY`, `APP_ORIGIN`. Jangan menyimpan kredensial di Git.
- Kode verifikasi admin pertama hanya digunakan pada `/setup` ketika database belum mempunyai akun.
- Sesi memakai cookie `HttpOnly`, `SameSite=Lax`; POST/PATCH/DELETE memeriksa Origin atau Fetch Metadata.
- API sekolah di `/api/madrasah/...`. Data master meminta sesi pengguna; logo dapat diakses publik.
- Migrasi versi `migrations/0001_...` dan `0002_madrasah_plan1.sql` dijalankan berurutan melalui `scripts/migrate.mjs` dengan pencatatan `schema_migrations`.
- Migrasi Plan #1 **additive**: tabel Rajaban yang kosong tidak dihapus, sebagai pengaman migrasi.
- Backup periodik mengikuti `/opt/sm85-db/backup.sh`, jadwal 02.30 WIB.

## Menjalankan pengembangan

```bash
npm install
npm run typecheck
npm test
npm run build
DATABASE_URL=postgresql://... npm run dev
```

Jalankan hanya dengan database uji Diniyah; jangan gunakan DATABASE_URL produksi untuk pengembangan atau pengujian.



## Plan #2 — Pengelolaan Akademik

Modul ini **tidak mengubah fitur Plan #1** dan tidak menciptakan data pelajaran atau guru secara otomatis. Madrasah memiliki dua jenjang (Ula, Wustho), tetapi jumlah kelas dan pembagian mata pelajaran dikonfigurasi dari antarmuka.

Urutan persiapan:
1. **Tahun Ajaran** dan **Semester**: tentukan tahun aktif dan semester aktif.
2. **Kelas** dan **Asatidz**: isi data nyata berdasarkan tiap jenjang.
3. **Mata Pelajaran**: daftarkan kode, nama, dan jenjang.
4. **Kurikulum**: buat kurikulum per tahun ajaran dan jenjang.
5. **Alokasi Mapel**: hubungkan kurikulum, mata pelajaran, kelas, serta jam per minggu.
6. **Jadwal**: tentukan pengajar, mapel, kelas, semester, hari (1=Senin sampai 7=Ahad), waktu mulai/selesai dan ruang.
7. **Kalender**: catat kegiatan, ujian, libur, rapat, dan penerimaan, untuk jenjang tertentu atau semua jenjang.

Aturan data:
- Satu mata pelajaran terkait satu jenjang; mata pelajaran dan kelas pada jadwal maupun alokasi harus berasal dari jenjang yang sama.
- Jadwal aktif dengan **kelas, semester, hari, dan waktu bertumpang tindih** ditolak oleh PostgreSQL. Benturan asatidz pada dua kelas juga ditolak. Jadwal bersebelahan yang hanya berbagi batas menit diperbolehkan.
- Kalender dengan semester terpilih harus memakai tahun ajaran yang sama; tanggal akhir tidak boleh lebih kecil dari awal.
- Semua perubahan dicatat pada `aktivitas_log`; pengelolaan hanya oleh admin/kepala madrasah/operator, sementara asatidz dan bendahara dapat membaca sesuai peran.
- Operasional jadwal dan kalender **belum** mencatat kehadiran atau penilaian; itu merupakan fase setelah Plan #2.

## Plans #3–#4 — Ujian, Leger dan Rapor

Panduan lengkap: [SOP Ujian dan Rapor](docs/sop-ujian-rapor.md). Pelaksanaan ujian terintegrasi dengan data master dan akademik, mencakup kartu, presensi, soal, nilai, leger, pengesahan dan cetak rapor. Data ujian dan peserta tidak diisi otomatis sebelum daftar resmi tersedia.

## Stabilisasi Plan #1–#4

Impor Excel kini menjaga nama santri, wali dan asatidz dalam format kapital. Catatan rapor bisa difilter per peserta; sumber data rapor yang sudah disahkan dilindungi dari perubahan dan penghapusan.

## Plan #5 — Pembelajaran dan Kesantrian

Tersedia Presensi Harian, Jurnal Mengajar, Capaian Santri (hafalan, bacaan, adab, keterampilan), Pembinaan & Prestasi, Rekap Perkembangan (cetak dan ekspor Excel), Penugasan Asatidz dan Pemetaan Akun asatidz/wali. Data terintegrasi dengan kelas, semester, jadwal dan Riwayat Pendidikan dari Plan #1–#4. Baca [SOP Pembelajaran dan Kesantrian](docs/sop-pembelajaran-kesiswaan.md).

## Plan #6 — Keuangan & Kegiatan Madrasah

Bagan akun Kas/Bank/Pendapatan/Beban/Kewajiban, anggaran per tahun ajaran dan kegiatan kalender, buku kas Masuk/Keluar, tagihan/iuran santri, pembayaran sebagian, bisyarah asatidz, pembatalan transaksi dengan alasan yang diaudit, saldo, anggaran vs realisasi dan rekap kegiatan. Akses: Admin/Bendahara tulis, Kepala Madrasah baca. Transaksi keuangan aktif tidak dapat diubah/dihapus.

## Plan #7 — Portal Wali Santri

Wali login dengan akun yang sudah dipetakan ke wali_santri, dan hanya dapat membaca santri yang benar-benar terhubung melalui santri_wali. Ditampilkan riwayat kelas, jadwal aktif, presensi, iuran, kalender dan rapor yang telah disahkan. Data lain tidak dibuka.

## Plan #8 — Administrasi & PPDB

PPDB internal (Diajukan → Diverifikasi → Diterima/Ditolak), penerimaan atomik menjadi santri+wali+riwayat, surat draf/terbit dan cetak, metadata arsip. Sistem menolak duplikasi identitas calon. Arsip belum menerima unggah berkas dan PPDB belum terbuka publik.

Panduan operasional: [SOP Plan #6–#8](docs/sop-plans6-8.md).

## Fitur lanjutan di luar Plan #8

Pembayaran online, portal komunikasi guru-wali, PPDB publik dan unggah berkas arsip, serta integrasi AI Business Tools khusus Diniyah belum dibangun. Aplikasi Rajaban terpisah, tidak tersentuh.
