# SOP publikasi hasil ujian

1. Admin menyiapkan periode, peserta, jadwal dan komponen dengan bobot resmi. Guru harus memiliki akun asatidz yang dipetakan dan jadwal pembelajaran aktif sesuai semester, kelas dan mapel.
2. Guru membuka Publikasi Hasil Ujian, memilih jadwal, memasukkan nilai resmi per komponen. Nilai kosong tidak disimpan sebagai nol. Koreksi ChatGPT harus divalidasi guru, cocokkan identitas dan kelas sebelum input manual. Tidak ada impor otomatis.
3. Admin/kepala memeriksa nilai akhir, memasukkan alasan, lalu verifikasi dan publikasi. Verifikasi ulang menonaktifkan snapshot publik sebelumnya sampai publikasi ulang. Publikasi tidak mengesahkan rapor.
4. Buat kode pribadi per peserta dan serahkan secara aman hanya kepada wali terkait setelah otorisasi. Rotasi membatalkan kode lama. Jangan simpan kode di catatan publik.
5. Wali membuka /hasil-ujian dan memasukkan kode. Tarik publikasi untuk menghentikan akses hasil terkait. Tidak ada daftar nama publik.
6. Migrasi 0021 additive. Backup database sebelum deploy; rollback aplikasi ke commit sebelumnya bila gagal, pertahankan tabel tambahan agar histori tidak hilang. Jangan hapus tabel tanpa pemeriksaan dan persetujuan.

Batasan implementasi awal: detail PG benar/salah/kosong, pratinjau snapshot dan riwayat UI masih perlu dilengkapi. Pengujian integrasi dengan fixture diperlukan sebelum merge.
