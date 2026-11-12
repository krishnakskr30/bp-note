import { useEffect, useRef, useState } from "react";

const OPTIONS = [
  { id: "csv",  label: "CSV",   sub: ".csv"   },
  { id: "xlsx", label: "Excel", sub: ".xlsx"  },
  { id: "docx", label: "Word",  sub: ".docx"  },
  { id: "pdf",  label: "PDF",   sub: ".pdf"   },
];

export default function FormatMenu({ label = "Export", busyLabel = "Working", onPick, disabled }) {
  const [open, setOpen] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const pick = async (id) => {
    setOpen(false);
    setBusyId(id);
    try { await onPick(id); }
    finally { setBusyId(null); }
  };

  return (
    <div className="export-menu" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        disabled={disabled || !!busyId}
        aria-haspopup="menu"
        aria-expanded={open}
        className={label === "Share" ? "secondary" : ""}
      >
        {busyId ? `${busyLabel}…` : `${label} ▾`}
      </button>
      {open && (
        <div className="export-menu-list" role="menu">
          {OPTIONS.map((opt) => (
            <button
              key={opt.id}
              role="menuitem"
              type="button"
              className="export-menu-item"
              onClick={() => pick(opt.id)}
            >
              <span className="export-label">{opt.label}</span>
              <span className="export-sub">{opt.sub}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
