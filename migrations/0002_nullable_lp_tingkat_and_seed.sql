PRAGMA foreign_keys = OFF;

CREATE TABLE santri_new (
  id TEXT PRIMARY KEY,
  nama TEXT NOT NULL,
  jenis_kelamin TEXT CHECK (jenis_kelamin IS NULL OR jenis_kelamin IN ('L', 'P')),
  tingkat TEXT CHECK (tingkat IS NULL OR tingkat IN ('Juz ''Amma', 'Bin-Nazhri')),
  urutan INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

INSERT INTO santri_new (id, nama, jenis_kelamin, tingkat, urutan, created_at)
SELECT id, nama, jenis_kelamin, tingkat,
       ROW_NUMBER() OVER (ORDER BY nama COLLATE NOCASE, id),
       created_at
FROM santri;

DROP TABLE santri;
ALTER TABLE santri_new RENAME TO santri;

CREATE INDEX idx_santri_nama ON santri(nama);
CREATE INDEX idx_santri_urutan ON santri(urutan);

INSERT INTO santri (id, nama, jenis_kelamin, tingkat, urutan, created_at)
SELECT 'seed-01', 'M. Adi Dzakwan', NULL, NULL, COALESCE((SELECT MAX(urutan) FROM santri), 0) + 1, 1764000001
WHERE NOT EXISTS (SELECT 1 FROM santri WHERE id = 'seed-01');
INSERT INTO santri (id, nama, jenis_kelamin, tingkat, urutan, created_at)
SELECT 'seed-02', 'Fadhlan Khalifatul Hilmi', NULL, NULL, COALESCE((SELECT MAX(urutan) FROM santri), 0) + 1, 1764000002
WHERE NOT EXISTS (SELECT 1 FROM santri WHERE id = 'seed-02');
INSERT INTO santri (id, nama, jenis_kelamin, tingkat, urutan, created_at)
SELECT 'seed-03', 'Zesie Herdiani', NULL, NULL, COALESCE((SELECT MAX(urutan) FROM santri), 0) + 1, 1764000003
WHERE NOT EXISTS (SELECT 1 FROM santri WHERE id = 'seed-03');
INSERT INTO santri (id, nama, jenis_kelamin, tingkat, urutan, created_at)
SELECT 'seed-04', 'Zidan Nur Maulana', NULL, NULL, COALESCE((SELECT MAX(urutan) FROM santri), 0) + 1, 1764000004
WHERE NOT EXISTS (SELECT 1 FROM santri WHERE id = 'seed-04');
INSERT INTO santri (id, nama, jenis_kelamin, tingkat, urutan, created_at)
SELECT 'seed-05', 'M. Azzam Almunawwir', NULL, NULL, COALESCE((SELECT MAX(urutan) FROM santri), 0) + 1, 1764000005
WHERE NOT EXISTS (SELECT 1 FROM santri WHERE id = 'seed-05');
INSERT INTO santri (id, nama, jenis_kelamin, tingkat, urutan, created_at)
SELECT 'seed-06', 'Wardah Naylatul Muna', NULL, NULL, COALESCE((SELECT MAX(urutan) FROM santri), 0) + 1, 1764000006
WHERE NOT EXISTS (SELECT 1 FROM santri WHERE id = 'seed-06');
INSERT INTO santri (id, nama, jenis_kelamin, tingkat, urutan, created_at)
SELECT 'seed-07', 'Tasyah Safitri', NULL, NULL, COALESCE((SELECT MAX(urutan) FROM santri), 0) + 1, 1764000007
WHERE NOT EXISTS (SELECT 1 FROM santri WHERE id = 'seed-07');
INSERT INTO santri (id, nama, jenis_kelamin, tingkat, urutan, created_at)
SELECT 'seed-08', 'Davira Nasyahta Rasiqa', NULL, NULL, COALESCE((SELECT MAX(urutan) FROM santri), 0) + 1, 1764000008
WHERE NOT EXISTS (SELECT 1 FROM santri WHERE id = 'seed-08');
INSERT INTO santri (id, nama, jenis_kelamin, tingkat, urutan, created_at)
SELECT 'seed-09', 'Zahira Hasna Hulwah', NULL, NULL, COALESCE((SELECT MAX(urutan) FROM santri), 0) + 1, 1764000009
WHERE NOT EXISTS (SELECT 1 FROM santri WHERE id = 'seed-09');
INSERT INTO santri (id, nama, jenis_kelamin, tingkat, urutan, created_at)
SELECT 'seed-10', 'Jihan Nurfadilah', NULL, NULL, COALESCE((SELECT MAX(urutan) FROM santri), 0) + 1, 1764000010
WHERE NOT EXISTS (SELECT 1 FROM santri WHERE id = 'seed-10');
INSERT INTO santri (id, nama, jenis_kelamin, tingkat, urutan, created_at)
SELECT 'seed-11', 'Afika Sintia Sari', NULL, NULL, COALESCE((SELECT MAX(urutan) FROM santri), 0) + 1, 1764000011
WHERE NOT EXISTS (SELECT 1 FROM santri WHERE id = 'seed-11');
INSERT INTO santri (id, nama, jenis_kelamin, tingkat, urutan, created_at)
SELECT 'seed-12', 'Laila Wulandari', NULL, NULL, COALESCE((SELECT MAX(urutan) FROM santri), 0) + 1, 1764000012
WHERE NOT EXISTS (SELECT 1 FROM santri WHERE id = 'seed-12');
INSERT INTO santri (id, nama, jenis_kelamin, tingkat, urutan, created_at)
SELECT 'seed-13', 'Rizqina Nisa Ramadhani', NULL, NULL, COALESCE((SELECT MAX(urutan) FROM santri), 0) + 1, 1764000013
WHERE NOT EXISTS (SELECT 1 FROM santri WHERE id = 'seed-13');
INSERT INTO santri (id, nama, jenis_kelamin, tingkat, urutan, created_at)
SELECT 'seed-14', 'Muhammad Zulfa Akmal', NULL, NULL, COALESCE((SELECT MAX(urutan) FROM santri), 0) + 1, 1764000014
WHERE NOT EXISTS (SELECT 1 FROM santri WHERE id = 'seed-14');
INSERT INTO santri (id, nama, jenis_kelamin, tingkat, urutan, created_at)
SELECT 'seed-15', 'Beni Burhanuddin', NULL, NULL, COALESCE((SELECT MAX(urutan) FROM santri), 0) + 1, 1764000015
WHERE NOT EXISTS (SELECT 1 FROM santri WHERE id = 'seed-15');
INSERT INTO santri (id, nama, jenis_kelamin, tingkat, urutan, created_at)
SELECT 'seed-16', 'Rofiq Anwar', NULL, NULL, COALESCE((SELECT MAX(urutan) FROM santri), 0) + 1, 1764000016
WHERE NOT EXISTS (SELECT 1 FROM santri WHERE id = 'seed-16');
INSERT INTO santri (id, nama, jenis_kelamin, tingkat, urutan, created_at)
SELECT 'seed-17', 'Deris Anjar Saputra', NULL, NULL, COALESCE((SELECT MAX(urutan) FROM santri), 0) + 1, 1764000017
WHERE NOT EXISTS (SELECT 1 FROM santri WHERE id = 'seed-17');
INSERT INTO santri (id, nama, jenis_kelamin, tingkat, urutan, created_at)
SELECT 'seed-18', 'Rizqi Ramadan', NULL, NULL, COALESCE((SELECT MAX(urutan) FROM santri), 0) + 1, 1764000018
WHERE NOT EXISTS (SELECT 1 FROM santri WHERE id = 'seed-18');
INSERT INTO santri (id, nama, jenis_kelamin, tingkat, urutan, created_at)
SELECT 'seed-19', 'Naura Khadimatur Rahman', NULL, NULL, COALESCE((SELECT MAX(urutan) FROM santri), 0) + 1, 1764000019
WHERE NOT EXISTS (SELECT 1 FROM santri WHERE id = 'seed-19');
INSERT INTO santri (id, nama, jenis_kelamin, tingkat, urutan, created_at)
SELECT 'seed-20', 'Nazhira Khoerun Ni''mah', NULL, NULL, COALESCE((SELECT MAX(urutan) FROM santri), 0) + 1, 1764000020
WHERE NOT EXISTS (SELECT 1 FROM santri WHERE id = 'seed-20');
INSERT INTO santri (id, nama, jenis_kelamin, tingkat, urutan, created_at)
SELECT 'seed-21', 'Elvira Nata Faila', NULL, NULL, COALESCE((SELECT MAX(urutan) FROM santri), 0) + 1, 1764000021
WHERE NOT EXISTS (SELECT 1 FROM santri WHERE id = 'seed-21');
INSERT INTO santri (id, nama, jenis_kelamin, tingkat, urutan, created_at)
SELECT 'seed-22', 'Mubtadiatul Maelia', NULL, NULL, COALESCE((SELECT MAX(urutan) FROM santri), 0) + 1, 1764000022
WHERE NOT EXISTS (SELECT 1 FROM santri WHERE id = 'seed-22');
INSERT INTO santri (id, nama, jenis_kelamin, tingkat, urutan, created_at)
SELECT 'seed-23', 'Zakiyatul Mumbasithoh', NULL, NULL, COALESCE((SELECT MAX(urutan) FROM santri), 0) + 1, 1764000023
WHERE NOT EXISTS (SELECT 1 FROM santri WHERE id = 'seed-23');
INSERT INTO santri (id, nama, jenis_kelamin, tingkat, urutan, created_at)
SELECT 'seed-24', 'Naura Rahma Bilqisti', NULL, NULL, COALESCE((SELECT MAX(urutan) FROM santri), 0) + 1, 1764000024
WHERE NOT EXISTS (SELECT 1 FROM santri WHERE id = 'seed-24');
INSERT INTO santri (id, nama, jenis_kelamin, tingkat, urutan, created_at)
SELECT 'seed-25', 'Hanifah Eka Lestari', NULL, NULL, COALESCE((SELECT MAX(urutan) FROM santri), 0) + 1, 1764000025
WHERE NOT EXISTS (SELECT 1 FROM santri WHERE id = 'seed-25');
INSERT INTO santri (id, nama, jenis_kelamin, tingkat, urutan, created_at)
SELECT 'seed-26', 'Salma Anjar Safitri', NULL, NULL, COALESCE((SELECT MAX(urutan) FROM santri), 0) + 1, 1764000026
WHERE NOT EXISTS (SELECT 1 FROM santri WHERE id = 'seed-26');

PRAGMA foreign_keys = ON;
