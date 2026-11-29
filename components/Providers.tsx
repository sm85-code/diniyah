"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api } from "@/lib/api";
import type { SessionUser } from "@/lib/types";

type ConfirmOptions = {
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
};

type AuthValue = {
  user: SessionUser | null;
  loading: boolean;
  refresh: () => Promise<void>;
  setUser: (user: SessionUser | null) => void;
};

const AuthContext = createContext<AuthValue | null>(null);
const ToastContext = createContext<(message: string) => void>(() => {});
const ConfirmContext = createContext<(options: ConfirmOptions) => Promise<boolean>>(async () => false);

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error("Auth belum tersedia.");
  return value;
}

export function useToast(): (message: string) => void {
  return useContext(ToastContext);
}

export function useConfirm(): (options: ConfirmOptions) => Promise<boolean> {
  return useContext(ConfirmContext);
}

export function Providers({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState("");
  const [confirming, setConfirming] = useState<(ConfirmOptions & { resolve: (value: boolean) => void }) | null>(null);

  const refresh = useCallback(async () => {
    try {
      const data = await api<{ user: SessionUser | null }>("/api/saya");
      setUser(data.user);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 2800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const notify = useCallback((message: string) => setToast(message), []);
  const confirm = useCallback((options: ConfirmOptions) => {
    return new Promise<boolean>((resolve) => {
      setConfirming({ ...options, resolve });
    });
  }, []);

  const auth = useMemo(() => ({ user, loading, refresh, setUser }), [user, loading, refresh]);

  return (
    <AuthContext.Provider value={auth}>
      <ToastContext.Provider value={notify}>
        <ConfirmContext.Provider value={confirm}>
          {children}
          {toast ? <div className="toast" role="status">{toast}</div> : null}
          {confirming ? (
            <div className="backdrop confirm">
              <div className="dialog" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title">
                <h2 id="confirm-title">{confirming.title}</h2>
                <p className="desc">{confirming.description}</p>
                <div className="dialog-actions">
                  <button
                    type="button"
                    className={confirming.destructive ? "btn danger" : "btn"}
                    onClick={() => {
                      confirming.resolve(true);
                      setConfirming(null);
                    }}
                  >
                    {confirming.confirmLabel ?? "Ya"}
                  </button>
                  <button
                    type="button"
                    className="btn outline"
                    onClick={() => {
                      confirming.resolve(false);
                      setConfirming(null);
                    }}
                  >
                    {confirming.cancelLabel ?? "Batal"}
                  </button>
                </div>
              </div>
            </div>
          ) : null}
        </ConfirmContext.Provider>
      </ToastContext.Provider>
    </AuthContext.Provider>
  );
}
