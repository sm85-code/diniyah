-- Run against cloned QA database only. Transaction is rolled back.
\set ON_ERROR_STOP on
BEGIN;
DO $$
DECLARE
 actor text;
 year_id uuid;
 sem_id uuid;
 class_id uuid;
 first_child uuid;
 other_child uuid;
 wali1 uuid;
 wali2 uuid;
 guru uuid;
 kas uuid;
 pendapatan uuid;
 beban uuid;
 tagihan uuid;
 t1 uuid;
 t2 uuid;
 bis uuid;
 expense uuid;
 register_id uuid;
 letter_id uuid;
 pupil2 uuid;
 event_id uuid;
 event_budget uuid;
 n bigint;
BEGIN
 SELECT id INTO actor FROM users WHERE role='admin' AND active LIMIT 1;
 SELECT id INTO year_id FROM tahun_ajaran WHERE aktif LIMIT 1;
 SELECT id INTO sem_id FROM semester WHERE aktif LIMIT 1;
 SELECT id INTO class_id FROM kelas WHERE aktif AND jenjang_id='ula' ORDER BY urutan LIMIT 1;
 IF actor IS NULL OR year_id IS NULL OR sem_id IS NULL OR class_id IS NULL THEN RAISE EXCEPTION 'QA preconditions missing'; END IF;
 INSERT INTO santri_master(nama,nis,jenis_kelamin) VALUES('QA ANAK SATU','QA-TEST-01','L') RETURNING id INTO first_child;
 INSERT INTO santri_master(nama,nis,jenis_kelamin) VALUES('QA ANAK DUA','QA-TEST-02','P') RETURNING id INTO other_child;
 INSERT INTO wali_santri(nama,telepon) VALUES('QA WALI SATU','00000001') RETURNING id INTO wali1;
 INSERT INTO wali_santri(nama,telepon) VALUES('QA WALI DUA','00000002') RETURNING id INTO wali2;
 INSERT INTO santri_wali(santri_id,wali_id,hubungan,utama) VALUES(first_child,wali1,'Ayah',true),(other_child,wali2,'Ibu',true);
 SELECT count(*) INTO n FROM santri_wali WHERE wali_id=wali1 AND santri_id=other_child;
 IF n<>0 THEN RAISE EXCEPTION 'Guardian scope leak'; END IF;
 INSERT INTO asatidz(nama,aktif) VALUES('QA ASATIDZ',true) RETURNING id INTO guru;
 INSERT INTO keuangan_akun(kode,nama,jenis) VALUES('QA-KAS','QA KAS','Kas') RETURNING id INTO kas;
 INSERT INTO keuangan_akun(kode,nama,jenis) VALUES('QA-IUR','QA IURAN','Pendapatan') RETURNING id INTO pendapatan;
 INSERT INTO keuangan_akun(kode,nama,jenis) VALUES('QA-BSY','QA BISYARAH','Beban') RETURNING id INTO beban;
 INSERT INTO keuangan_anggaran(tahun_ajaran_id,akun_id,nilai) VALUES(year_id,pendapatan,3000000);
 INSERT INTO keuangan_anggaran(tahun_ajaran_id,akun_id,nilai) VALUES(year_id,beban,1500000);
 INSERT INTO keuangan_tagihan(santri_id,tahun_ajaran_id,nama,nominal,dibuat_oleh) VALUES(first_child,year_id,'QA Iuran Semester',250000,actor) RETURNING id INTO tagihan;
 INSERT INTO keuangan_transaksi(tanggal,nomor,uraian,jenis,akun_id,kas_id,tahun_ajaran_id,jumlah,dibuat_oleh)
 VALUES('2026-11-30','QA-T-001','Iuran 1','Masuk',pendapatan,kas,year_id,75000,actor) RETURNING id INTO t1;
 INSERT INTO keuangan_pembayaran(tagihan_id,transaksi_id) VALUES(tagihan,t1);
 INSERT INTO keuangan_transaksi(tanggal,nomor,uraian,jenis,akun_id,kas_id,tahun_ajaran_id,jumlah,dibuat_oleh)
 VALUES('2026-11-30','QA-T-002','Iuran 2','Masuk',pendapatan,kas,year_id,25000,actor) RETURNING id INTO t2;
 INSERT INTO keuangan_pembayaran(tagihan_id,transaksi_id) VALUES(tagihan,t2);
 SELECT sum(t.jumlah) INTO n FROM keuangan_pembayaran p JOIN keuangan_transaksi t ON t.id=p.transaksi_id WHERE p.tagihan_id=tagihan AND t.status='Aktif';
 IF n<>100000 THEN RAISE EXCEPTION 'Partial payment aggregation failed %',n; END IF;
 SELECT g.nominal-sum(t.jumlah) INTO n FROM keuangan_tagihan g JOIN keuangan_pembayaran p ON p.tagihan_id=g.id JOIN keuangan_transaksi t ON t.id=p.transaksi_id WHERE g.id=tagihan GROUP BY g.id;
 IF n<>150000 THEN RAISE EXCEPTION 'Outstanding amount incorrect %',n; END IF;
 BEGIN
  INSERT INTO keuangan_pembayaran(tagihan_id,transaksi_id) VALUES(tagihan,t1);
  RAISE EXCEPTION 'Expected unique payment transaction constraint';
 EXCEPTION WHEN unique_violation THEN NULL; END;
 BEGIN
  INSERT INTO keuangan_transaksi(tanggal,nomor,uraian,jenis,akun_id,kas_id,tahun_ajaran_id,jumlah,dibuat_oleh)
  VALUES('2026-11-30','QA-NEG','Negative','Masuk',pendapatan,kas,year_id,-5,actor);
  RAISE EXCEPTION 'Expected negative money rejection';
 EXCEPTION WHEN check_violation THEN NULL; END;
 INSERT INTO keuangan_bisyarah(asatidz_id,tahun_ajaran_id,bulan,nominal,dibuat_oleh) VALUES(guru,year_id,'2026-11',80000,actor) RETURNING id INTO bis;
 INSERT INTO keuangan_transaksi(tanggal,nomor,uraian,jenis,akun_id,kas_id,tahun_ajaran_id,jumlah,dibuat_oleh)
 VALUES('2026-11-30','QA-B-001','Bisyarah','Keluar',beban,kas,year_id,80000,actor) RETURNING id INTO expense;
 UPDATE keuangan_bisyarah SET status='Dibayar',transaksi_id=expense WHERE id=bis;
 INSERT INTO kalender_akademik(tahun_ajaran_id,judul,kategori,mulai,selesai) VALUES(year_id,'QA KEGIATAN','Kegiatan','2026-11-30','2026-11-30') RETURNING id INTO event_id;
 INSERT INTO keuangan_kegiatan(kalender_id,nilai,dibuat_oleh) VALUES(event_id,100000,actor) RETURNING id INTO event_budget;
 UPDATE keuangan_transaksi SET kegiatan_id=event_budget WHERE id=expense;
 SELECT sum(jumlah) INTO n FROM keuangan_transaksi WHERE kegiatan_id=event_budget AND status='Aktif' AND jenis='Keluar';
 IF n<>80000 THEN RAISE EXCEPTION 'Activity spending link invalid %',n; END IF;
 BEGIN
  UPDATE keuangan_bisyarah SET status='Dibayar',transaksi_id=NULL WHERE id=bis;
  RAISE EXCEPTION 'Expected paid bisyarah needs transaction';
 EXCEPTION WHEN check_violation THEN NULL; END;
 UPDATE keuangan_transaksi SET status='Batal',alasan_batal='Uji koreksi QA',dibatalkan_oleh=actor,dibatalkan_pada=now() WHERE id=t2;
 DELETE FROM keuangan_pembayaran WHERE transaksi_id=t2;
 SELECT sum(t.jumlah) INTO n FROM keuangan_pembayaran p JOIN keuangan_transaksi t ON t.id=p.transaksi_id WHERE p.tagihan_id=tagihan AND t.status='Aktif';
 IF n<>75000 THEN RAISE EXCEPTION 'Cancellation not reflected in receipts'; END IF;
 INSERT INTO administrasi_pendaftaran(nomor,nama,jenis_kelamin,nama_wali,jenjang_id,tahun_ajaran_id,dibuat_oleh)
 VALUES('QA-PPDB-1','CALON QA','L','WALI QA','ula',year_id,actor) RETURNING id INTO register_id;
 UPDATE administrasi_pendaftaran SET status='Diverifikasi' WHERE id=register_id;
 INSERT INTO santri_master(nama,jenis_kelamin) VALUES('CALON QA','L') RETURNING id INTO pupil2;
 INSERT INTO riwayat_pendidikan(santri_id,kelas_id,tahun_ajaran_id,status) VALUES(pupil2,class_id,year_id,'Aktif');
 UPDATE administrasi_pendaftaran SET status='Diterima',santri_id=pupil2 WHERE id=register_id;
 SELECT count(*) INTO n FROM administrasi_pendaftaran WHERE id=register_id AND status='Diterima' AND santri_id=pupil2;
 IF n<>1 THEN RAISE EXCEPTION 'PPDB conversion failed'; END IF;
 INSERT INTO administrasi_surat(nomor,jenis,tanggal,perihal,tujuan,isi,dibuat_oleh)
 VALUES('QA-SRT-1','Keterangan Aktif','2026-11-30','QA Test','QA Tujuan','Isi surat QA',actor) RETURNING id INTO letter_id;
 UPDATE administrasi_surat SET status='Terbit',diterbitkan=now() WHERE id=letter_id;
 INSERT INTO administrasi_arsip(kode,judul,kategori,tanggal,surat_id,dibuat_oleh)
 VALUES('QA-ARS-1','Surat QA','Surat Keluar','2026-11-30',letter_id,actor);
 BEGIN
  UPDATE administrasi_surat SET status='Terbit',diterbitkan=NULL WHERE id=letter_id;
  RAISE EXCEPTION 'Expected issued letter needs date';
 EXCEPTION WHEN check_violation THEN NULL; END;
 RAISE NOTICE 'QA PASS Plan 6-8: guardian scope, activity budgets, tuition partial payments, cancellation, bisyarah, PPDB conversion, letter issuance, archive';
END $$;
ROLLBACK;
