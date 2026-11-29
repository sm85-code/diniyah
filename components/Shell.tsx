"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { api } from "@/lib/api";
import { ROLE_LABEL } from "@/lib/validate";
import { Icon } from "./Icons";
import { Providers, useAuth } from "./Providers";

function currentPath(pathname: string): string {
  return pathname.replace(/\/$/, "") || "/";
}

function Topbar() {
  const pathname = currentPath(usePathname());
  const { user, loading, setUser } = useAuth();
  const router = useRouter();

  async function keluar() {
    await api("/api/keluar", { method: "POST" });
    setUser(null);
    router.push("/");
  }

  return (
    <header className="site-header">
      <a className="skip" href="#isi">Lewati ke isi</a>
      <div className="header-inner">
        <div className="header-titles">
          <Link className="brand" href="/">Diniyah</Link>
          <p className="kicker">Pondok Pesantren Bani Husen Pangandaran</p>
          <p className="event-title">Peringatan Isra&apos; Mi&apos;raj Nabi Muhammad SAW, Haul Masyayikh, dan Khotmil Qur&apos;an wal Kutub</p>
        </div>
        <div className="header-tools">
          <nav className="nav" aria-label="Menu utama">
            <Link href="/" aria-current={pathname === "/" ? "page" : undefined}>Catatan Iuran</Link>
            {!loading && user ? <Link href="/menu-2" aria-current={pathname === "/menu-2" ? "page" : undefined}>Anggaran &amp; Belanja</Link> : null}
          </nav>
          <div className="account">
            {loading ? null : user ? (
              <>
                <span className="who"><strong>{user.displayName}</strong> · {ROLE_LABEL[user.role]}</span>
                {user.role === "admin" ? <Link className="nav-link" href="/pengguna">Pengguna</Link> : null}
                <button type="button" className="btn outline sm" onClick={() => void keluar()}><Icon name="logout" />Keluar</button>
              </>
            ) : (
              <Link className="btn sm" href="/masuk"><Icon name="login" />Masuk</Link>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  return (
    <Providers>
      <Topbar />
      <main id="isi">{children}</main>
    </Providers>
  );
}
