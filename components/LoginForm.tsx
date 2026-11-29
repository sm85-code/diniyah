"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ApiError, api } from "@/lib/api";
import type { SessionUser } from "@/lib/types";
import { Icon } from "./Icons";
import { useAuth } from "./Providers";

function safeNext(value: string | null): string {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return "/";
  return value;
}

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const { setUser } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      const data = await api<{ user: SessionUser }>("/api/masuk", {
        method: "POST",
        body: JSON.stringify({ username, password }),
      });
      setUser(data.user);
      router.push(safeNext(params.get("next")));
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Gagal masuk.");
      setSaving(false);
    }
  }

  return (
    <div className="page">
      <div className="login-wrap">
        <form className="login-card form-grid" onSubmit={(event) => void submit(event)}>
          <div>
            <h1>Masuk</h1>
            <p className="lede">Untuk mencatat iuran. Pengunjung dapat melihat data Khataman tanpa masuk.</p>
          </div>
          {error ? <p className="alert" role="alert">{error}</p> : null}
          <label htmlFor="username">Nama pengguna
            <input id="username" autoComplete="username" required value={username} onChange={(event) => setUsername(event.target.value)} autoFocus />
          </label>
          <label htmlFor="password">Kata sandi
            <input id="password" type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} />
          </label>
          <button type="submit" className="btn" disabled={saving}><Icon name="login" />{saving ? "Memproses..." : "Masuk"}</button>
          <Link className="text-link" href="/">Kembali ke Data Santri</Link>
        </form>
      </div>
    </div>
  );
}
