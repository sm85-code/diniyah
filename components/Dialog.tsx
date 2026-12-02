"use client";

import { useEffect, useId, useState, type ReactNode } from "react";

import { createPortal } from "react-dom";

export function Dialog({
  title,
  onClose,
  children,
  footer,
  description = true,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  description?: boolean;
}) {
  const titleId = useId();
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    if (!mounted) return null;
  return createPortal() => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [onClose]);

  return (
    <div className="backdrop app-dialog-overlay" onMouseDown={onClose}>
      <div
        className="dialog app-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="app-dialog-header"><h2 id={titleId}>{title}</h2><button type="button" className="btn outline sm" aria-label="Tutup dialog" onClick={onClose}>×</button></div>
        <div className="app-dialog-body">{description?<p className="desc">Lengkapi isian, lalu simpan. Tabel tetap tersedia setelah form ditutup.</p>:null}{children}</div>
        {footer?<div className="app-dialog-footer">{footer}</div>:null}
      </div>
    </div>, document.body
  );
}
