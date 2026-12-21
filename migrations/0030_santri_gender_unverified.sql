ALTER TABLE santri_master DROP CONSTRAINT santri_master_jenis_kelamin_check;
ALTER TABLE santri_master ADD CONSTRAINT santri_master_jenis_kelamin_check CHECK (jenis_kelamin IN ('L','P','Belum Terverifikasi'));
