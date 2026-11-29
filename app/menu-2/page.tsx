import {requireSignedIn} from "@/lib/auth-server";
export default async function AnggaranBelanjaPage() {
  await requireSignedIn();
  return (
    <div className="page">
      <h1>Anggaran &amp; Belanja</h1>
      <p className="placeholder">Segera hadir</p>
    </div>
  );
}
