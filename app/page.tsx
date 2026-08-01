"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { GeneratedFields, TokenUsage } from "@/lib/sumopod";
import { renderWireframeTemplate } from "@/lib/templateEngine";
import WireframeEditor from "@/components/WireframeEditor";
import LandingPageEditor from "@/components/LandingPageEditor";

const TERM = {
  bg: "#0a0a0a",
  border: "#262626",
  accent: "#d97757",
  text: "#e5e5e5",
  dim: "#a1a1a1",
  faint: "#6b6b6b",
  danger: "#f87171",
  inputBg: "#171717",
} as const;

function PhonePlaceholderIcon() {
  return (
    <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <rect x="7" y="2" width="10" height="20" rx="2" />
      <line x1="11" y1="18" x2="13" y2="18" />
    </svg>
  );
}

export default function HomePage() {
  const [prompt, setPrompt] = useState("");
  const [submittedPrompt, setSubmittedPrompt] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<GeneratedFields | null>(null);
  const [debouncedFields, setDebouncedFields] = useState<GeneratedFields | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [usage, setUsage] = useState<TokenUsage | null>(null);
  const [menuCountHint, setMenuCountHint] = useState<number | null>(null);
  const [showEditor, setShowEditor] = useState(false);
  const logEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!loading) return;
    const start = Date.now();
    setElapsedSec(0);
    const id = setInterval(() => setElapsedSec(Math.round((Date.now() - start) / 1000)), 500);
    return () => clearInterval(id);
  }, [loading]);

  useEffect(() => {
    const id = setTimeout(() => setDebouncedFields(fields), 300);
    return () => clearTimeout(id);
  }, [fields]);

  const html = useMemo(() => (debouncedFields ? renderWireframeTemplate(debouncedFields) : null), [debouncedFields]);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [submittedPrompt, loading, error, html]);

  async function handleGenerate() {
    const currentPrompt = prompt.trim();
    if (!currentPrompt) return;

    setSubmittedPrompt(currentPrompt);
    setPrompt("");
    setLoading(true);
    setError(null);
    setFields(null);
    setDebouncedFields(null);
    setUsage(null);

    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: currentPrompt,
          ...(menuCountHint ? { menu_count_hint: menuCountHint } : {}),
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.message || "Terjadi kesalahan");
        return;
      }

      setFields(data.fields);
      setDebouncedFields(data.fields);
      setUsage(data.usage ?? null);
      setShowEditor(true);
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setLoading(false);
    }
  }

  function handleDownload() {
    if (!html) return;
    const blob = new Blob([html], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "wireframe.html";
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleGenerate();
    }
  }

  return (
    <div className="term-shell" style={{ display: "flex", height: "100vh", background: TERM.bg }}>
      {/* Left panel — terminal */}
      <div
        style={{
          width: 460,
          flexShrink: 0,
          display: "flex",
          flexDirection: "column",
          borderRight: `1px solid ${TERM.border}`,
          minHeight: 0,
        }}
      >
        <div style={{ padding: "20px 20px 0" }}>
          <div className="term-box">
            <span className="term-box-title">80ml v0.1</span>
            <div style={{ display: "flex", gap: 20 }}>
              <div style={{ flex: 1 }}>
                <div style={{ color: TERM.text, fontWeight: 600, fontSize: 13.5, marginBottom: 6 }}>
                  Welcome, Imad!
                </div>
                <div style={{ color: TERM.dim, fontSize: 12, lineHeight: 1.7 }}>
                  Mode: Chat App / Landing Page
                  <br />
                  Model: claude-haiku-4-5 · Sumopod
                </div>
              </div>
              <div style={{ flex: 1, borderLeft: `1px solid ${TERM.border}`, paddingLeft: 20 }}>
                <div style={{ color: TERM.accent, fontWeight: 600, fontSize: 12.5, marginBottom: 6 }}>
                  Tips for getting started
                </div>
                <div style={{ color: TERM.dim, fontSize: 12, lineHeight: 1.7 }}>
                  Sebutkan nama bisnis biar muncul di header.
                  <br />
                  Deskripsikan alur chat (menu) atau halaman promosi (hero, fitur, form) — kategori dideteksi otomatis.
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Log */}
        <div
          className="term-scrollbar"
          style={{
            flex: 1,
            minHeight: 0,
            overflowY: "auto",
            padding: "16px 20px",
            display: "flex",
            flexDirection: "column",
            gap: 4,
          }}
        >
          {submittedPrompt === null && (
            <div style={{ color: TERM.faint, fontSize: 12.5, fontStyle: "italic", lineHeight: 1.6 }}>
              Ketik deskripsi flow chat app yang mau di-mockup-kan, lalu Enter untuk generate.
            </div>
          )}

          {submittedPrompt !== null && (
            <>
              <div style={{ background: TERM.inputBg, borderRadius: 4, padding: "6px 10px", fontSize: 13, color: TERM.text, lineHeight: 1.6 }}>
                &gt; {submittedPrompt}
              </div>

              {loading && (
                <div style={{ display: "flex", flexDirection: "column", gap: 2, padding: "6px 10px" }}>
                  <div style={{ fontSize: 13, color: TERM.text }}>
                    ● Generating wireframe...
                  </div>
                  <div style={{ fontSize: 11.5, color: TERM.faint, fontStyle: "italic" }}>
                    * Brewing for {elapsedSec}s
                  </div>
                </div>
              )}

              {!loading && error && (
                <div style={{ display: "flex", flexDirection: "column", gap: 2, padding: "6px 10px" }}>
                  <div style={{ fontSize: 13, color: TERM.danger }}>● Error: {error}</div>
                </div>
              )}

              {!loading && !error && html && (
                <div style={{ display: "flex", flexDirection: "column", gap: 2, padding: "6px 10px" }}>
                  <div style={{ fontSize: 13, color: TERM.text }}>
                    ● Wireframe generated — lihat preview di samping →
                  </div>
                  <div style={{ fontSize: 11.5, color: TERM.faint, fontStyle: "italic" }}>
                    * Rendered in {elapsedSec}s
                    {usage && ` · ${usage.total_tokens} tokens (${usage.prompt_tokens} in / ${usage.completion_tokens} out)`}
                  </div>
                </div>
              )}

              {!loading && !error && fields && (
                <div style={{ fontSize: 11.5, color: TERM.faint, fontStyle: "italic", padding: "2px 10px" }}>
                  * Edit wireframe di panel sebelah kanan →
                </div>
              )}
            </>
          )}
          <div ref={logEndRef} />
        </div>

        {/* Input bar */}
        <div style={{ borderTop: `1px solid ${TERM.border}`, padding: "12px 20px 18px" }}>
          <div className="term-input-row" style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
            <span style={{ color: TERM.accent, fontSize: 13.5, lineHeight: "22px" }}>&gt;</span>
            <textarea
              className="term-input"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Bikin chatbot untuk toko baju Kalyana, ada menu Cek Stok, Cara Order, dan CS"
              rows={2}
              aria-label="Deskripsi flow chat app"
              style={{ flex: 1, lineHeight: "22px" }}
            />
          </div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 10, gap: 10 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <label htmlFor="menu-count-hint" style={{ fontSize: 11, color: TERM.faint }}>
                Jumlah menu
              </label>
              <select
                id="menu-count-hint"
                value={menuCountHint ?? ""}
                onChange={(e) => setMenuCountHint(e.target.value ? Number(e.target.value) : null)}
                style={{
                  background: TERM.inputBg,
                  border: `1px solid ${TERM.border}`,
                  borderRadius: 4,
                  color: TERM.text,
                  fontSize: 11.5,
                  padding: "4px 6px",
                  fontFamily: "inherit",
                }}
                title="Berlaku kalau hasil generate Chat App — Landing Page nggak punya konsep 'menu'"
              >
                <option value="">Otomatis</option>
                {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </div>
            <button className="term-btn" onClick={handleGenerate} disabled={loading || prompt.trim().length === 0}>
              {loading ? "Generating…" : "Generate ↵"}
            </button>
          </div>
        </div>
      </div>

      {/* Right panel — preview */}
      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          minWidth: 0,
        }}
      >
        <div
          className="term-shell"
          style={{
            padding: "10px 20px",
            borderBottom: `1px solid ${TERM.border}`,
            background: TERM.bg,
            color: TERM.faint,
            fontSize: 12,
            letterSpacing: 0.3,
            flexShrink: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <span>PREVIEW</span>
          <div style={{ display: "flex", gap: 8 }}>
            <button
              className="term-btn"
              onClick={() => setShowEditor((v) => !v)}
              disabled={!fields}
              style={!showEditor ? undefined : { background: TERM.text, color: TERM.bg }}
            >
              {showEditor ? "✕ Tutup Editor" : "✎ Edit Wireframe"}
            </button>
            <button className="term-btn" onClick={handleDownload} disabled={!html}>
              Download HTML
            </button>
          </div>
        </div>
        <div style={{ flex: 1, display: "flex", minHeight: 0 }}>
          {showEditor && fields && (
            <div
              className="term-shell term-scrollbar"
              style={{
                width: 340,
                flexShrink: 0,
                overflowY: "auto",
                background: TERM.bg,
                borderRight: `1px solid ${TERM.border}`,
                padding: "12px 16px",
              }}
            >
              {fields.category === "chat_app" && <WireframeEditor fields={fields} onChange={setFields} />}
              {fields.category === "landing_page" && <LandingPageEditor fields={fields} onChange={setFields} />}
            </div>
          )}

          <div
            style={{
              flex: 1,
              minWidth: 0,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: "#fff",
              position: "relative",
            }}
          >
            {html ? (
              debouncedFields?.category === "landing_page" ? (
                <iframe
                  title="preview"
                  srcDoc={html}
                  style={{ width: "min(960px, 92%)", height: "min(700px, 88%)", border: "none", background: "transparent" }}
                />
              ) : (
                <iframe
                  title="preview"
                  srcDoc={html}
                  style={{ width: "min(460px, 92%)", height: "min(900px, 88%)", border: "none", background: "transparent" }}
                />
              )
            ) : (
              <div
                style={{
                  width: 300,
                  height: 560,
                  borderRadius: 40,
                  border: "2px dashed #cbd5e1",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 10,
                  color: "#64748b",
                  background: "#f8fafc",
                }}
              >
                <PhonePlaceholderIcon />
                <p style={{ fontSize: 13, textAlign: "center", maxWidth: 200, lineHeight: 1.5, fontFamily: "var(--font-body), sans-serif" }}>
                  Preview wireframe (chat app atau landing page) akan muncul di sini setelah generate.
                </p>
              </div>
            )}

            {loading && (
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  background: "rgba(248,250,252,0.6)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 10,
                }}
              >
                <span className="spinner spinner-dark" />
                <span style={{ fontSize: 13, color: "#475569", fontFamily: "var(--font-body), sans-serif" }}>Generating preview...</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
