import { Suspense } from "react";
import { LoginForm } from "@/components/LoginForm";

export default function MasukPage() {
  return (
    <Suspense fallback={<div className="page"><p>Memuat...</p></div>}>
      <LoginForm />
    </Suspense>
  );
}
