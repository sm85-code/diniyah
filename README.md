# Rajaban

Pencatatan iuran kegiatan **Peringatan Isra' Mi'raj Nabi Muhammad SAW, Haul Masyayikh, dan Khotmil Qur'an wal Kutub Pondok Pesantren Bani Husen Pangandaran**. Antarmuka berbahasa Indonesia. Aplikasi berjalan di Cloudflare Workers (paket gratis) dengan database D1. Tidak ada proses di VPS.

Halaman publik menampilkan menu **Catatan Iuran** dengan tab **Khataman** dan **Non-Khataman** (dua tabel terpisah). Menu **Anggaran & Belanja** masih bertuliskan "Segera hadir" dan hanya dapat diakses oleh pengguna yang login. Tautannya tersembunyi bagi publik dan jalur halaman statis dilindungi pemeriksaan sesi pada Cloudflare Worker. Non-Khataman memiliki 50 baris bernomor awal yang namanya kosong, tanpa kolom L/P atau Tingkat. Iurannya Rp50.000 per nama yang terisi, dilengkapi cicilan dan status pembayaran. Hak edit diatur secara terpisah untuk Bendahara Non-Khataman dan Admin.

## Tumpukan

Next.js (ekspor statis) dilayani sebagai aset Workers. API dan sesi ada di Worker kecil (`worker/index.ts`) yang memakai D1. OpenNext tidak dipakai: paket Workers Free membatasi CPU 10 ms per permintaan, dan runtime server Next.js biasanya melewati batas itu. Aset statis di paket gratis tidak dihitung sebagai permintaan Worker. Pratinjau lokal memakai Wrangler dan Miniflare.

## Peran

| Peran | Melihat | Mengubah |
| --- | --- | --- |
| Publik (tanpa masuk) | Tab Khataman | — |
| Admin | Semua data | Semua data, termasuk akun dan peran |
| Bendahara Khataman | Semua data | Data Khataman |
| Bendahara Non-Khataman | Semua data | Data Non-Khataman (belum ada isian) |

Kata sandi di-hash dengan PBKDF2-SHA256, 10.000 iterasi, dan garam acak per akun. Jumlah iterasi dipilih agar masuk masih muat di batas CPU 10 ms. Sesi berupa cookie `HttpOnly` + `SameSite=Lax`. Token sesi disimpan sebagai hash SHA-256. Tidak ada kata sandi di repositori.

Iuran laki-laki Rp 410.000, perempuan Rp 510.000. **Bayar** adalah jumlah cicilan. **Sisa** = iuran − Bayar. Tanpa cicilan: Belum Bayar. Ada cicilan dan sisa bukan 0: Sudah Mencicil. Sisa 0: Sudah Lunas. L/P dan Tingkat boleh kosong (opsi "— pilih —"). Jika L/P kosong, Sisa ditampilkan "—" dan Keterangan menjadi Belum Bayar bila belum ada cicilan, atau Sudah Mencicil bila sudah ada. Migrasi `0002` menanam 26 santri Khataman tanpa L/P, Tingkat, dan pembayaran. Admin dan Bendahara Khataman dapat mengubah nama, L/P, Tingkat, serta menghapus santri.

## Menjalankan lokal

Perlu Node.js 22.

```bash
npm ci
npm test
npm run build
npm run db:migrate:local
ADMIN_USERNAME=admin ADMIN_PASSWORD='ganti-dengan-sandi-panjang' ADMIN_DISPLAY_NAME='Admin' npm run seed:admin
npm run preview
```

Buka http://127.0.0.1:8787 . `npm run preview` menjalankan `wrangler dev` (Miniflare, D1 lokal). Perintah seed menolak jika sudah ada admin. Jangan menyimpan kata sandi di berkas repositori.

## Deploy

Lakukan berurutan. Zona DNS `banihusen.web.id` harus sudah berada di akun Cloudflare yang sama sebelum hostname dikaitkan.

### 1. Database D1

Nama `rajaban`, binding `DB`, `database_id` `57cc3e43-b915-41e8-8678-fa4e2d767a05` sudah tertulis di `wrangler.jsonc`.

### 2. Terapkan migrasi

```bash
npx wrangler d1 migrations apply rajaban --remote
```

Berkas migrasi, berurutan:

1. `migrations/0001_init.sql`
2. `migrations/0002_nullable_lp_tingkat_and_seed.sql`
3. `migrations/0003_non_khataman.sql`

Yang kedua juga menanam 26 santri Khataman. Migrasi ketiga menambah dua tabel Non-Khataman yang terpisah dan 50 baris kosong. **Migrasi ketiga harus diterapkan ke D1 remote sebelum deployment kode Non-Khataman.** Wrangler mencatat migrasi yang sudah jalan, jadi perintah ini aman diulang.

### 3. Secrets

Secret Worker opsional `RAJABAN_SERVICE_TOKENS`: objek JSON `{"nama-layanan": "token minimal 32 karakter"}`. Permintaan dengan `Authorization: Bearer <token>` yang cocok diperlakukan sebagai Admin bernama `service:<nama-layanan>` (dipakai AI Business Tools untuk ChatGPT); setiap tulis dicatat di log Worker dengan nama layanan itu. Tanpa secret ini, token bearer selalu ditolak.

Tidak ada token GitHub yang wajib. Deploy produksi memakai Cloudflare Workers Builds (integrasi Git), bukan `CLOUDFLARE_API_TOKEN`. Jangan menaruh kata sandi di repositori.

### 4. Deploy dengan Workers Builds

Perintah build: `npm run build`  
Perintah deploy: `npx wrangler deploy`

Nama Worker di `wrangler.jsonc` adalah `rajaban`. `npm run build` hanya membangun Next.js ke `out/`. `npx wrangler deploy` mengunggah Worker itu.

### 5. Admin pertama

Setelah migrasi dan deploy, buka `/setup` sekali. Formulir itu membuat Admin hanya selama tabel `users` kosong. Setelah ada pengguna, `/setup` mengalihkan ke halaman masuk. Untuk mesin lokal, alternatifnya tetap:

```bash
ADMIN_USERNAME=admin ADMIN_PASSWORD='sandi-yang-tidak-masuk-git' ADMIN_DISPLAY_NAME='Nama Admin' npm run seed:admin
```

### 5. Domain kustom `rajaban.banihusen.web.id`

`wrangler.jsonc` sudah berisi:

```jsonc
"routes": [
  { "pattern": "rajaban.banihusen.web.id", "custom_domain": true }
]
```

Saat deploy, Wrangler mengikat hostname itu dan membuat catatan DNS jika zona `banihusen.web.id` ada di akun yang sama. Tidak perlu langkah dasbor terpisah selama zona sudah aktif.

Jika deploy gagal karena zona belum ada, tambahkan zona `banihusen.web.id` ke akun, lalu deploy lagi. Untuk mencoba Worker tanpa domain dulu, hapus sementara blok `routes`, deploy, kembalikan blok itu, lalu deploy sekali lagi.

## GitHub Actions

`.github/workflows/ci.yml` menjalankan tes dan `npm run build` pada push dan pull request. `.github/workflows/deploy.yml` hanya lewat *workflow dispatch* dan tidak men-deploy; deploy produksi ada di Workers Builds.

## Pengembangan

```bash
npm test          # logika Sisa, Keterangan, rupiah, hash, dan validasi
npm run typecheck
npm run cf-typegen   # setelah mengubah wrangler.jsonc
```
