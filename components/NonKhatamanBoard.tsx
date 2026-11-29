"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { api } from "@/lib/api";
import { hitungNonKhataman } from "@/lib/non-khataman";
import type { Cicilan } from "@/lib/types";
import { formatNominalInput, formatRupiah, formatTanggal } from "@/lib/uang";
import { parseJumlah, parseTanggal, uppercaseNama } from "@/lib/validate";
import { Dialog } from "./Dialog";
import { Icon } from "./Icons";
import { useAuth, useConfirm, useToast } from "./Providers";

type NonSantri = {
  id: string;
  urutan: number;
  nama: string | null;
  bayar: number;
  sisa: number | null;
  keterangan: "Belum Bayar" | "Sudah Mencicil" | "Sudah Lunas";
  cicilan: Cicilan[];
};
type SortKey = "nama" | "bayar" | "sisa" | "keterangan";

export function NonKhatamanBoard() {
  const { user } = useAuth();
  const notify = useToast();
  const confirm = useConfirm();
  const canEdit = user?.role === "admin" || user?.role === "bendahara_non_khataman";
  const [items, setItems] = useState<NonSantri[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [sort, setSort] = useState<{ key: SortKey | null; desc: boolean }>({ key: null, desc: false });
  const [editRow, setEditRow] = useState<NonSantri | null>(null);
  const [cicilanRow, setCicilanRow] = useState<NonSantri | null>(null);

  const load = useCallback(async () => {
    setError("");
    try {
      const data = await api<{ items: NonSantri[] }>("/api/non-khataman");
      setItems(data.items);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Gagal memuat data Non-Khataman.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const rows = useMemo(() => {
    const copy = [...items];
    if (sort.key) {
      const key = sort.key;
      const multiplier = sort.desc ? -1 : 1;
      copy.sort((a, b) => {
        if (key === "bayar" || key === "sisa") return ((a[key] ?? Infinity) - (b[key] ?? Infinity)) * multiplier;
        return (a[key] ?? "").localeCompare(b[key] ?? "", "id") * multiplier;
      });
    }
    return copy;
  }, [items, sort]);
  const registered = items.filter((row) => Boolean(row.nama));
  const totalBayar = registered.reduce((sum, row) => sum + row.bayar, 0);
  const totalSisa = registered.reduce((sum, row) => sum + (row.sisa ?? 0), 0);
  function toggleSort(key: SortKey) {
    setSort((old) => ({ key, desc: old.key === key ? !old.desc : false }));
  }
  async function saveNama(row: NonSantri, nama: string) {
    await api(`/api/non-khataman/${row.id}`, { method: "PATCH", body: JSON.stringify({ nama }) });
    setEditRow(null);
    notify("Nama santri berhasil disimpan");
    await load();
  }
  async function clearNama(row: NonSantri) {
    const ok = await confirm({
      title: "Kosongkan baris?",
      description: `Kosongkan baris nomor ${row.urutan} (${row.nama})? Seluruh cicilannya juga akan dihapus.`,
      confirmLabel: "Kosongkan",
      destructive: true,
    });
    if (!ok) return;
    try {
      await api(`/api/non-khataman/${row.id}`, { method: "DELETE" });
      notify("Baris dikosongkan");
      await load();
    } catch (caught) { notify(caught instanceof Error ? caught.message : "Gagal mengosongkan."); }
  }
  async function addRow() {
    try {
      await api("/api/non-khataman", { method: "POST" });
      notify("Baris baru ditambahkan");
      await load();
    } catch (caught) { notify(caught instanceof Error ? caught.message : "Gagal menambah baris."); }
  }

  return (
    <>
      {canEdit ? <div className="table-toolbar"><button className="btn sm" type="button" onClick={() => void addRow()}><Icon name="plus" />Tambah Baris</button></div> : null}
      {error ? <div className="alert" role="alert"><p>{error}</p><button type="button" className="btn outline sm" onClick={() => void load()}><Icon name="refresh" />Muat ulang</button></div> : null}
      {loading ? <p>Memuat data...</p> : (
        <>
          <div className="card">
            <div className="table-shell" role="region" aria-label="Catatan pembayaran Non-Khataman" tabIndex={0}>
              <table className="data">
                <caption className="sr-only">Catatan pembayaran iuran santri Non-Khataman</caption>
                <thead>
                  <tr>
                    <th className="sticky-no">No.</th>
                    <th className="sticky-nama" aria-sort={sort.key === "nama" ? sort.desc ? "descending" : "ascending" : "none"}>
                      <button className="sort-btn" type="button" onClick={() => toggleSort("nama")}>Nama ↕</button>
                    </th>
                    {(["bayar", "sisa", "keterangan"] as const).map((key) => (
                      <th key={key} className={key === "keterangan" ? "" : "num"} aria-sort={sort.key === key ? sort.desc ? "descending" : "ascending" : "none"}>
                        <button className="sort-btn" type="button" onClick={() => toggleSort(key)}>
                          {key === "bayar" ? "Bayar" : key === "sisa" ? "Sisa" : "Keterangan"} ↕
                        </button>
                      </th>
                    ))}
                    {canEdit ? <th>Aksi</th> : null}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.id}>
                      <td className="sticky-no num">{row.urutan}</td>
                      <td className="sticky-nama nama">{row.nama ? uppercaseNama(row.nama) : "—"}</td>
                      <td className="num">{canEdit && row.nama ? (
                        <button type="button" className="pay-btn" aria-label={`Input cicilan ${row.nama}`} onClick={() => setCicilanRow(row)}>
                          <Icon name="coin" />{formatRupiah(row.bayar)}
                        </button>
                      ) : row.nama ? formatRupiah(row.bayar) : "—"}</td>
                      <td className="num">{row.sisa == null ? "—" : formatRupiah(row.sisa)}</td>
                      <td>{row.nama ? <span className={row.keterangan === "Sudah Lunas" ? "badge badge-lunas" : row.keterangan === "Sudah Mencicil" ? "badge badge-cicil" : "badge badge-belum"}>{row.keterangan}</span> : "—"}</td>
                      {canEdit ? <td><div className="actions">
                        <button type="button" className="icon-btn" title="Isi / ubah nama" aria-label={`Ubah baris ${row.urutan}`} onClick={() => setEditRow(row)}><Icon name="pencil" /></button>
                        <button type="button" disabled={!row.nama} className="icon-btn danger" title="Kosongkan baris" aria-label={`Kosongkan baris ${row.urutan}`} onClick={() => void clearNama(row)}><Icon name="trash" /></button>
                      </div></td> : null}
                    </tr>
                  ))}
                </tbody>
                <tfoot><tr>
                  <td className="sticky-no" />
                  <td className="sticky-nama">TOTAL</td>
                  <td className="num">{formatRupiah(totalBayar)}</td>
                  <td className="num">{formatRupiah(totalSisa)}</td>
                  <td />
                  {canEdit ? <td /> : null}
                </tr></tfoot>
              </table>
            </div>
          </div>
        </>
      )}
      {editRow ? <NamaDialog row={editRow} onClose={() => setEditRow(null)} onSave={saveNama} /> : null}
      {cicilanRow ? <NonCicilanDialog row={cicilanRow} onClose={() => setCicilanRow(null)} onSaved={async (message) => { setCicilanRow(null); notify(message); void load(); }} /> : null}
    </>
  );
}

function NamaDialog({ row, onClose, onSave }: { row: NonSantri; onClose: () => void; onSave: (row: NonSantri, nama: string) => Promise<void> }) {
  const [nama, setNama] = useState(row.nama ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!nama.trim() || saving) return;
    setSaving(true);
    try { await onSave(row, nama.trim()); }
    catch (caught) { setError(caught instanceof Error ? caught.message : "Gagal menyimpan."); setSaving(false); }
  }
  return <Dialog title={`Nama Santri — Baris ${row.urutan}`} onClose={onClose}>
    <form className="form-grid" onSubmit={(event) => void submit(event)}>
      {error ? <p className="alert" role="alert">{error}</p> : null}
      <label htmlFor="nama-non-khataman">Nama Santri
        <input id="nama-non-khataman" autoFocus maxLength={120} required value={nama} onChange={(event) => setNama(uppercaseNama(event.target.value))} />
      </label>
      <div className="dialog-actions">
        <button type="button" className="btn outline" disabled={saving} onClick={onClose}>Batal</button>
        <button className="btn" type="submit" disabled={saving || !nama.trim()}><Icon name="check" />{saving ? "Menyimpan..." : "Simpan"}</button>
      </div>
    </form>
  </Dialog>;
}

function NonCicilanDialog({ row, onClose, onSaved }: { row: NonSantri; onClose: () => void; onSaved: (message: string) => Promise<void> }) {
  const confirm = useConfirm();
  const [selected, setSelected] = useState<string | null>(null);
  const [tanggal, setTanggal] = useState(localToday());
  const [jumlah, setJumlah] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const hasil = hitungNonKhataman(row.nama, row.cicilan.map((item) => item.jumlah));
  function reset() { setSelected(null); setTanggal(localToday()); setJumlah(""); }
  function selectPayment(item: Cicilan) {
    setSelected(item.id); setTanggal(item.tanggal); setJumlah(formatNominalInput(String(item.jumlah)));
  }
  async function save(event: FormEvent) {
    event.preventDefault();
    const date = parseTanggal(tanggal);
    const amount = parseJumlah(jumlah);
    if (!date || amount == null) { setError("Tanggal atau jumlah setoran tidak valid."); return; }
    setSaving(true); setError("");
    try {
      await api(selected ? `/api/non-khataman/cicilan/${selected}` : `/api/non-khataman/${row.id}/cicilan`, {
        method: selected ? "PATCH" : "POST", body: JSON.stringify({ tanggal: date, jumlah: amount }),
      });
      await onSaved("Cicilan berhasil disimpan");
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Gagal menyimpan."); }
    finally { setSaving(false); }
  }
  async function remove() {
    if (!selected || saving) return;
    const payment = row.cicilan.find((entry) => entry.id === selected);
    const ok = await confirm({ title: "Hapus cicilan?", description: payment ? `${row.nama} — ${formatTanggal(payment.tanggal)} — ${formatRupiah(payment.jumlah)}` : "Hapus cicilan?", confirmLabel: "Hapus", destructive: true });
    if (!ok) return;
    setSaving(true); setError("");
    try {
      await api(`/api/non-khataman/cicilan/${selected}`, { method: "DELETE" });
      await onSaved("Cicilan berhasil dihapus");
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Gagal menghapus."); }
    finally { setSaving(false); }
  }
  return <Dialog title={`${row.nama} — Cicilan Non-Khataman`} onClose={onClose}>
    <p className="summary-line">Bayar <strong>{formatRupiah(hasil.bayar)}</strong> · Sisa <strong>{formatRupiah(hasil.sisa ?? 0)}</strong> · {hasil.keterangan}</p>
    {row.cicilan.length ? <ul className="cicilan-list">{row.cicilan.map((payment) => (
      <li key={payment.id}><button type="button" aria-current={payment.id === selected} onClick={() => selectPayment(payment)}>
        <span>{formatTanggal(payment.tanggal)}</span><span>{formatRupiah(payment.jumlah)}</span>
      </button></li>
    ))}</ul> : <p className="hint">Belum ada cicilan.</p>}
    {selected ? <button type="button" className="btn outline sm" onClick={reset}>Catat cicilan baru</button> : null}
    <form className="form-grid" onSubmit={(event) => void save(event)}>
      {error ? <p className="alert" role="alert">{error}</p> : null}
      <label htmlFor="non-tanggal">Tanggal Transaksi<input id="non-tanggal" type="date" required value={tanggal} onChange={(event) => setTanggal(event.target.value)} disabled={saving} /></label>
      <label htmlFor="non-jumlah">Jumlah Setoran (Rp)<input id="non-jumlah" inputMode="numeric" required value={jumlah} onChange={(event) => setJumlah(formatNominalInput(event.target.value))} disabled={saving} placeholder="Input jumlah setoran" /></label>
      <div className="dialog-actions">
        <button className="btn" type="submit" disabled={saving}><Icon name="check" />{saving ? "Memproses..." : "Simpan"}</button>
        <button className="btn danger" type="button" disabled={saving || !selected} onClick={() => void remove()}><Icon name="trash" />Hapus</button>
        <button className="btn outline" type="button" disabled={saving} onClick={onClose}>Batal</button>
      </div>
    </form>
  </Dialog>;
}
function localToday() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2,"0")}-${String(now.getDate()).padStart(2,"0")}`;
}
