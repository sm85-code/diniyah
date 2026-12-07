-- A recorded NULL means explicitly not yet examined; no row means not entered.
ALTER TABLE penilaian_nilai ALTER COLUMN nilai DROP NOT NULL;
