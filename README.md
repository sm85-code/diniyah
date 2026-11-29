# Diniyah — PP Bani Husen Pangandaran

Aplikasi full-stack **Next.js 16 + PostgreSQL 18** dalam container Docker sendiri.

## Infrastruktur

- Repo: `sm85-code/diniyah`
- URL: `https://diniyah.banihusen.web.id`
- PostgreSQL: database `diniyah`, login khusus `diniyah_app` pada instance PostgreSQL server Gio yang sudah ada.
- Cookie: `diniyah_session`.
- Backend: Next.js Route Handlers `app/api/[...path]/route.ts`, server API di `lib/server-api.ts`.
- Migrasi skema otomatis saat container startup (`scripts/migrate.mjs`).

## Pengembangan

`npm install && npm run dev` dengan `DATABASE_URL` diarahkan ke **database Diniyah**, bukan database aplikasi lain.

## Admin pertama

Setelah deploy, buka `/setup`, isi username dan sandi baru serta **kode aktivasi Diniyah** (`DINIYAH_SETUP_KEY`, disimpan sebagai rahasia di server). Form setup ditutup otomatis ketika akun pertama berhasil dibuat. Jangan memasukkan rahasia ke git.

## Aturan awal

Menu Catatan Iuran (Khataman dan Non-Khataman), Anggaran & Belanja (placeholder, hanya pengguna login), Pengguna (admin), Masuk/Keluar. UI tabel dan aturan bisnis awal dipertahankan untuk diedit nanti. Database awal kosong, kecuali 50 baris slot kosong Non-Khataman; tidak ada data pribadi maupun pembayaran yang diimpor.

## Operasional

`APP_ORIGIN=https://diniyah.banihusen.web.id`, `DATABASE_URL` dan `DINIYAH_SETUP_KEY` ditetapkan melalui environment root-only saat deploy.
