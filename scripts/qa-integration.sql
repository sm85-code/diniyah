-- Jalankan hanya pada database QA yang dikloning, bukan produksi.
-- Seluruh data contoh dibuat di dalam transaksi dan dibatalkan pada akhir file.
\set ON_ERROR_STOP on
BEGIN;
DO $$
DECLARE
 user_admin text;
 teacher_user text := 'qa-guru-20261130';
 year_id uuid;
 sem_id uuid;
 cls_id uuid;
 teacher_id uuid;
 student_id uuid;
 lesson_id uuid;
 subject_id uuid;
 period_id uuid;
 schedule_id uuid;
 participant_id uuid;
 component_id uuid;
 report_id uuid;
 n integer;
BEGIN
 SELECT id INTO user_admin FROM users WHERE role='admin' AND active LIMIT 1;
 IF user_admin IS NULL THEN RAISE EXCEPTION 'QA requires existing admin'; END IF;
 SELECT s.id,s.tahun_ajaran_id INTO sem_id,year_id FROM semester s WHERE s.aktif LIMIT 1;
 SELECT id INTO cls_id FROM kelas WHERE jenjang_id='ula' ORDER BY urutan LIMIT 1;
 IF sem_id IS NULL OR cls_id IS NULL THEN RAISE EXCEPTION 'QA requires semester and class'; END IF;

 INSERT INTO users(id,username,password_hash,display_name,role,created_at,active)
 VALUES(teacher_user,'qa-guru-test','unused-qa-only','GURU QA','asatidz',extract(epoch from now())::bigint,true);
 INSERT INTO asatidz(nama,aktif) VALUES('GURU QA',true) RETURNING id INTO teacher_id;
 INSERT INTO asatidz_akun(user_id,asatidz_id) VALUES(teacher_user,teacher_id);
 INSERT INTO asatidz_penugasan(asatidz_id,kelas_id,semester_id,wali_kelas,aktif)
 VALUES(teacher_id,cls_id,sem_id,true,true);
 INSERT INTO santri_master(nis,nama,jenis_kelamin) VALUES('QA-TEST-NIS','SANTRI QA','L') RETURNING id INTO student_id;
 INSERT INTO riwayat_pendidikan(santri_id,kelas_id,tahun_ajaran_id,status,tanggal_masuk)
 VALUES(student_id,cls_id,year_id,'Aktif','2026-07-15');
 INSERT INTO mata_pelajaran(kode,nama,jenjang_id) VALUES('QA-TEST-MAPEL','MAPEL QA','ula') RETURNING id INTO subject_id;
 INSERT INTO jadwal_pelajaran(kelas_id,mata_pelajaran_id,asatidz_id,semester_id,hari,mulai,selesai)
 VALUES(cls_id,subject_id,teacher_id,sem_id,1,'08:00','09:00') RETURNING id INTO lesson_id;

 INSERT INTO presensi_harian(santri_id,kelas_id,semester_id,tanggal,status,dicatat_oleh)
 VALUES(student_id,cls_id,sem_id,'2026-11-30','Hadir',user_admin);
 INSERT INTO presensi_harian(santri_id,kelas_id,semester_id,tanggal,status,dicatat_oleh)
 VALUES(student_id,cls_id,sem_id,'2026-11-30','Sakit',user_admin)
 ON CONFLICT(santri_id,kelas_id,semester_id,tanggal) DO UPDATE SET status=excluded.status;
 SELECT count(*) INTO n FROM presensi_harian WHERE santri_id=student_id AND kelas_id=cls_id AND tanggal='2026-11-30';
 IF n<>1 THEN RAISE EXCEPTION 'Daily attendance idempotence failed'; END IF;
 INSERT INTO jurnal_pembelajaran(jadwal_id,tanggal,topik,dicatat_oleh)
 VALUES(lesson_id,'2026-11-30','TOPIK QA',teacher_user);
 INSERT INTO capaian_santri(santri_id,kelas_id,semester_id,tanggal,bidang,target,capaian,perkembangan,dicatat_oleh)
 VALUES(student_id,cls_id,sem_id,'2026-11-30','Hafalan','TARGET QA','CAPAIAN QA','Proses',teacher_user);
 INSERT INTO catatan_kesiswaan(santri_id,kelas_id,semester_id,tanggal,kategori,uraian,dicatat_oleh)
 VALUES(student_id,cls_id,sem_id,'2026-11-30','Prestasi','HASIL QA',teacher_user);
 SELECT count(*) INTO n FROM capaian_santri WHERE santri_id=student_id;
 IF n<>1 THEN RAISE EXCEPTION 'Learning outcome not persisted'; END IF;

 BEGIN
  INSERT INTO jurnal_pembelajaran(jadwal_id,tanggal,topik,dicatat_oleh)
  VALUES(lesson_id,'2026-11-30','DUPLICATE',teacher_user);
  RAISE EXCEPTION 'Expected unique constraint on journal';
 EXCEPTION WHEN unique_violation THEN NULL; END;

 INSERT INTO ujian_periode(nama,tahun_ajaran_id,semester_id,jenjang_id,mulai,selesai)
 VALUES('QA UJIAN',year_id,sem_id,'ula','2026-11-30','2026-12-04') RETURNING id INTO period_id;
 INSERT INTO ujian_jadwal(periode_id,kelas_id,mata_pelajaran_id,tanggal,mulai,selesai)
 VALUES(period_id,cls_id,subject_id,'2026-11-30','09:00','10:00') RETURNING id INTO schedule_id;
 INSERT INTO ujian_peserta(periode_id,santri_id,kelas_id,nomor)
 VALUES(period_id,student_id,cls_id,'QA-001') RETURNING id INTO participant_id;
 INSERT INTO ujian_absensi(jadwal_id,peserta_id,status) VALUES(schedule_id,participant_id,'Hadir');
 INSERT INTO penilaian_komponen(periode_id,nama,bobot) VALUES(period_id,'Ujian',100) RETURNING id INTO component_id;
 INSERT INTO penilaian_nilai(periode_id,peserta_id,mata_pelajaran_id,komponen_id,nilai)
 VALUES(period_id,participant_id,subject_id,component_id,80);
 INSERT INTO rapor_catatan(periode_id,peserta_id,keputusan) VALUES(period_id,participant_id,'Naik Kelas');
 INSERT INTO rapor_pengesahan(periode_id,peserta_id,snapshot,nilai_akhir,disahkan_oleh)
 VALUES(period_id,participant_id,'{"testing":true}'::jsonb,80,user_admin) RETURNING id INTO report_id;
 BEGIN
  INSERT INTO rapor_pengesahan(periode_id,peserta_id,snapshot,nilai_akhir,disahkan_oleh)
  VALUES(period_id,participant_id,'{"testing":true}'::jsonb,80,user_admin);
  RAISE EXCEPTION 'Expected unique approved report';
 EXCEPTION WHEN unique_violation THEN NULL; END;
 BEGIN
  INSERT INTO penilaian_nilai(periode_id,peserta_id,mata_pelajaran_id,komponen_id,nilai)
  VALUES(period_id,participant_id,subject_id,component_id,101);
  RAISE EXCEPTION 'Expected invalid grade rejection';
 EXCEPTION WHEN check_violation THEN NULL; END;
 INSERT INTO ujian_berita_acara(jadwal_id,ruang_id,dibuat_oleh) VALUES(schedule_id,NULL,user_admin);
 BEGIN
  INSERT INTO ujian_berita_acara(jadwal_id,ruang_id,dibuat_oleh) VALUES(schedule_id,NULL,user_admin);
  RAISE EXCEPTION 'Expected one roomless minutes per schedule';
 EXCEPTION WHEN unique_violation THEN NULL; END;
 RAISE NOTICE 'QA PASS: role mapping, class assignment, daily attendance, journal, progress, guidance, exam, grades, report and constraints';
END $$;
ROLLBACK;
