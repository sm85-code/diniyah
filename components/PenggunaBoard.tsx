"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ApiError, api } from "@/lib/api";
import type { Pengguna, SessionUser } from "@/lib/types";
import { ROLE_LABEL, type Role } from "@/lib/validate";
import { headRoleLabel } from "@/lib/jenjang-permissions";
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
  const [links, setLinks] = useState<Record<string, string>>({});
  const [guide, setGuide] = useState<{ id: string; role: string; name: string } | null>(null);
  const loadLinks = useCallback(async () => {
    try {
      const [a, w] = await Promise.all([
        api<{ items: { user_id: string; nama: string }[] }>("/api/pembelajaran/akun-asatidz"),
        api<{ items: { user_id: string; nama: string }[] }>("/api/pembelajaran/akun-wali"),
      ]);
      setLinks(Object.fromEntries([...a.items, ...w.items].map((x) => [x.user_id, x.nama])));
    } catch { /* link status is informational */ }
  }, []);
  useEffect(() => {
    if (user?.role !== "admin") return;
    void loadLinks();
    const again = () => void loadLinks();
    window.addEventListener("diniyah:pemetaan-berubah", again);
    return () => window.removeEventListener("diniyah:pemetaan-berubah", again);
  }, [user, loadLinks]);
  const linkAccount = (id: string, role: string) => window.dispatchEvent(new CustomEvent("diniyah:hubungkan", { detail: { user_id: id, role } }));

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
    <div className="page silk-users-page">
      <div className="section-head">
        <div>
          <h1>Kelola Pengguna</h1>
          <p className="lede">Tambah, ubah, hapus akun, dan atur peran.</p>
        </div>
        <button type="button" className="btn sm" onClick={() => setEditing("new")}><Icon name="plus" />Tambah Pengguna</button>
      </div>
      {error ? <p className="alert" role="alert">{error}</p> : null}
      {guide ? (
        <p className="pn-flag" role="status">
          Akun {guide.name} sudah dibuat. Langkah berikutnya: hubungkan akun ini ke data {guide.role === "wali" ? "Wali Santri" : "Asatidz"} supaya {guide.role === "wali" ? "wali dapat melihat data santrinya" : "guru dapat membuka jurnal, presensi, dan Input Nilai sesuai Jadwal Pelajaran"}.{" "}
          <button type="button" className="btn sm" onClick={() => { linkAccount(guide.id, guide.role); setGuide(null); }}>Hubungkan sekarang</button>
        </p>
      ) : null}
      <div className="card">
        <div className="table-shell" role="region" aria-label="Daftar pengguna" tabIndex={0}>
          <table className="data pg-table pg-users">
            <thead>
              <tr>
                <th className="col-no">No.</th>
                <th className="pg-c-nama">Nama</th>
                <th className="pg-c-role">Peran</th>
                <th className="pg-c-status">Status</th>
                <th className="pg-c-aksi2">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {items.map((row, index) => (
                <tr key={row.id}>
                  <td className="col-no num">{index + 1}</td>
                  <td className="pg-c-nama"><strong>{row.displayName}</strong><small className="pg-sub">{row.username}</small></td>
                  <td className="pg-c-role">{row.role==="kepala_madrasah"?headRoleLabel(row.role,row.jenjangId):ROLE_LABEL[row.role]}{row.role==="asatidz"||row.role==="wali"?(links[row.id]?<small className="pg-sub">Terhubung: {links[row.id]}</small>:<small className="pg-sub"><button type="button" className="text-link" onClick={() => linkAccount(row.id, row.role)}>Belum terhubung · Hubungkan</button></small>):null}</td>
                  <td className="pg-c-status"><span className={`badge ${row.active ? "badge-lunas" : "badge-belum"}`}>{row.active ? "Aktif" : "Nonaktif"}</span></td>
                  <td className="pg-c-aksi2">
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
          onSaved={async (message, nextUser, created) => {
            setEditing(null);
            if (created && (created.role === "asatidz" || created.role === "wali")) setGuide(created);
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
  onSaved: (message: string, user?: SessionUser, created?: { id: string; role: string; name: string }) => Promise<void>;
}) {
  const [displayName, setDisplayName] = useState(pengguna?.displayName ?? "");
  const [username, setUsername] = useState(pengguna?.username ?? "");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<Role>(pengguna?.role ?? "operator");
  const [jenjangId,setJenjangId] = useState<"ula"|"wustho"|null>(pengguna?.jenjangId??null);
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
        const made = await api<{ id?: string }>("/api/pengguna", { method: "POST", body: JSON.stringify(payload) });
        await onSaved("Pengguna berhasil disimpan", undefined, made.id ? { id: made.id, role, name: displayName } : undefined);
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
          <select id="user-role" value={role==="kepala_madrasah"?(jenjangId==="ula"?"kepala_ula":jenjangId==="wustho"?"kepala_wustho":"kepala_unassigned"):role} onChange={event=>{
            const choice=event.target.value;
            if(choice==="kepala_ula"||choice==="kepala_wustho"){setRole("kepala_madrasah");setJenjangId(choice==="kepala_ula"?"ula":"wustho");}
            else {setRole(choice as Role);setJenjangId(null);}
          }}>
            <option value="admin">Administrator</option>
            <option value="kepala_ula">Kepala Madrasah Ula</option>
            <option value="kepala_wustho">Kepala Madrasah Wustho</option>
            {role==="kepala_madrasah"&&!jenjangId?<option value="kepala_unassigned" disabled>Kepala Madrasah (belum ditetapkan)</option>:null}
            <option value="operator">Operator</option>
            <option value="bendahara">Bendahara</option>
            <option value="asatidz">Asatidz</option>
            <option value="wali">Wali Santri</option>
          </select>
        </label>
        {role==="kepala_madrasah"?<p className="desc">Akun otomatis terhubung ke kepala madrasah {jenjangId==="ula"?"Ula":jenjangId==="wustho"?"Wustho":"yang dipilih"} pada Profil Madrasah. Satu jenjang hanya boleh terhubung dengan satu akun kepala aktif.</p>:null}
        <label><input type="checkbox" checked={active} onChange={event=>setActive(event.target.checked)} disabled={pengguna?.id === currentUser?.id} /> Pengguna aktif</label>
        <div className="dialog-actions">
          <button type="button" className="btn outline" disabled={saving} onClick={onClose}>Batal</button>
          <button type="submit" className="btn" disabled={saving}><Icon name="check" />{saving ? "Menyimpan..." : "Simpan"}</button>
        </div>
      </form>
    </Dialog>
  );
}
