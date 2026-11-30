# SOP Pembelajaran & Kesantrian — Madrasah Diniyah Bani Husen

## Persiapan

1. Administrator memastikan Tahun Ajaran dan Semester aktif dengan rentang tanggal benar.
2. Pastikan setiap santri tercatat pada Riwayat Pendidikan di kelas dan tahun ajaran yang tepat. Perhatikan tanggal masuk dan keluar.
3. Isi Asatidz dan Jadwal Pelajaran yang berisi mapel, kelas, semester, hari serta jam.
4. Pada Pengguna buat akun berperan Asatidz. Pada Pemetaan Akun pilih akun pengguna serta identitas Asatidz yang benar, kemudian Simpan Hubungan.
5. Pada Penugasan Asatidz tentukan kelas, semester, guru, dan status wali kelas. Hanya satu penugasan wali kelas aktif per kelas/semester.
6. Pemetaan akun Wali tersedia untuk persiapan portal wali di tahap berikutnya. Pemetaan ini belum memberikan akses data pembelajaran kepada wali.

## Presensi Harian

1. Buka Presensi Harian, pilih semester, kelas dan tanggal. Tanggal wajib sesuai rentang semester.
2. Sistem mengambil daftar santri dari Riwayat Pendidikan pada kelas/tahun ajaran dan tanggal tersebut.
3. Pilih Hadir, Sakit, Izin atau Alpa per santri. Belum dicatat berbeda dari Alpa.
4. Gunakan Tandai Semua Hadir hanya bila semua santri benar-benar hadir; periksa ulang sebelum menyimpan.
5. Klik Simpan Presensi. Satu kiriman disimpan atomik. Jika satu santri tidak cocok dengan kelas, semester dan tanggal, seluruh kiriman dibatalkan.
6. Untuk koreksi pilih kembali kelas, semester, tanggal yang sama; ubah status dan simpan. Status lama diperbarui, tidak dibuat duplikat.

## Jurnal Mengajar

1. Buka Jurnal Mengajar → Tambah Data, pilih jadwal pelajaran yang benar.
2. Pilih tanggal yang sesuai dengan hari jadwal pelajaran.
3. Isi topik, tujuan, kegiatan, metode, materi, evaluasi, dan kendala.
4. Simpan. Jurnal hanya satu per jadwal dan tanggal. Guru hanya boleh menyimpan jurnal untuk jadwalnya sendiri.

## Capaian Hafalan dan Bacaan

1. Buka Capaian Santri → Tambah Data. Tentukan semester, kelas, santri dan tanggal.
2. Pilih Hafalan, Bacaan, Adab, Keterampilan atau Lainnya.
3. Isi target, capaian aktual, dan status Belum Mulai, Proses, Tercapai atau Perlu Bimbingan.
4. Simpan. Catatan perkembangan baru menambah riwayat, tidak otomatis menimpa catatan sebelumnya.

## Pembinaan, Prestasi dan Pelanggaran

1. Buka Pembinaan & Prestasi → Tambah Data.
2. Pilih santri, kelas, semester, tanggal dan kategori Pembinaan, Prestasi atau Pelanggaran.
3. Isi uraian faktual, tindak lanjut dan status Proses, Ditindaklanjuti atau Selesai.
4. Catatan siswa tidak terbuka untuk publik atau seluruh akun guru; akses ditentukan oleh penugasan kelas yang terverifikasi.

## Rekap Perkembangan

1. Buka Rekap Perkembangan, pilih kelas dan semester. Gunakan rentang tanggal jika perlu.
2. Tabel menghitung Hari Dicatat, Hadir, Sakit, Izin, Alpa per santri, serta jumlah jurnal, capaian dan catatan pembinaan.
3. Hari Dicatat adalah jumlah tanggal yang telah diinput per santri, bukan seluruh hari sekolah. Persentase Hadir memakai pembagi Hari Dicatat.
4. Klik Perkembangan untuk detail santri. Gunakan Ekspor Excel atau Cetak untuk arsip.
5. Cetak PDF melalui dialog cetak browser, bukan mengubah data yang tersimpan.

## Hak Akses dan Pengendalian

- Administrator/Kepala Madrasah: semua kelas dan penugasan.
- Operator: catat presensi, jurnal, capaian dan pembinaan; tidak berhak memetakan akun.
- Asatidz: hanya kelas dan semester yang ditugaskan, jurnal yang sesuai pengajarnya. API memeriksa identitas asatidz dan penugasan/jadwal.
- Wali Santri/Bendahara: tidak mempunyai akses ke detail Plan #5.
- Hanya Administrator boleh menghubungkan akun guru/wali ke identitas master.
- Semua aksi penambahan, perubahan dan penghapusan dicatat di aktivitas_log.

## Relasi dengan Ujian dan Rapor

Presensi Harian tidak menggantikan Absensi Ujian. Nilai dan rapor Plan #4 tetap dikelola melalui menu Ujian & Hasil Belajar. Tidak ada pengubahan nilai rapor otomatis dari catatan harian.

## QA Aman

Gunakan database QA terisolasi atau transaksi dengan ROLLBACK. Jangan mengisi santri, nilai atau presensi fiktif di database produksi. Periksa kembali jumlah data utama dan status container setelah rilis.
