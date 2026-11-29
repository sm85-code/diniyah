# SOP Diniyah Plans #3–#4 — Ujian dan Rapor

## Persiapan
1. Masuk sebagai Administrator atau Kepala Madrasah.
2. Isi Tahun Ajaran, Semester, Kelas, Mata Pelajaran, Asatidz, dan Data Santri menggunakan data resmi.
3. Pastikan setiap santri tercatat aktif pada Riwayat Pendidikan di kelas dan tahun ajaran yang sesuai.
4. Sistem tidak otomatis membuat data ujian semester 1 tahun ajaran 2026/2027 karena kalender, kelas, dan daftar resmi belum tersedia.

## Pelaksanaan Ujian (Plan #3)
1. Buka Ujian → Periode → Tambah. Pilih nama, tahun ajaran, semester, jenjang Ula atau Wustho, dan rentang tanggal. Periode berawal pada status Draf.
2. Di Dashboard Ujian, klik Daftarkan Peserta untuk mengambil santri yang aktif pada tahun ajaran serta jenjang tersebut. Pemeriksaan mencegah peserta ganda.
3. Masukkan Ruang dan kapasitas. Buka Peserta untuk mengatur kelas, nomor ujian, dan ruang. Sistem menolak ruang penuh.
4. Buat Jadwal Ujian per kelas, tanggal, mata pelajaran, dan waktu. Benturan jam kelas ditolak database.
5. Pilih asatidz untuk Pengawas. Penugasan pengawas dengan jam bertabrakan ditolak.
6. Isi Bank Soal. Untuk pilihan ganda, isi satu opsi jawaban per baris. Isi kunci jawaban sebagai data internal panitia.
7. Buat Naskah sesuai jadwal, tambahkan soal dari bank, urutkan nomor, dan finalisasi. Gunakan Cetak → Simpan PDF dari peramban untuk mencetak naskah tanpa kunci jawaban.
8. Saat pelaksanaan, pilih Absensi → Periode → Jadwal. Isi presensi peserta per orang atau gunakan Tandai Semua Hadir bila benar-benar semua hadir; periksa lalu Simpan Presensi.
9. Isi Berita Acara dan cetak Rekap dari dashboard. Kartu peserta dapat dicetak berdasarkan periode.
10. Pindahkan status periode secara bertahap: Draf, Dijadwalkan, Berlangsung, Selesai. Periode Dikunci hanya bila seluruh peserta aktif telah mempunyai rapor yang disahkan.

## Penilaian (Plan #4)
1. Pada Komponen Penilaian, atur jenis penilaian dan bobot. Total bobot aktif wajib 100%. Contoh persentase tidak dianggap kebijakan resmi madrasah.
2. Buka Leger & Rapor, pilih periode, dan atur KKM serta minimal kehadiran berdasarkan keputusan madrasah. Nilai KKM bawaan 75 hanyalah nilai awal sistem.
3. Pilih peserta pada tabel Leger. Masukkan nilai 0–100 untuk setiap mata pelajaran dan komponen. Nilai nol sah; kolom kosong menandakan belum dinilai. Klik Simpan Nilai.
4. Lengkapi Catatan Rapor: sikap, prestasi, saran, dan keputusan kenaikan/kelulusan.
5. Periksa rerata, peringkat kelas, kelengkapan nilai, jumlah absensi, dan keputusan. Nilai yang belum lengkap tidak diberi rerata dan peringkat final.
6. Setelah periode berstatus Selesai, Kepala Madrasah atau Administrator dapat mengesahkan rapor apabila seluruh pemeriksaan lulus. Rapor sah disimpan sebagai snapshot versi dan terkunci.
7. Untuk koreksi, batalkan pengesahan dengan alasan, perbaiki nilai, lalu sahkan ulang. Riwayat versi sebelumnya tetap disimpan.
8. Gunakan Ekspor Excel atau Cetak Leger. Cetak Rapor menyediakan tampilan A4; versi belum sah ditandai DRAF. Simpan PDF melalui dialog cetak peramban.

## Hak Akses dan Audit
- Administrator dan Kepala Madrasah boleh mengelola periode, status, konfigurasi penilaian, serta pengesahan/pembatalan rapor.
- Operator boleh mengelola peserta, jadwal, pengawas, absensi, soal, naskah, nilai, dan catatan, tetapi tidak dapat mengesahkan rapor.
- Akses akun asatidz dan wali santri belum dibuka ke nilai/rapor sampai pemetaan pengguna, guru, dan kelas aman.
- Semua perubahan tercatat dalam log aktivitas, sedangkan nilai dan absensi yang sudah disahkan dilindungi.
- Data Plan #1 dan Plan #2 tetap dipakai, tidak digandakan atau dihapus oleh migrasi.
