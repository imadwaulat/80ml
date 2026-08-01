import type { CSSProperties, ReactNode } from "react";

export const TERM = {
  border: "#262626",
  accent: "#d97757",
  text: "#e5e5e5",
  dim: "#a1a1a1",
  faint: "#6b6b6b",
  danger: "#f87171",
  inputBg: "#171717",
} as const;

export const inputStyle: CSSProperties = {
  width: "100%",
  background: TERM.inputBg,
  border: `1px solid ${TERM.border}`,
  borderRadius: 4,
  color: TERM.text,
  fontSize: 12.5,
  padding: "6px 8px",
  fontFamily: "inherit",
};

export const smallBtnStyle: CSSProperties = {
  background: "transparent",
  border: `1px solid ${TERM.border}`,
  borderRadius: 4,
  color: TERM.dim,
  fontSize: 11.5,
  padding: "3px 8px",
  cursor: "pointer",
};

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      <span style={{ fontSize: 11, color: TERM.faint }}>{label}</span>
      {children}
    </div>
  );
}
