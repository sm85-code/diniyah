"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { ApiError, api } from "@/lib/api";
import { hitungIuran } from "@/lib/iuran";
import type { Santri } from "@/lib/types";
import { formatNominalInput, formatRupiah, formatTanggal } from "@/lib/uang";
import { JENIS_KELAMIN_OPTIONS, TINGKAT_OPTIONS, canEditKhataman, parseJumlah, parseTanggal, uppercaseNama, type JenisKelamin, type Tingkat } from "@/lib/validate";
import { Dialog } from "./Dialog";
import { NonKhatamanBoard } from "./NonKhatamanBoard";
import { Icon } from "./Icons";
import { useAuth, useConfirm, useToast } from "./Providers";

type SortKey = "nama" | "jenisKelamin" | "tingkat" | "bayar" | "sisa" | "keterangan";
type Tab = "khataman" | "non";

export function KhatamanBoard() {
  const { user } = useAuth();
  const notify = useToast();
  const confirm = useConfirm();
  const canEdit = canEditKhataman(user?.role);
  const [tab, setTab] = useState<Tab>("khataman");
  const [items, setItems] = useState<Santri[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [sort, setSort] = useState<{ key: SortKey | null; desc: boolean }>({ key: null, desc: false });
  const [santriForm, setSantriForm] = useState<Santri | "new" | null>(null);
  const [cicilanId, setCicilanId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError("");
    try {
      const data = await api<{ items: Santri[] }>("/api/santri");
      setItems(data.items);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Gagal memuat data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const rows = useMemo(() => {
    const copy = [...items];
    const key = sort.key;
    if (!key) return copy;
    copy.sort((a, b) => {
      const dir = sort.desc ? -1 : 1;
      if (key === "bayar" || key === "sisa") {
        const left = a[key] ?? Number.POSITIVE_INFINITY;
        const right = b[key] ?? Number.POSITIVE_INFINITY;
        return (left - right) * dir;
      }
      return (a[key] ?? "").localeCompare(b[key] ?? "", "id") * dir;
    });
    return copy;
  }, [items, sort]);

  const totals = useMemo(() => {
    const known = rows.map((row) => row.sisa).filter((value): value is number => value != null);
    return {
      bayar: rows.reduce((sum, row) => sum + row.bayar, 0),
      sisa: known.length ? known.reduce((sum, value) => sum + value, 0) : null,
    };
  }, [rows]);

  function toggleSort(key: SortKey) {
    setSort((current) => ({ key, desc: current.key === key ? !current.desc : false }));
  }

  async function removeSantri(row: Santri) {
    const ok = await confirm({
      title: "Hapus santri?",
      description: `Hapus ${row.nama}? Cicilan yang tercatat ikut terhapus.`,
      confirmLabel: "Hapus",
      destructive: true,
    });
    if (!ok) return;
    try {
      await api(`/api/santri/${row.id}`, { method: "DELETE" });
      notify("Santri berhasil dihapus");
      await load();
    } catch (caught) {
      notify(caught instanceof Error ? caught.message : "Gagal menghapus.");
    }
  }

  const cicilan = rows.find((row) => row.id === cicilanId) ?? null;
  const columns = canEdit ? 8 : 7;

  return (
    <div className="page">
      <div className="tab-strip" role="tablist" aria-label="Data Santri">
        <button type="button" className="tab" role="tab" aria-selected={tab === "khataman"} onClick={() => setTab("khataman")}>Khataman</button>
        <button type="button" className="tab" role="tab" aria-selected={tab === "non"} onClick={() => setTab("non")}>Non-Khataman</button>
      </div>
      {tab === "non" ? (
        <section role="tabpanel" aria-label="Non-Khataman"><NonKhatamanBoard /></section>
      ) : (
        <section role="tabpanel" aria-label="Khataman">
          {canEdit ? (
            <div className="table-toolbar">
              <button type="button" className="btn sm" onClick={() => setSantriForm("new")}><Icon name="plus" />Tambah Santri</button>
            </div>
          ) : null}
          {error ? (
            <div className="alert" role="alert">
              <p>{error}</p>
              <button type="button" className="btn outline sm" onClick={() => void load()}><Icon name="refresh" />Muat ulang</button>
            </div>
          ) : null}
          {loading ? <p>Memuat data...</p> : (
            <>
              <div className="card">
                <div className="table-shell" role="region" aria-label="Catatan Pembayaran Iuran Kegiatan" tabIndex={0}>
                  <table className="data">
                    <caption className="sr-only">Catatan Pembayaran Iuran Kegiatan</caption>
                    <thead>
                      <tr>
                        <th className="sticky-no">No.</th>
                        <SortHead label="Nama" sortKey="nama" sort={sort} onSort={toggleSort} className="sticky-nama" />
                        <SortHead label="L/P" sortKey="jenisKelamin" sort={sort} onSort={toggleSort} />
                        <SortHead label="Tingkat" sortKey="tingkat" sort={sort} onSort={toggleSort} />
                        <SortHead label="Bayar" sortKey="bayar" sort={sort} onSort={toggleSort} align="right" />
                        <SortHead label="Sisa" sortKey="sisa" sort={sort} onSort={toggleSort} align="right" />
                        <SortHead label="Keterangan" sortKey="keterangan" sort={sort} onSort={toggleSort} />
                        {canEdit ? <th>Aksi</th> : null}
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row, index) => (
                        <tr key={row.id}>
                          <td className="sticky-no num">{index + 1}</td>
                          <td className="sticky-nama nama">{uppercaseNama(row.nama)}</td>
                          <td>{row.jenisKelamin ?? "—"}</td>
                          <td>{row.tingkat ?? "—"}</td>
                          <td className="num">
                            {canEdit ? (
                              <button type="button" className="pay-btn" aria-label={`Input cicilan ${row.nama}`} onClick={() => setCicilanId(row.id)}>
                                <Icon name="coin" />{formatRupiah(row.bayar)}
                              </button>
                            ) : formatRupiah(row.bayar)}
                          </td>
                          <td className="num">{row.sisa == null ? "—" : formatRupiah(row.sisa)}</td>
                          <td><span className={badgeClass(row.keterangan)}>{row.keterangan}</span></td>
                          {canEdit ? (
                            <td>
                              <div className="actions">
                                <button type="button" className="icon-btn" title="Ubah" aria-label={`Ubah ${row.nama}`} onClick={() => setSantriForm(row)}><Icon name="pencil" /></button>
                                <button type="button" className="icon-btn danger" title="Hapus" aria-label={`Hapus ${row.nama}`} onClick={() => void removeSantri(row)}><Icon name="trash" /></button>
                              </div>
                            </td>
                          ) : null}
                        </tr>
                      ))}
                      {!rows.length ? (
                        <tr>
                          <td className="empty" colSpan={columns}>
                            {canEdit ? "Belum ada santri. Gunakan Tambah Santri untuk mulai." : "Belum ada data santri."}
                          </td>
                        </tr>
                      ) : null}
                    </tbody>
                    {rows.length ? (
                      <tfoot>
                        <tr>
                          <td className="sticky-no" />
                          <td className="sticky-nama">TOTAL</td>
                          <td />
                          <td />
                          <td className="num">{formatRupiah(totals.bayar)}</td>
                          <td className="num">{totals.sisa == null ? "—" : formatRupiah(totals.sisa)}</td>
                          <td />
                          {canEdit ? <td /> : null}
                        </tr>
                      </tfoot>
                    ) : null}
                  </table>
                </div>
              </div>
            </>
          )}
        </section>
      )}
      {santriForm ? (
        <SantriDialog
          santri={santriForm === "new" ? null : santriForm}
          onClose={() => setSantriForm(null)}
          onSaved={async (message) => {
            setSantriForm(null);
            notify(message);
            await load();
          }}
        />
      ) : null}
      {cicilan ? (
        <CicilanDialog
          santri={cicilan}
          onClose={() => setCicilanId(null)}
          onSaved={async (message) => {
            setCicilanId(null);
            notify(message);
            void load();
          }}
        />
      ) : null}
    </div>
  );
}

function SortHead({
  label,
  sortKey,
  sort,
  onSort,
  className,
  align,
}: {
  label: string;
  sortKey: SortKey;
  sort: { key: SortKey | null; desc: boolean };
  onSort: (key: SortKey) => void;
  className?: string;
  align?: "right";
}) {
  const active = sort.key === sortKey;
  return (
    <th className={`${className ?? ""} ${align === "right" ? "num" : ""}`.trim()} aria-sort={active ? (sort.desc ? "descending" : "ascending") : "none"}>
      <button type="button" className="sort-btn" onClick={() => onSort(sortKey)}>
        {label} <span aria-hidden="true">{active ? (sort.desc ? "↓" : "↑") : "↕"}</span>
      </button>
    </th>
  );
}

function badgeClass(keterangan: Santri["keterangan"]): string {
  if (keterangan === "Sudah Lunas") return "badge badge-lunas";
  if (keterangan === "Sudah Mencicil") return "badge badge-cicil";
  return "badge badge-belum";
}

function SantriDialog({
  santri,
  onClose,
  onSaved,
}: {
  santri: Santri | null;
  onClose: () => void;
  onSaved: (message: string) => Promise<void>;
}) {
  const confirm = useConfirm();
  const [nama, setNama] = useState(santri?.nama ?? "");
  const [jenisKelamin, setJenisKelamin] = useState<JenisKelamin | "">(santri?.jenisKelamin ?? "");
  const [tingkat, setTingkat] = useState<Tingkat | "">(santri?.tingkat ?? "");
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function close() {
    if (saving) return;
    if (dirty) {
      const ok = await confirm({
        title: "Batalkan perubahan?",
        description: "Isian yang belum disimpan akan hilang.",
        confirmLabel: "Buang perubahan",
        cancelLabel: "Lanjutkan mengisi",
      });
      if (!ok) return;
    }
    onClose();
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (saving || !nama.trim()) return;
    setSaving(true);
    setError("");
    try {
      const payload = { nama: nama.trim(), jenisKelamin, tingkat };
      if (santri) await api(`/api/santri/${santri.id}`, { method: "PATCH", body: JSON.stringify(payload) });
      else await api("/api/santri", { method: "POST", body: JSON.stringify(payload) });
      await onSaved("Data santri berhasil disimpan");
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Gagal menyimpan.");
      setSaving(false);
    }
  }

  return (
    <Dialog title={santri ? "Ubah Santri" : "Tambah Santri"} onClose={() => void close()}>
      <form className="form-grid" onSubmit={(event) => void save(event)} onChange={() => setDirty(true)}>
        {error ? <p className="alert" role="alert">{error}</p> : null}
        <label htmlFor="santri-nama">Nama
          <input id="santri-nama" required maxLength={120} value={nama} onChange={(event) => setNama(uppercaseNama(event.target.value))} autoFocus />
        </label>
        <label htmlFor="santri-lp">L/P
          <select id="santri-lp" value={jenisKelamin} onChange={(event) => setJenisKelamin(event.target.value as JenisKelamin | "")}>
            <option value="">— pilih —</option>
            {JENIS_KELAMIN_OPTIONS.map((option) => <option key={option} value={option}>{option}</option>)}
          </select>
        </label>
        <label htmlFor="santri-tingkat">Tingkat
          <select id="santri-tingkat" value={tingkat} onChange={(event) => setTingkat(event.target.value as Tingkat | "")}>
            <option value="">— pilih —</option>
            {TINGKAT_OPTIONS.map((option) => <option key={option} value={option}>{option}</option>)}
          </select>
        </label>
        <div className="dialog-actions">
          <button type="button" className="btn outline" onClick={() => void close()} disabled={saving}>Batal</button>
          <button type="submit" className="btn" disabled={saving || !nama.trim()}><Icon name="check" />{saving ? "Menyimpan..." : "Simpan"}</button>
        </div>
      </form>
    </Dialog>
  );
}

function CicilanDialog({
  santri,
  onClose,
  onSaved,
}: {
  santri: Santri;
  onClose: () => void;
  onSaved: (message: string) => Promise<void>;
}) {
  const confirm = useConfirm();
  const [selected, setSelected] = useState<string | null>(null);
  const [tanggal, setTanggal] = useState(today());
  const [jumlah, setJumlah] = useState("");
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const hasil = hitungIuran(santri.jenisKelamin, santri.cicilan.map((item) => item.jumlah));

  function pilih(id: string) {
    const item = santri.cicilan.find((row) => row.id === id);
    if (!item) return;
    setSelected(id);
    setTanggal(item.tanggal);
    setJumlah(formatNominalInput(String(item.jumlah)));
    setError("");
    setDirty(false);
  }

  function baru() {
    setSelected(null);
    setTanggal(today());
    setJumlah("");
    setError("");
    setDirty(false);
  }

  async function close() {
    if (saving) return;
    if (dirty) {
      const ok = await confirm({
        title: "Batalkan perubahan?",
        description: "Isian yang belum disimpan akan hilang.",
        confirmLabel: "Buang perubahan",
        cancelLabel: "Lanjutkan mengisi",
      });
      if (!ok) return;
    }
    onClose();
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    const tanggalValid = parseTanggal(tanggal);
    const jumlahValid = parseJumlah(jumlah);
    if (!tanggalValid || jumlahValid == null) {
      setError("Isi tanggal transaksi dan jumlah setoran lebih dari nol.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const payload = { tanggal: tanggalValid, jumlah: jumlahValid };
      if (selected) {
        await api(`/api/cicilan/${selected}`, { method: "PATCH", body: JSON.stringify(payload) });
        await onSaved("Cicilan berhasil disimpan");
      } else {
        await api(`/api/santri/${santri.id}/cicilan`, { method: "POST", body: JSON.stringify(payload) });
        await onSaved("Cicilan berhasil disimpan");
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Gagal menyimpan.");
    } finally {
      setSaving(false);
    }
  }

  async function hapus() {
    if (!selected || saving) return;
    const ok = await confirm({
      title: "Hapus cicilan?",
      description: `${santri.nama} — ${formatTanggal(tanggal)} — ${formatRupiah(parseJumlah(jumlah) ?? 0)}.`,
      confirmLabel: "Hapus",
      destructive: true,
    });
    if (!ok) return;
    setSaving(true);
    setError("");
    try {
      await api(`/api/cicilan/${selected}`, { method: "DELETE" });
      await onSaved("Cicilan berhasil dihapus");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Gagal menghapus.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog title={`${santri.nama} — Cicilan Iuran`} onClose={() => void close()}>
      <p className="summary-line">
        Bayar <strong>{formatRupiah(hasil.bayar)}</strong> · Sisa <strong>{hasil.sisa == null ? "—" : formatRupiah(hasil.sisa)}</strong> · {hasil.keterangan}
      </p>
      {santri.cicilan.length ? (
        <ul className="cicilan-list">
          {santri.cicilan.map((item) => (
            <li key={item.id}>
              <button type="button" aria-current={selected === item.id} onClick={() => pilih(item.id)}>
                <span>{formatTanggal(item.tanggal)}</span>
                <span>{formatRupiah(item.jumlah)}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : <p className="hint">Belum ada cicilan.</p>}
      {selected ? <button type="button" className="btn outline sm" onClick={baru}>Catat cicilan baru</button> : null}
      <form className="form-grid" onSubmit={(event) => void save(event)} onChange={() => setDirty(true)}>
        {error ? <p className="alert" role="alert">{error}</p> : null}
        <label htmlFor="cicilan-tanggal">Tanggal Transaksi
          <input id="cicilan-tanggal" type="date" required value={tanggal} onChange={(event) => setTanggal(event.target.value)} disabled={saving} />
        </label>
        <label htmlFor="cicilan-jumlah">Jumlah Setoran (Rp)
          <input id="cicilan-jumlah" inputMode="numeric" required value={jumlah} onChange={(event) => setJumlah(formatNominalInput(event.target.value))} placeholder="Input jumlah setoran" disabled={saving} />
        </label>
        <div className="dialog-actions">
          <button type="submit" className="btn" disabled={saving}><Icon name="check" />{saving ? "Memproses..." : "Simpan"}</button>
          <button type="button" className="btn danger" disabled={saving || !selected} onClick={() => void hapus()}><Icon name="trash" />Hapus</button>
          <button type="button" className="btn outline" disabled={saving} onClick={() => void close()}>Batal</button>
        </div>
      </form>
    </Dialog>
  );
}

function today(): string {
  const date = new Date();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

