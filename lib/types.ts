import type { KeteranganIuran } from "./iuran";
import type { JenisKelamin, Role, Tingkat } from "./validate";

export type SessionUser = {
  id: string;
  username: string;
  displayName: string;
  role: Role;
  jenjangId?: "ula"|"wustho"|null;
};

export type Cicilan = {
  id: string;
  tanggal: string;
  jumlah: number;
};

export type Santri = {
  id: string;
  nama: string;
  jenisKelamin: JenisKelamin | null;
  tingkat: Tingkat | null;
  bayar: number;
  sisa: number | null;
  keterangan: KeteranganIuran;
  cicilan: Cicilan[];
};

export type Pengguna = {
  id: string;
  username: string;
  displayName: string;
  role: Role;
  jenjangId?: "ula"|"wustho"|null;
  active: boolean;
};
