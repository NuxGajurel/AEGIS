"use client";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";

const Close = createContext<(() => void) | null>(null);
export const useCloseSheet = () => useContext(Close);

export function SheetBody({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} className="sheet" aria-label={title} onClose={(e) => { if (e.target === e.currentTarget) onClose(); }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <div className="mb-5 flex items-start justify-between gap-4"><h2 className="pt-2">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="-mt-1 -mr-2 flex size-12 shrink-0 items-center justify-center hover:bg-wash"><svg viewBox="0 0 24 24" className="size-6" aria-hidden><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" /></svg></button></div>
        <Close.Provider value={onClose}>{children}</Close.Provider>
      </div>
    </dialog>
  );
}

export function Sheet({ label, title, look = "btn btn-plain", children }: { label: ReactNode; title: string; look?: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return <><button type="button" className={look} onClick={() => setOpen(true)}>{label}</button><SheetBody open={open} onClose={() => setOpen(false)} title={title}>{children}</SheetBody></>;
}
