import Link from "next/link";

export default function NotFound() {
  return (
    <div className="page">
      <h1>Halaman tidak ditemukan</h1>
      <p className="lede">Alamat yang dibuka tidak ada.</p>
      <Link className="btn" href="/">Ke Data Santri</Link>
    </div>
  );
}
