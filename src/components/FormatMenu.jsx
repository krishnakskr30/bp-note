import { useState } from "react";
import { ActionSheet, Button } from "../ui";

const OPTIONS = [
  { id: "csv",  label: "CSV",   sub: ".csv"  },
  { id: "xlsx", label: "Excel", sub: ".xlsx" },
  { id: "docx", label: "Word",  sub: ".docx" },
  { id: "pdf",  label: "PDF",   sub: ".pdf"  },
];

export default function FormatMenu({ label = "Export", busyLabel = "Working", onPick, disabled, variant = "primary", icon }) {
  const [open, setOpen] = useState(false);
  const [busyId, setBusyId] = useState(null);

  const pick = async (id) => {
    setOpen(false);
    setBusyId(id);
    try { await onPick(id); }
    finally { setBusyId(null); }
  };

  return (
    <>
      <Button
        variant={variant}
        title={busyId ? `${busyLabel}…` : label}
        icon={icon}
        onPress={() => setOpen(true)}
        disabled={disabled || !!busyId}
        loading={!!busyId}
      />
      <ActionSheet visible={open} title={label} options={OPTIONS} onPick={pick} onClose={() => setOpen(false)} />
    </>
  );
}
