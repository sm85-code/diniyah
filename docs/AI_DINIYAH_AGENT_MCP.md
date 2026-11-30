# AI Diniyah Agent — Koneksi privat ChatGPT

## Arsitektur
- Server MCP tetap https://diniyah.banihusen.web.id/mcp, terpisah dari AI Business Tools.
- OAuth 2.1 authorization code + PKCE S256, DCR untuk klien ChatGPT, token acak disimpan hanya sebagai SHA-256.
- Hanya pengguna admin utama Diniyah yang bisa mengizinkan koneksi; akun layanan ai-agent-service tidak bisa login untuk OAuth.
- Tool READ memerlukan scope `diniyah:read`; WRITE dan SENSITIVE_WRITE memerlukan `diniyah:write`.
- Aksi sensitif tetap memerlukan approval manual di /pengaturan/ai dan idempotency_key.
- API Key lama hanya untuk klien yang memang mendukung API Key, bukan portal koneksi ChatGPT.

## Pendaftaran di ChatGPT
1. Buka ChatGPT versi web > Plugins > + > Add custom MCP server.
2. URL: https://diniyah.banihusen.web.id/mcp, autentikasi OAuth, pendaftaran klien otomatis/DCR.
3. ChatGPT melakukan discovery melalui /.well-known/oauth-protected-resource dan /.well-known/oauth-authorization-server.
4. Saat diminta, login sebagai admin di situs Diniyah dan pilih "Izinkan koneksi privat".
5. Setelah App dibuat oleh ChatGPT, ambil App ID terverifikasi (asdk_app_...) dan tautkan melalui .app.json pada plugin **yang sudah ada**; jangan membuat plugin duplikat.
6. Uji tools/list, diniyah_baca dashboard, lalu panggilan WRITE di fixture/staging sebelum klaim operasi produksi.
   
**Penting:** Membuat paket Plugin Creator tidak otomatis membuat App ID atau mendaftarkan koneksi ke ChatGPT. Pendaftaran App berlangsung pada akun ChatGPT pemilik. Jangan menaruh token di GitHub, plugin.json, atau chat.

## Protokol
- Metadata sumber daya tersedia di /.well-known/oauth-protected-resource.
- Metadata penyedia OAuth tersedia di /.well-known/oauth-authorization-server.
- OAuth: /oauth/register, /oauth/authorize, /oauth/consent, /oauth/token, /oauth/revoke.
- Tidak ada data santri publik: tools/call menuntut token OAuth berwenang.
- Endpoint `initialize`, `tools/list`, `ping` tanpa data pribadi dipakai untuk penemuan klien. Ini bukan akses data.
