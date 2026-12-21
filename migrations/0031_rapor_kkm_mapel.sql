-- KKM khusus per mata pelajaran dan periode; tanpa override menggunakan KKM bawaan periode.
CREATE TABLE rapor_kkm_mapel (
  periode_id uuid NOT NULL REFERENCES ujian_periode(id) ON DELETE RESTRICT,
  mata_pelajaran_id uuid NOT NULL REFERENCES mata_pelajaran(id) ON DELETE RESTRICT,
  kkm numeric(5,2) NOT NULL CHECK(kkm BETWEEN 0 AND 100),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(periode_id,mata_pelajaran_id)
);

-- Ketentuan pengelola 21 Desember 2026, hanya untuk mapel dan periode yang dimaksud.
INSERT INTO rapor_kkm_mapel(periode_id,mata_pelajaran_id,kkm)
SELECT p.id,m.id,70 FROM ujian_periode p JOIN mata_pelajaran m ON m.jenjang_id=p.jenjang_id
WHERE p.id='ab6f8d18-1417-4e89-9ca4-17db135139f1' AND m.id='52c639ab-47d7-487d-945c-284f256ae0ff'
AND p.status<>'Dikunci'
AND NOT EXISTS(SELECT 1 FROM rapor_pengesahan r WHERE r.periode_id=p.id AND r.status='Disahkan');
