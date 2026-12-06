-- Exam scores are stored as whole numbers; PostgreSQL rounds on assignment.
ALTER TABLE penilaian_nilai ALTER COLUMN nilai TYPE numeric(3,0) USING round(nilai);
ALTER TABLE ujian_detail_koreksi ALTER COLUMN esai TYPE numeric(3,0) USING round(esai);
