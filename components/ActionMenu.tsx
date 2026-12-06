"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Icon } from "./Icons";

export type ActionMenuItem = { label: string; onSelect: () => void; danger?: boolean; disabled?: boolean };

/** Icon-only three-dots menu. The list is portalled so scrollable tables never clip it. */
export function ActionMenu({ label = "Aksi lainnya", items }: { label?: string; items: ActionMenuItem[] }) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const [pos, setPos] = useState<{ top: number; right?: number; left?: number } | null>(null);
  const close = useCallback(() => setPos(null), []);

  useEffect(() => {
    if (!pos) return;
    function onDown(event: MouseEvent | TouchEvent) {
      const target = event.target as Node;
      if (button.current?.contains(target)) return;
      if ((target as HTMLElement).closest?.(`[data-action-menu="${CSS.escape(id)}"]`)) return;
      close();
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") { close(); button.current?.focus(); }
    }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("touchstart", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("touchstart", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [pos, id, close]);

  function toggle() {
    if (pos) { close(); return; }
    const rect = button.current?.getBoundingClientRect();
    if (!rect) return;
    // Menus open leftwards from the button; when the button is near the left edge (e.g. a row action beside a name) open rightwards instead so nothing is clipped.
    if (rect.right < 168) setPos({ top: rect.bottom + 4, left: Math.max(8, rect.left) });
    else setPos({ top: rect.bottom + 4, right: Math.max(8, window.innerWidth - rect.right) });
  }

  return (
    <>
      <button ref={button} type="button" className="icon-btn action-menu-btn" title={label} aria-label={label} aria-haspopup="menu" aria-expanded={pos !== null} onClick={toggle}>
        <Icon name="dots" />
      </button>
      {pos ? createPortal(
        <div className="action-menu" data-action-menu={id} role="menu" style={{ top: pos.top, right: pos.right, left: pos.left }}>
          {items.map((item) => (
            <button key={item.label} type="button" role="menuitem" className={item.danger ? "action-menu-item danger" : "action-menu-item"} disabled={item.disabled} onClick={() => { close(); item.onSelect(); }}>
              {item.label}
            </button>
          ))}
        </div>, document.body) : null}
    </>
  );
}
