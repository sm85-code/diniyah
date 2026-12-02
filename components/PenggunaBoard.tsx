"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ApiError, api } from "@/lib/api";
import type { Pengguna, SessionUser } from "@/lib/types";
import { ROLE_LABEL, ROLES, type Role } from "@/lib/validate";
import { Dialog } from "./Dialog";
import { Icon } from "./Icons";
import { useAuth, useConfirm, useToast } from "./Providers";

export function PenggunaBoard() {
  const { user, loading, setUser } = useAuth();
  const notify = useToast();
  const confirm = useConfirm();
  const [items, setItems] = useState<Pengguna[]>([]);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const [editing, setEditing] = useState<Pengguna | "new" | null>(null);

  const load = useCallback(async () => {
    setError("");
    try {
      const data = await api<{ items: Pengguna[] }>("/api/pengguna");
      setItems(data.items);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Gagal memuat pengguna.");
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    if (user?.role === "admin") void load();
    else setReady(true);
  }, [user, load]);

  async function remove(row: Pengguna) {
    const ok = await confirm({
      title: "Hapus pengguna?",
      description: `Hapus ${row.displayName} (${row.username})?`,
      confirmLabel: "Hapus",
      destructive: true,
    });
    if (!ok) return;
    try {
      await api(`/api/pengguna/${row.id}`, { method: "DELETE" });
      notify("Pengguna berhasil dihapus");
      await load();
    } catch (caught) {
      notify(caught instanceof Error ? caught.message : "Gagal menghapus.");
    }
  }

  if (loading || !ready) return <div className="page"><p>Memuat...</p></div>;
  if (!user) {
    return (
      <div className="page">
        <h1>Kelola Pengguna</h1>
        <p className="lede">Masuk sebagai Admin untuk mengelola akun.</p>
        <Link className="btn" href="/masuk?next=/pengguna">Masuk</Link>
      </div>
    );
  }
  if (user.role !== "admin") {
    return (
      <div className="page">
        <h1>Kelola Pengguna</h1>
        <p className="lede">Halaman ini hanya untuk Admin.</p>
        <Link className="text-link" href="/">Kembali ke Data Santri</Link>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="section-head">
        <div>
          <h1>Kelola Pengguna</h1>
          <p className="lede">Tambah, ubah, hapus akun, dan atur peran.</p>
        </div>
        <button type="button" className="btn sm" onClick={() => setEditing("new")}><Icon name="plus" />Tambah Pengguna</button>
      </div>
      {error ? <p className="alert" role="alert">{error}</p> : null}
      <div className="card">
        <div className="table-shell" role="region" aria-label="Daftar pengguna" tabIndex={0}>
          <table className="data">
            <thead>
              <tr>
                <th className="sticky-no col-no">No.</th>
                <th className="sticky-nama">Nama</th>
                <th>Nama pengguna</th>
                <th>Peran</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {items.map((row, index) => (
                <tr key={row.id}>
                  <td className="sticky-no col-no num">{index + 1}</td>
                  <td className="sticky-nama nama">{row.displayName}</td>
                  <td>{row.username}</td>
                  <td>{ROLE_LABEL[row.role]}</td>
                  <td>{row.active ? "Aktif" : "Nonaktif"}</td>
                  <td>
                    <div className="actions">
                      <button type="button" className="icon-btn" title="Ubah" aria-label={`Ubah ${row.username}`} onClick={() => setEditing(row)}><Icon name="pencil" /></button>
                      <button type="button" className="icon-btn danger" title="Hapus" aria-label={`Hapus ${row.username}`} disabled={row.id === user.id} onClick={() => void remove(row)}><Icon name="trash" /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      {editing ? (
        <UserDialog
          pengguna={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={async (message, nextUser) => {
            setEditing(null);
            if (nextUser) setUser(nextUser);
            notify(message);
            await load();
          }}
        />
      ) : null}
    </div>
  );
}

function UserDialog({
  pengguna,
  onClose,
  onSaved,
}: {
  pengguna: Pengguna | null;
  onClose: () => void;
  onSaved: (message: string, user?: SessionUser) => Promise<void>;
}) {
  const [displayName, setDisplayName] = useState(pengguna?.displayName ?? "");
  const [username, setUsername] = useState(pengguna?.username ?? "");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<Role>(pengguna?.role ?? "operator");
  const [jenjangId,setJenjangId] = useState<"ula"|"wustho"|null>(null);
  const [heads,setHeads] = useState<{jenjang_id:string;kepala:string;user_id:string|null}[]>([]);
  useEffect(()=>{void api<{items:{jenjang_id:string;kepala:string;user_id:string|null}[]}>("/api/madrasah/kepala-jenjang").then(r=>{
    setHeads(r.items);
    if(pengguna?.role==="kepala_madrasah")setJenjangId((r.items.find(h=>h.user_id===pengguna.id)?.jenjang_id as "ula"|"wustho")??null);
  }).catch(()=>{});},[pengguna]);
  const [active,setActive] = useState<boolean>(pengguna?.active ?? true);
  const {user: currentUser} = useAuth();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function save(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      if(role==="kepala_madrasah"&&!jenjangId)throw new Error("Pilih Kepala Madrasah Ula atau Wustho.");
      const payload = { displayName, username, role, jenjangId:role==="kepala_madrasah"?jenjangId:null, active, password };
      if (pengguna) {
        const result = await api<{ user?: SessionUser }>(`/api/pengguna/${pengguna.id}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
        await onSaved("Pengguna berhasil disimpan", result.user);
      } else {
        await api("/api/pengguna", { method: "POST", body: JSON.stringify(payload) });
        await onSaved("Pengguna berhasil disimpan");
      }
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Gagal menyimpan.");
      setSaving(false);
    }
  }

  return (
    <Dialog title={pengguna ? "Ubah Pengguna" : "Tambah Pengguna"} onClose={onClose}>
      <form className="form-grid" onSubmit={(event) => void save(event)}>
        {error ? <p className="alert" role="alert">{error}</p> : null}
        <label htmlFor="user-nama">Nama tampilan
          <input id="user-nama" required maxLength={80} value={displayName} onChange={(event) => setDisplayName(event.target.value)} autoFocus />
        </label>
        <label htmlFor="user-username">Nama pengguna
          <input id="user-username" required maxLength={32} value={username} onChange={(event) => setUsername(event.target.value)} autoComplete="off" />
        </label>
        <label htmlFor="user-password">{pengguna ? "Kata sandi baru" : "Kata sandi"}
          <input id="user-password" type="password" minLength={pengguna ? undefined : 8} required={!pengguna} value={password} onChange={(event) => setPassword(event.target.value)} placeholder={pengguna ? "Kosongkan jika tidak diubah" : ""} autoComplete="new-password" />
        </label>
        <label htmlFor="user-role">Peran
          <select id="user-role" value={role} onChange={(event) => setRole(event.target.value as Role)}>
            {ROLES.filter(item => !item.startsWith("bendahara_")&&item!=="kepala_madrasah").map((item) => <option key={item} value={item}>{ROLE_LABEL[item]}</option>)}
            <option value="kepala_madrasah" disabled hidden>{jenjangId==="ula"?"Kepala Madrasah Ula":jenjangId==="wustho"?"Kepala Madrasah Wustho":"Kepala Madrasah"}</option>
          </select>
        </label>
        <label htmlFor="user-kepala">Kepala Madrasah per Jenjang
          <select id="user-kepala" value={role==="kepala_madrasah"?(jenjangId??""):""} onChange={e=>{const x=e.target.value;setRole(x?"kepala_madrasah":"operator");setJenjangId(x==="ula"||x==="wustho"?x:null);}}>
            <option value="">Bukan Kepala Madrasah</option><option value="ula">Kepala Madrasah Ula</option><option value="wustho">Kepala Madrasah Wustho</option>
          </select>
        </label>
        {role==="kepala_madrasah"&&jenjangId?<p className="desc">Akun akan ditautkan ke penetapan {heads.find(h=>h.jenjang_id===jenjangId)?.kepala??jenjangId.toUpperCase()}. Hak akses jenjang mengikuti Plan 3.</p>:null}
        <label><input type="checkbox" checked={active} onChange={event=>setActive(event.target.checked)} disabled={pengguna?.id === currentUser?.id} /> Pengguna aktif</label>
        <div className="dialog-actions">
          <button type="button" className="btn outline" disabled={saving} onClick={onClose}>Batal</button>
          <button type="submit" className="btn" disabled={saving}><Icon name="check" />{saving ? "Menyimpan..." : "Simpan"}</button>
        </div>
      </form>
    </Dialog>
  );
}
