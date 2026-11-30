# SOP Operasional Diniyah — Plan #6–#8

Versi: 30 November 2026. Berlaku untuk sistem **diniyah.banihusen.web.id** saja, bukan Rajaban.

## Plan #6 — Keuangan & Kegiatan Madrasah

### A. Persiapan

1. Administrator/Bendahara masuk ke aplikasi, buka **Tahun Ajaran**, pastikan tahun ajaran yang digunakan benar.
2. Buka **Keuangan → Bagan Akun → Tambah Data**. Buat akun berkode unik dengan jenis yang sesuai: **Kas**, **Bank**, **Pendapatan**, **Beban**, dan bila diperlukan **Kewajiban**. Contoh kode yang boleh disesuaikan dengan pembukuan resmi: KAS-01, BANK-01, PD-IURAN, BB-BISYARAH. Nama/kode akun yang sudah digunakan dalam transaksi tidak boleh diubah karena menjaga jejak historis.
3. Buka **Anggaran Madrasah**. Pilih tahun ajaran, akun Pendapatan/Beban dan nominal anggaran. Simpan satu baris per pasangan tahun-ajaran dan akun.
4. Untuk anggaran kegiatan, terlebih dahulu catat kegiatan pada menu **Akademik → Kalender**. Setelah itu buka **Keuangan → Anggaran Kegiatan**, pilih kegiatan kalender, isi nominal anggaran dan catatan.
5. Cek **Ringkasan Keuangan**. Saldo kas/bank mulai dari total transaksi yang tercatat di sistem. Saldo awal belum diisi secara otomatis dari data luar. Jangan membuat transaksi fiktif untuk mengisi angka.

### B. Input transaksi kas dan bank

1. Buka **Buku Kas & Bank → Tambah Data**.
2. Isi tanggal, uraian, jenis **Masuk** atau **Keluar**, akun kategori Pendapatan/Beban, akun Kas/Bank tujuan, tahun ajaran, nominal dan referensi bukti.
3. Jika transaksi khusus kegiatan, pilih **Kegiatan Madrasah** yang sudah dibuat di **Anggaran Kegiatan**. Tahun ajaran harus sesuai kalender kegiatan.
4. Simpan satu kali. Sistem membuat nomor bukti otomatis jika kosong. Nomor bukti tidak boleh sama dengan transaksi lain.
5. Transaksi tidak dapat diubah atau dihapus setelah tersimpan. Jika salah, klik **Batalkan**, isi alasan, dan buat transaksi pengganti yang benar. Transaksi batal tetap tercatat dan tidak masuk saldo maupun realisasi.

### C. Membuat dan menerima iuran santri

1. Buka **Tagihan & Iuran → Tambah Data**. Pilih santri, tahun ajaran, nama iuran, jatuh tempo (jika ada) dan nominal.
2. Setelah tagihan disimpan, klik **Bayar** pada tagihan terkait.
3. Isi tanggal pembayaran, Kas/Bank penerima, akun **Pendapatan**, jumlah pembayaran dan referensi bukti.
4. Sistem menerima pembayaran sebagian. Sisa otomatis dihitung dari nominal dikurangi seluruh pembayaran yang masih Aktif.
5. Sistem menolak pembayaran melebihi sisa. Pembayaran dibuat dalam satu transaksi atomik bersama baris kas.
6. Tagihan yang sudah memiliki pembayaran aktif tidak boleh dipindahkan ke santri lain atau diubah nominalnya. Batalkan pembayaran melalui transaksi yang terkait jika memang harus koreksi, kemudian catat kembali secara benar.
7. Wali santri yang akunnya telah dipetakan dapat melihat tagihan dan pembayaran hanya untuk anak yang terhubung.

### D. Bisyarah asatidz

1. Buka **Bisyarah Asatidz → Tambah Data**. Pilih asatidz, tahun ajaran, bulan, nominal dan catatan.
2. Status awal adalah **Terutang**.
3. Klik **Bayar**, pilih tanggal, Kas/Bank yang mengeluarkan dana, akun **Beban**, dan referensi.
4. Pembayaran bisyarah satu bulan dilakukan penuh sesuai nominal yang telah dicatat. Status otomatis menjadi **Dibayar**, dan transaksi kas keluar tercatat.
5. Jika pembayaran salah, buka **Buku Kas**, batalkan transaksi dengan alasan. Status bisyarah kembali **Terutang** sehingga dapat dilakukan pembayaran ulang.
6. Jangan membuat dua catatan bisyarah untuk asatidz yang sama di bulan yang sama.

### E. Rekap dan pengendalian keuangan

1. Buka **Ringkasan Keuangan** dan pilih tahun ajaran. Bandingkan penerimaan, pengeluaran, sisa tagihan, bisyarah terutang, saldo per kas/bank dan Anggaran vs Realisasi.
2. Tabel **Anggaran & Realisasi Kegiatan** menunjukkan belanja aktif yang secara eksplisit dikaitkan dengan kegiatan kalender.
3. Administrator dan Bendahara dapat mencatat pembayaran; Kepala Madrasah mendapat akses baca keuangan. Operator, asatidz dan wali tidak mendapat akses ke buku kas.
4. Periksa log aktivitas untuk penambahan, perubahan tagihan, pembayaran dan pembatalan.
5. Untuk koreksi pembukuan, gunakan pembatalan beralasan, bukan SQL manual. Jangan memperbarui histori transaksi secara langsung.

## Plan #7 — Portal Wali Santri

1. Administrator membuat akun pengguna berperan **Wali Santri** melalui menu **Pengguna**.
2. Pastikan identitas wali sudah ada pada menu **Wali Santri**.
3. Pada **Pemetaan Akun → Akun Wali**, hubungkan akun login ke identitas wali.
4. Pada **Data Santri → Wali**, hubungkan identitas wali tersebut ke santri yang benar.
5. Wali login, lalu membuka **Portal Wali Santri** atau beranda. Jika akun belum dipetakan, akses ditolak dan petugas perlu menyelesaikan langkah 3–4.
6. Pilih anak: portal menampilkan identitas, riwayat pendidikan, jadwal semester aktif, presensi harian, tagihan, kegiatan kalender dan **rapor yang sudah disahkan**.
7. Rapor masih Draf atau pengesahannya dibatalkan tidak ditampilkan. Wali tidak memiliki akses menambah/mengubah nilai, surat, atau transaksi.
8. Jangan menghubungkan satu akun wali ke identitas orang lain untuk mengatasi lupa kata sandi; perbaiki data pemetaan sesuai identitas yang benar.

## Plan #8 — Administrasi, PPDB, Surat, Arsip

### A. PPDB internal

1. Operator/Administrator membuka **Administrasi → PPDB → Tambah Data**.
2. Isi nomor pendaftaran (boleh kosong agar dibuat otomatis), nama calon, jenis kelamin, tempat/tanggal lahir, nama/telepon wali, alamat, jenjang Ula/Wustho, tahun ajaran dan catatan.
3. Status awal **Diajukan**. Cocokkan dokumen identitas calon dengan data yang diinput.
4. Klik **Verifikasi** untuk menaikkan status ke **Diverifikasi**.
5. Jika data perlu diubah setelah verifikasi, klik **Revisi Data** agar status kembali **Diajukan**, koreksi, kemudian verifikasi ulang.
6. Untuk menerima, klik **Terima**, pilih kelas sesuai jenjang, wali yang sudah ada (jika ada) serta tanggal masuk dalam rentang tahun ajaran tersebut.
7. Sistem menolak penerimaan bila identitas calon berpotensi duplikat. Bila lolos, santri, relasi wali dan riwayat pendidikan dibuat dalam satu transaksi, lalu status PPDB menjadi **Diterima**.
8. Untuk penolakan pilih **Tolak** setelah pemeriksaan. Status final Diterima/Ditolak tidak dapat diedit sembarangan.
9. PPDB pada tahap ini merupakan **input petugas internal**, belum formulir pendaftaran umum di internet.

### B. Surat madrasah

1. Buka **Surat Madrasah → Tambah Data**.
2. Isi nomor surat unik, jenis surat, tanggal, perihal, tujuan dan isi.
3. Status awal **Draf**. Gunakan **Ubah** untuk koreksi dan **Cetak** untuk pratinjau draf.
4. Jika sudah disetujui sesuai prosedur madrasah, klik **Terbitkan**. Status menjadi **Terbit** dan waktu penerbitan dicatat.
5. Surat yang sudah terbit tidak boleh diedit. Jika ada revisi, buat surat baru dengan nomor yang berbeda dan simpan arsip keduanya.
6. Tombol Cetak membuka pratinjau cetak browser. Gunakan Print/Save as PDF jika membutuhkan PDF.

### C. Arsip

1. Buka **Arsip Administrasi → Tambah Data**.
2. Isi kode arsip unik, judul, kategori, tanggal dan keterangan. Pilih surat terkait jika ada.
3. Arsip mencatat metadata dan referensi surat internal; **belum menyediakan unggah berkas lampiran fisik/digital**. Jangan menganggap dokumen eksternal sudah tersimpan hanya karena arsipnya ada di daftar.
4. Gunakan Daftar Arsip untuk melacak register; simpan fisik/digital dokumen sumber sesuai kebijakan madrasah.

## Kontrol & batasan

- Semua modul menggunakan database app_diniyah. Sistem Rajaban, ERP, Store dan SIABUMDes tidak dimodifikasi.
- Mutasi API memerlukan sesi aktif serta pemeriksaan Origin/Fetch Metadata. Hak akses diterapkan pada backend.
- Nilai uang menggunakan rupiah bulat dan batas transaksi maksimal Rp1 triliun per transaksi.
- Setiap transaksi keuangan/pembayaran dan aksi administrasi ditelusuri melalui aktivitas_log.
- Peta akses: admin penuh; kepala madrasah baca keuangan dan kelola administrasi; bendahara tulis keuangan; operator administrasi; asatidz data pembelajaran sesuai penugasan; wali portal anaknya saja.
- Pengujian integrasi dilakukan pada salinan database dan transaksi ROLLBACK. Tidak boleh menambah santri, nilai, iuran ataupun kas contoh ke produksi.
- Backup sebelum rilis dan backup otomatis harian perlu tersedia. Jika ada data produksi yang belum diisi, halaman menunjukkan kondisi kosong, tidak mengarang data.

## Status ruang lingkup

Plan #6: buku kas/bank, akun, anggaran tahunan, anggaran kegiatan, iuran/pembayaran, bisyarah, dashboard.
Plan #7: portal wali personal baca-saja. Fitur unggah berkas, pesan wali–guru, dan pembayaran daring belum termasuk.
Plan #8: PPDB internal, surat dan metadata arsip. PPDB publik dan upload dokumen fisik belum termasuk.
