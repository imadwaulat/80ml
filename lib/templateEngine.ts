// Template engine deterministik: field terstruktur -> HTML final.
// AI cuma ngisi GeneratedFields (lihat lib/sumopod.ts), rendering markup selalu lewat fungsi ini
// supaya hasil konsisten & tidak rawan bug struktural (lihat prinsip desain di prd.md section 5).
//
// Dua kategori wireframe didukung, masing-masing fungsi render + CSS terpisah total:
// - chatAppTemplate: phone-frame simulator chat WhatsApp-style (lihat detail di bawah)
// - landingPageTemplate: browser-frame landing page (hero, fitur, form)
// renderWireframeTemplate() adalah dispatcher tunggal yang dipanggil dari client (app/page.tsx).
//
// Struktur phone-frame (dynamic island, status bar, app bar, bubble tail, qr-btn, input bar)
// mengikuti pattern yang sudah teruji di project mockupwhatsapp (Prepaid Aktif.html).
//
// 3 pattern interaktif WhatsApp didukung per menu item (lihat MenuItem di lib/sumopod.ts):
// - "list": tombol tunggal yang buka bottom-sheet berisi sub-opsi (WA List Message)
// - "flow": tombol yang buka overlay form multi-step (WA Flow)
// - "carousel": balasan berisi kartu produk yang bisa digeser horizontal

import type { ChatAppFields, GeneratedFields, LandingPageFields, MenuItem } from "./sumopod";

const HAMBURGER_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="18" x2="20" y2="18"/></svg>`;

const DEFAULT_MENU_ITEMS: MenuItem[] = [
  { label: "Info Produk", type: "button", reply_message: "Silakan hubungi kami untuk info produk lebih lanjut." },
  { label: "Bantuan", type: "button", reply_message: "Tim kami siap membantu Anda. Silakan tinggalkan pesan." },
];

function escHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "80";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

function escMenuItem(item: MenuItem): MenuItem {
  const escaped: MenuItem = { label: escHtml(item.label), type: item.type };
  if (item.type === "button" && item.reply_message) {
    escaped.reply_message = escHtml(item.reply_message);
  }
  if (item.type === "list" && item.list_options) {
    escaped.list_options = item.list_options.map((o) => ({
      label: escHtml(o.label),
      reply_message: escHtml(o.reply_message),
    }));
  }
  if (item.type === "flow" && item.flow_fields) {
    escaped.flow_fields = item.flow_fields.map((f) => ({
      label: escHtml(f.label),
      placeholder: escHtml(f.placeholder),
    }));
  }
  if (item.type === "carousel" && item.carousel_items) {
    escaped.carousel_items = item.carousel_items.map((c) => ({
      title: escHtml(c.title),
      subtitle: escHtml(c.subtitle),
      price: escHtml(c.price),
      reply_message: escHtml(c.reply_message),
    }));
  }
  return escaped;
}

function renderListSheet(item: MenuItem, idx: number): string {
  const rows = (item.list_options || [])
    .map((opt, i) => `<div class="list-row" onclick="selectListOption(${idx}, ${i})">${opt.label}</div>`)
    .join("\n        ");

  return `
    <div class="list-sheet" id="list-sheet-${idx}">
      <div class="list-sheet-backdrop" onclick="closeList(${idx})"></div>
      <div class="list-sheet-panel">
        <div class="list-sheet-header">${item.label}</div>
        <div class="list-sheet-body">
        ${rows}
        </div>
        <button class="list-sheet-cancel" onclick="closeList(${idx})">Batal</button>
      </div>
    </div>`;
}

// Menu utama maksimal nampilin MAX_DIRECT_BUTTONS tombol langsung. Kalau menu_items lebih
// banyak dari itu, cuma 2 tombol pertama yang tetap tampil apa adanya (tipe aslinya dipertahankan),
// sisanya dibungkus jadi satu "See All Options" tambahan -- terpisah dari mekanisme tipe "list"
// buatan AI (yang sub-opsinya memang konten sendiri, bukan overflow tombol lain).
const MAX_DIRECT_BUTTONS = 3;
const OVERFLOW_VISIBLE_COUNT = 2;

function renderOverflowSheet(items: { item: MenuItem; i: number }[]): string {
  const rows = items
    .map(({ item, i }) => `<div class="list-row" onclick="selectOverflowItem(${i})">${item.label}</div>`)
    .join("\n        ");

  return `
    <div class="list-sheet" id="list-sheet-overflow">
      <div class="list-sheet-backdrop" onclick="closeList('overflow')"></div>
      <div class="list-sheet-panel">
        <div class="list-sheet-header">Menu Lainnya</div>
        <div class="list-sheet-body">
        ${rows}
        </div>
        <button class="list-sheet-cancel" onclick="closeList('overflow')">Batal</button>
      </div>
    </div>`;
}

function renderFlowOverlay(item: MenuItem, idx: number): string {
  const fields = item.flow_fields || [];

  // Semua field ditampilkan sekaligus di satu layar (bukan satu field per step)
  // supaya sesuai pola WA Flow asli: form -> submit -> pesan konfirmasi di chat.
  const fieldBlocks = fields
    .map(
      (f, i) => `
      <div class="flow-field">
        <label>${f.label}</label>
        <input type="text" id="flow-input-${idx}-${i}" placeholder="${f.placeholder}">
      </div>`
    )
    .join("\n");

  return `
    <div class="flow-overlay" id="flow-${idx}">
      <div class="flow-header">
        <span class="flow-back" onclick="closeFlowOnly(${idx})">&#8592;</span>
        <span class="flow-title">${item.label}</span>
      </div>
      <div class="flow-body">
        ${fieldBlocks}
        <button class="flow-submit-btn" onclick="submitFlow(${idx})">Kirim</button>
      </div>
    </div>`;
}

export function chatAppTemplate(fields: ChatAppFields): string {
  const businessName = escHtml(fields.business_name || "Bisnis Anda");
  const welcomeMessage = escHtml(fields.welcome_message || "Selamat datang!");
  const menuItems = (fields.menu_items.length > 0 ? fields.menu_items : DEFAULT_MENU_ITEMS).map(escMenuItem);
  const avatarInitials = initials(fields.business_name || "80ml");

  const indexedItems = menuItems.map((item, i) => ({ item, i }));

  let directItems: { item: MenuItem; i: number }[];
  let overflowItems: { item: MenuItem; i: number }[];
  if (menuItems.length > MAX_DIRECT_BUTTONS) {
    // Slot langsung cuma buat item non-"list" -- item tipe "list" (submenu asli bikinan AI)
    // ikut dilipat ke overflow bareng sisa item, supaya gak pernah ada 2 tombol
    // "See All Options" yang tumpang tindih (satu dari tipe "list", satu dari overflow count).
    directItems = [];
    overflowItems = [];
    for (const entry of indexedItems) {
      if (directItems.length < OVERFLOW_VISIBLE_COUNT && entry.item.type !== "list") {
        directItems.push(entry);
      } else {
        overflowItems.push(entry);
      }
    }
  } else {
    directItems = indexedItems;
    overflowItems = [];
  }

  const menuButtons = directItems
    // tombol tipe "list" selalu ditaruh paling akhir dibanding tombol lain,
    // walau posisinya lebih awal di menuItems (permintaan produk, bukan bug data).
    .slice()
    .sort((a, b) => (a.item.type === "list" ? 1 : 0) - (b.item.type === "list" ? 1 : 0))
    .map(({ item, i }) => {
      const content =
        item.type === "list" ? `${HAMBURGER_SVG}<span>See All Options</span>` : item.label;
      const classes = item.type === "list" ? "qr-btn qr-btn-list" : "qr-btn";
      return `<button class="${classes}" onclick="openMenuItem(${i})">${content}</button>`;
    })
    .concat(
      overflowItems.length > 0
        ? [
            `<button class="qr-btn qr-btn-list" onclick="openList('overflow')">${HAMBURGER_SVG}<span>See All Options</span></button>`,
          ]
        : []
    )
    .join("\n        ");

  const listSheets = menuItems
    .map((item, i) => (item.type === "list" ? renderListSheet(item, i) : ""))
    .join("\n");

  const overflowSheet = overflowItems.length > 0 ? renderOverflowSheet(overflowItems) : "";

  const flowOverlays = menuItems
    .map((item, i) => (item.type === "flow" ? renderFlowOverlay(item, i) : ""))
    .join("\n");

  // aman disisipkan ke <script>: hasil escHtml di atas cuma pakai entity HTML (bukan raw "</"),
  // jadi tidak perlu escaping tambahan buat context JS string di sini.
  const menuItemsJson = JSON.stringify(menuItems);

  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${businessName} - Chat Simulator</title>
<style>
  *, *::before, *::after { margin: 0; padding: 0; box-sizing: border-box; }

  body {
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif;
    min-height: 100vh;
    display: flex;
    justify-content: center;
    align-items: center;
    padding: 24px;
    background: #fff;
  }

  .phone {
    width: 393px;
    height: 852px;
    border-radius: 50px;
    background: #1a1a1a;
    box-shadow: 0 0 0 1px #555, 0 0 0 3px #222, 0 30px 90px rgba(0,0,0,.55);
    overflow: hidden;
    display: flex;
    flex-direction: column;
    position: relative;
  }

  .dyn-island {
    position: absolute;
    top: 12px; left: 50%;
    transform: translateX(-50%);
    width: 126px; height: 37px;
    background: #000;
    border-radius: 20px;
    z-index: 200;
  }

  .statusbar {
    background: #075e54;
    color: #fff;
    padding: 16px 24px 8px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 13px;
    font-weight: 600;
    flex-shrink: 0;
  }
  .sb-right { display: flex; gap: 6px; align-items: center; }

  .appbar {
    background: #075e54;
    padding: 6px 14px 10px;
    display: flex;
    align-items: center;
    gap: 11px;
    color: #fff;
    flex-shrink: 0;
  }
  .ab-back { font-size: 22px; cursor: pointer; line-height: 1; }
  .ab-avatar {
    width: 40px; height: 40px;
    border-radius: 50%;
    background: linear-gradient(135deg, #0d47a1, #1976d2);
    display: flex; align-items: center; justify-content: center;
    font-weight: 700; font-size: 13px; color: #fff;
    flex-shrink: 0;
    letter-spacing: .5px;
  }
  .ab-info { flex: 1; }
  .ab-name { font-weight: 600; font-size: 15.5px; line-height: 1.2; }
  .ab-sub  { font-size: 12px; opacity: .8; }
  .ab-actions { display: flex; gap: 18px; }

  .chat {
    flex: 1;
    overflow-y: auto;
    overflow-x: hidden;
    padding: 10px 10px 8px;
    display: flex;
    flex-direction: column;
    gap: 2px;
    background-color: #e5ddd5;
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='80' height='80'%3E%3Cpath d='M0 0h80v80H0z' fill='none'/%3E%3Ccircle cx='40' cy='40' r='1' fill='rgba(0,0,0,.04)'/%3E%3C/svg%3E");
  }
  .chat::-webkit-scrollbar { width: 4px; }
  .chat::-webkit-scrollbar-thumb { background: rgba(0,0,0,.15); border-radius: 2px; }

  .date-chip {
    align-self: center;
    background: rgba(225,245,254,.92);
    color: #555;
    font-size: 12px;
    padding: 4px 12px;
    border-radius: 8px;
    margin: 6px 0 10px;
  }

  .row { display: flex; flex-direction: column; margin-bottom: 3px; }
  .row.in  { align-items: flex-start; }
  .row.out { align-items: flex-end; }

  .bubble {
    max-width: 82%;
    min-width: 0;
    border-radius: 8px;
    font-size: 13.5px;
    line-height: 1.5;
    word-break: break-word;
    position: relative;
  }
  .row.in  .bubble { background: #fff; border-top-left-radius: 0; }
  .row.out .bubble { background: #dcf8c6; border-top-right-radius: 0; }

  .row.in .bubble::before {
    content: '';
    position: absolute;
    top: 0; left: -7px;
    width: 7px; height: 13px;
    background: #fff;
    clip-path: polygon(100% 0, 100% 100%, 0 0);
  }
  .row.out .bubble::before {
    content: '';
    position: absolute;
    top: 0; right: -7px;
    width: 7px; height: 13px;
    background: #dcf8c6;
    clip-path: polygon(0 0, 0 100%, 100% 0);
  }

  .bubble-body { padding: 8px 10px 6px; }
  .bubble-body strong { font-weight: 700; }

  .ts {
    display: flex;
    justify-content: flex-end;
    align-items: center;
    gap: 3px;
    font-size: 11px;
    color: #aaa;
    margin-top: 3px;
  }
  .row.out .ts { color: #6abf69; }

  .qr-wrap {
    width: 82%;
    display: flex;
    flex-direction: column;
    gap: 1px;
    margin-top: 1px;
  }
  .qr-btn {
    background: #fff;
    border: none;
    border-radius: 8px;
    padding: 10px 14px;
    font-size: 14px;
    font-weight: 600;
    color: #128C7E;
    cursor: pointer;
    text-align: center;
    width: 100%;
  }
  .qr-btn:hover  { background: #f0faf8; }
  .qr-btn:active { background: #e0f5f1; }
  .qr-btn-list {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
  }

  .typing { display: flex; gap: 4px; padding: 10px 12px; }
  .dot {
    width: 7px; height: 7px;
    border-radius: 50%;
    background: #b0bec5;
    animation: bounce 1.3s infinite ease-in-out;
  }
  .dot:nth-child(2) { animation-delay: .18s; }
  .dot:nth-child(3) { animation-delay: .36s; }
  @keyframes bounce {
    0%, 80%, 100% { transform: translateY(0); opacity: .6; }
    40% { transform: translateY(-6px); opacity: 1; }
  }

  .inputbar {
    background: #f0f2f5;
    padding: 7px 10px 10px;
    display: flex;
    align-items: center;
    gap: 8px;
    flex-shrink: 0;
  }
  .ib-emoji { font-size: 24px; cursor: pointer; }
  .ib-field {
    flex: 1;
    background: #fff;
    border: none; outline: none;
    border-radius: 22px;
    padding: 9px 16px;
    font-size: 15px;
    color: #333;
    font-family: inherit;
  }
  .ib-field::placeholder { color: #bbb; }
  .ib-send {
    width: 44px; height: 44px;
    border-radius: 50%;
    background: #128C7E;
    border: none; cursor: pointer;
    display: flex; align-items: center; justify-content: center;
    flex-shrink: 0;
  }

  /* ─── Carousel ─────────────────────── */
  .carousel-wrap {
    display: flex;
    gap: 10px;
    overflow-x: auto;
    padding: 4px 2px 6px;
    margin-top: 6px;
    width: 88%;
    scroll-snap-type: x mandatory;
  }
  .carousel-wrap::-webkit-scrollbar { height: 0; }
  .carousel-card {
    flex: 0 0 132px;
    background: #fff;
    border-radius: 10px;
    border: 1px solid #eee;
    padding: 10px;
    scroll-snap-align: start;
    box-shadow: 0 1px 3px rgba(0,0,0,.06);
  }
  .cc-thumb {
    width: 100%; height: 70px;
    border-radius: 8px;
    background: linear-gradient(135deg, #e0f2f1, #b2dfdb);
    margin-bottom: 8px;
  }
  .cc-title { font-size: 12.5px; font-weight: 700; color: #111; margin-bottom: 2px; line-height: 1.3; }
  .cc-subtitle { font-size: 11px; color: #777; margin-bottom: 6px; line-height: 1.3; }
  .cc-price { font-size: 12.5px; font-weight: 700; color: #128C7E; margin-bottom: 8px; }
  .cc-btn {
    width: 100%;
    background: #128C7E;
    color: #fff;
    border: none;
    border-radius: 6px;
    padding: 6px;
    font-size: 11.5px;
    font-weight: 600;
    cursor: pointer;
  }
  .cc-btn:hover { background: #0f7a6f; }

  /* ─── List Message (bottom sheet) ──── */
  .list-sheet {
    position: absolute;
    inset: 0;
    z-index: 250;
    display: flex;
    align-items: flex-end;
    visibility: hidden;
    pointer-events: none;
  }
  .list-sheet.open { visibility: visible; pointer-events: auto; }
  .list-sheet-backdrop {
    position: absolute;
    inset: 0;
    background: rgba(0,0,0,0);
    transition: background-color 200ms ease;
  }
  .list-sheet.open .list-sheet-backdrop { background: rgba(0,0,0,.4); }
  .list-sheet-panel {
    position: relative;
    width: 100%;
    background: #fff;
    border-radius: 16px 16px 0 0;
    max-height: 62%;
    display: flex;
    flex-direction: column;
    transform: translateY(100%);
    transition: transform 250ms ease;
  }
  .list-sheet.open .list-sheet-panel { transform: translateY(0); }
  .list-sheet-header {
    padding: 14px 18px 10px;
    font-weight: 700;
    font-size: 15px;
    color: #111;
    border-bottom: 1px solid #eee;
    flex-shrink: 0;
  }
  .list-sheet-body { overflow-y: auto; }
  .list-row {
    padding: 14px 18px;
    font-size: 14.5px;
    font-weight: 600;
    color: #128C7E;
    border-bottom: 1px solid #f2f2f2;
    cursor: pointer;
  }
  .list-row:active { background: #f5f5f5; }
  .list-sheet-cancel {
    margin: 10px 16px 14px;
    padding: 12px;
    border-radius: 10px;
    background: #f0f2f5;
    border: none;
    font-weight: 600;
    font-size: 14px;
    color: #444;
    cursor: pointer;
    flex-shrink: 0;
  }

  /* ─── Flow overlay ─────────────────── */
  .flow-overlay {
    position: absolute;
    inset: 0;
    z-index: 260;
    background: #f7f7f7;
    display: flex;
    flex-direction: column;
    transform: translateX(100%);
    transition: transform 250ms ease;
  }
  .flow-overlay.open { transform: translateX(0); }
  .flow-header {
    background: #075e54;
    color: #fff;
    padding: 16px 14px;
    display: flex;
    align-items: center;
    gap: 12px;
    flex-shrink: 0;
  }
  .flow-back { cursor: pointer; font-size: 20px; line-height: 1; }
  .flow-title { font-weight: 600; font-size: 15.5px; }
  .flow-body { flex: 1; overflow-y: auto; padding: 20px 18px; display: flex; flex-direction: column; gap: 14px; }
  .flow-field label { font-size: 12.5px; color: #555; margin-bottom: 5px; display: block; font-weight: 600; }
  .flow-field input {
    width: 100%;
    border: 1px solid #ddd;
    border-radius: 8px;
    padding: 10px 12px;
    font-size: 14px;
    font-family: inherit;
    background: #fff;
  }
  .flow-field input:focus { outline: none; border-color: #128C7E; }
  .flow-submit-btn {
    margin-top: auto;
    background: #128C7E;
    color: #fff;
    border: none;
    border-radius: 10px;
    padding: 12px;
    font-weight: 600;
    font-size: 14px;
    cursor: pointer;
  }
  .flow-submit-btn:hover { background: #0f7a6f; }
  .flow-summary-row {
    display: flex;
    justify-content: space-between;
    gap: 10px;
    font-size: 13.5px;
    padding: 10px 0;
    border-bottom: 1px solid #eee;
    color: #333;
  }
  .flow-summary-row b { color: #075e54; text-align: right; }
  /* ─── Bubble konfirmasi flow (di dalam chat, bukan overlay) ─── */
  .flow-confirm-bubble .bubble-body { padding: 10px 12px 8px; }
  .flow-confirm-title { font-weight: 700; margin-bottom: 8px; font-size: 14px; }
  .flow-confirm-actions {
    display: flex;
    flex-direction: column;
    margin: 8px -10px -6px;
    border-top: 1px solid #ececec;
  }
  .flow-confirm-btn, .flow-back-btn {
    background: none;
    border: none;
    border-top: 1px solid #ececec;
    padding: 10px;
    font-size: 13.5px;
    font-weight: 600;
    color: #128C7E;
    cursor: pointer;
    width: 100%;
    font-family: inherit;
  }
  .flow-confirm-actions .flow-confirm-btn { border-top: none; }
  .flow-confirm-btn:hover, .flow-back-btn:hover { background: #f5f5f5; }
</style>
</head>
<body>

<div class="phone">
  <div class="dyn-island"></div>

  <div class="statusbar">
    <span>9:41</span>
    <div style="width:130px"></div>
    <div class="sb-right">
      <svg width="17" height="12" viewBox="0 0 17 12" fill="white">
        <rect x="0" y="7" width="3" height="5" rx=".8"/>
        <rect x="4.5" y="4.5" width="3" height="7.5" rx=".8"/>
        <rect x="9" y="2" width="3" height="10" rx=".8"/>
        <rect x="13.5" y="0" width="3" height="12" rx=".8" opacity=".3"/>
      </svg>
      <svg width="16" height="12" viewBox="0 0 16 12" fill="white">
        <path d="M8 9.5a1.5 1.5 0 100 3 1.5 1.5 0 000-3z"/>
        <path d="M4.5 6.8A5 5 0 0111.5 6.8" stroke="white" stroke-width="1.5" fill="none" stroke-linecap="round"/>
        <path d="M1.8 4A8.5 8.5 0 0114.2 4" stroke="white" stroke-width="1.5" fill="none" stroke-linecap="round"/>
      </svg>
      <svg width="26" height="13" viewBox="0 0 26 13" fill="white">
        <rect x=".75" y=".75" width="21.5" height="11.5" rx="2.5" stroke="white" stroke-width="1.5" fill="none"/>
        <rect x="23" y="4" width="2.5" height="5" rx="1.25"/>
        <rect x="2.5" y="2.5" width="16" height="8" rx="1.5"/>
      </svg>
    </div>
  </div>

  <div class="appbar">
    <span class="ab-back">&#8592;</span>
    <div class="ab-avatar">${avatarInitials}</div>
    <div class="ab-info">
      <div class="ab-name">${businessName}</div>
      <div class="ab-sub">online</div>
    </div>
    <div class="ab-actions">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <polygon points="23 7 16 12 23 17 23 7"/>
        <rect x="1" y="5" width="15" height="14" rx="2" ry="2"/>
      </svg>
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07 19.5 19.5 0 01-6-6 19.79 19.79 0 01-3.07-8.67A2 2 0 014.11 2h3a2 2 0 012 1.72c.127.96.361 1.903.7 2.81a2 2 0 01-.45 2.11L8.09 9.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0122 16.92z"/>
      </svg>
      <svg width="21" height="21" viewBox="0 0 24 24" fill="white">
        <circle cx="12" cy="5"  r="1.6"/>
        <circle cx="12" cy="12" r="1.6"/>
        <circle cx="12" cy="19" r="1.6"/>
      </svg>
    </div>
  </div>

  <div class="chat" id="chat">
    <div class="date-chip">Hari ini</div>

    <div class="row in" id="r-welcome">
      <div class="bubble">
        <div class="bubble-body">
          ${welcomeMessage}
          <div class="ts">09:41</div>
        </div>
      </div>
      <div class="qr-wrap">
        ${menuButtons}
      </div>
    </div>
  </div>

  <div class="inputbar">
    <span class="ib-emoji">&#128522;</span>
    <input class="ib-field" type="text" placeholder="Message" disabled>
    <button class="ib-send">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="white">
        <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/>
      </svg>
    </button>
  </div>

  ${listSheets}
  ${overflowSheet}
  ${flowOverlays}
</div>

<script>
  var MENU_ITEMS = ${menuItemsJson};
  var chat = document.getElementById('chat');

  function scrollToBottom() { chat.scrollTop = chat.scrollHeight; }

  function escVal(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function appendOutBubble(text) {
    var row = document.createElement('div');
    row.className = 'row out';
    row.innerHTML = '<div class="bubble"><div class="bubble-body">' + text + '<div class="ts">09:41</div></div></div>';
    chat.appendChild(row);
    scrollToBottom();
  }

  function backToMenuHtml() {
    return '<div class="qr-wrap"><button class="qr-btn" onclick="backToMenu(this)">&#8592; Kembali ke Menu Utama</button></div>';
  }

  function replyBubble(message, fallbackLabel) {
    var text = message ? message : ('Terima kasih! Ini placeholder respons untuk <strong>' + fallbackLabel + '</strong>. (Detail konten menyusul di fase pengembangan template berikutnya.)');
    return '<div class="bubble"><div class="bubble-body">' + text + '<div class="ts">09:41</div></div></div>' + backToMenuHtml();
  }

  function appendTypingThenReply(replyHtml) {
    var typingRow = document.createElement('div');
    typingRow.className = 'row in';
    typingRow.innerHTML = '<div class="bubble"><div class="typing"><div class="dot"></div><div class="dot"></div><div class="dot"></div></div></div>';
    chat.appendChild(typingRow);
    scrollToBottom();

    setTimeout(function () {
      typingRow.remove();
      var replyRow = document.createElement('div');
      replyRow.className = 'row in';
      replyRow.innerHTML = replyHtml;
      chat.appendChild(replyRow);
      scrollToBottom();
    }, 1200);
  }

  function backToMenu(btn) {
    btn.closest('.row').remove();
  }

  function openMenuItem(idx) {
    var item = MENU_ITEMS[idx];
    if (item.type === 'list') return openList(idx);
    if (item.type === 'flow') return openFlow(idx);
    if (item.type === 'carousel') return openCarousel(idx);
    return selectMenu(idx);
  }

  function selectMenu(idx) {
    var item = MENU_ITEMS[idx];
    appendOutBubble(item.label);
    appendTypingThenReply(replyBubble(item.reply_message, item.label));
  }

  /* ---- List Message ---- */
  function openList(idx) {
    var sheet = document.getElementById('list-sheet-' + idx);
    if (sheet) sheet.classList.add('open');
  }
  function closeList(idx) {
    var sheet = document.getElementById('list-sheet-' + idx);
    if (sheet) sheet.classList.remove('open');
  }
  function selectOverflowItem(idx) {
    closeList('overflow');
    openMenuItem(idx);
  }
  function selectListOption(idx, optIdx) {
    closeList(idx);
    var item = MENU_ITEMS[idx];
    var option = item.list_options[optIdx];
    appendOutBubble(option.label);
    appendTypingThenReply(replyBubble(option.reply_message, option.label));
  }

  /* ---- Carousel ---- */
  function openCarousel(idx) {
    var item = MENU_ITEMS[idx];
    appendOutBubble(item.label);

    var typingRow = document.createElement('div');
    typingRow.className = 'row in';
    typingRow.innerHTML = '<div class="bubble"><div class="typing"><div class="dot"></div><div class="dot"></div><div class="dot"></div></div></div>';
    chat.appendChild(typingRow);
    scrollToBottom();

    setTimeout(function () {
      typingRow.remove();

      var cardsHtml = item.carousel_items.map(function (c, i) {
        return '<div class="carousel-card"><div class="cc-thumb"></div><div class="cc-title">' + c.title + '</div><div class="cc-subtitle">' + c.subtitle + '</div><div class="cc-price">' + c.price + '</div><button class="cc-btn" onclick="selectCarouselItem(' + idx + ',' + i + ')">Pilih</button></div>';
      }).join('');

      var replyRow = document.createElement('div');
      replyRow.className = 'row in';
      replyRow.innerHTML = '<div class="bubble"><div class="bubble-body">Berikut pilihan untuk <strong>' + item.label + '</strong>:<div class="ts">09:41</div></div></div><div class="carousel-wrap">' + cardsHtml + '</div>' + backToMenuHtml();
      chat.appendChild(replyRow);
      scrollToBottom();
    }, 1200);
  }
  function selectCarouselItem(idx, cardIdx) {
    var item = MENU_ITEMS[idx];
    var card = item.carousel_items[cardIdx];
    appendOutBubble(card.title);
    appendTypingThenReply(replyBubble(card.reply_message, card.title + ' (' + card.price + ')'));
  }

  /* ---- Flow ---- */
  // Submit langsung nutup overlay & post bubble konfirmasi ke chat (bukan step
  // "sukses" di dalam overlay) -- meniru pola WA Flow asli: isi form -> submit
  // -> flow ketutup -> pesan konfirmasi + tombol Konfirmasi/Kembali muncul di chat.
  function openFlow(idx) {
    var overlay = document.getElementById('flow-' + idx);
    if (overlay) overlay.classList.add('open');
  }
  function closeFlowOnly(idx) {
    var overlay = document.getElementById('flow-' + idx);
    if (overlay) overlay.classList.remove('open');
  }
  function submitFlow(idx) {
    var item = MENU_ITEMS[idx];
    var overlay = document.getElementById('flow-' + idx);
    var rows = '';
    item.flow_fields.forEach(function (f, i) {
      var input = overlay.querySelector('#flow-input-' + idx + '-' + i);
      var val = input && input.value.trim() ? escVal(input.value.trim()) : '-';
      rows += '<div class="flow-summary-row"><span>' + f.label + '</span><b>' + val + '</b></div>';
    });

    closeFlowOnly(idx);
    appendOutBubble(item.label);

    appendTypingThenReply(
      '<div class="bubble flow-confirm-bubble">' +
        '<div class="bubble-body">' +
          '<div class="flow-confirm-title">&#128276; Konfirmasi ' + item.label + '</div>' +
          rows +
          '<div class="ts">09:41</div>' +
        '</div>' +
        '<div class="flow-confirm-actions">' +
          '<button class="flow-confirm-btn" onclick="confirmFlow(' + idx + ', this)">Konfirmasi</button>' +
          '<button class="flow-back-btn" onclick="reopenFlow(' + idx + ', this)">&#8592; Kembali</button>' +
        '</div>' +
      '</div>'
    );
  }
  function confirmFlow(idx, btn) {
    var item = MENU_ITEMS[idx];
    var row = btn.closest('.row');
    if (!row) return;
    row.innerHTML = '<div class="bubble"><div class="bubble-body"><strong>' + item.label + '</strong> berhasil diproses. &#10003;<div class="ts">09:41</div></div></div>' + backToMenuHtml();
    scrollToBottom();
  }
  function reopenFlow(idx, btn) {
    var row = btn.closest('.row');
    if (row) row.remove();
    openFlow(idx);
  }
</script>
</body>
</html>`;
}

// ─────────────────────────────────────────────────────────────────────────
// Landing page: browser-frame wireframe (hero, fitur, form kontak/signup).
// Layout & interaksi sengaja independen dari chat-app (beda konteks: 1 halaman
// scroll, bukan multi-screen chat), tapi reuse escHtml yang sama di atas.
// ─────────────────────────────────────────────────────────────────────────

function escLandingFields(fields: LandingPageFields): LandingPageFields {
  return {
    ...fields,
    business_name: escHtml(fields.business_name),
    headline: escHtml(fields.headline),
    subheadline: escHtml(fields.subheadline),
    cta_label: escHtml(fields.cta_label),
    features: fields.features.map((f) => ({ title: escHtml(f.title), description: escHtml(f.description) })),
    form_title: escHtml(fields.form_title),
    form_fields: fields.form_fields.map((f) => ({ label: escHtml(f.label), placeholder: escHtml(f.placeholder) })),
    form_submit_label: escHtml(fields.form_submit_label),
  };
}

export function landingPageTemplate(rawFields: LandingPageFields): string {
  const fields = escLandingFields(rawFields);
  const businessName = fields.business_name || "Bisnis Anda";
  const urlSlug = (rawFields.business_name || "bisnisanda").toLowerCase().replace(/[^a-z0-9]+/g, "") || "bisnisanda";

  const featureCards = fields.features
    .map(
      (f) => `
        <div class="lp-feature-card">
          <div class="lp-feature-icon"></div>
          <div class="lp-feature-title">${f.title}</div>
          <div class="lp-feature-desc">${f.description}</div>
        </div>`
    )
    .join("\n");

  const formInputs = fields.form_fields
    .map(
      (f, i) => `
        <div class="lp-form-field">
          <label>${f.label}</label>
          <input type="text" id="lp-input-${i}" placeholder="${f.placeholder}">
        </div>`
    )
    .join("\n");

  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${businessName} - Landing Page</title>
<style>
  *, *::before, *::after { margin: 0; padding: 0; box-sizing: border-box; }

  body {
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif;
    min-height: 100vh;
    display: flex;
    justify-content: center;
    align-items: center;
    padding: 24px;
    background: #f1f5f9;
  }

  .browser-frame {
    width: 100%;
    max-width: 960px;
    height: 640px;
    background: #fff;
    border-radius: 14px;
    box-shadow: 0 0 0 1px #e2e8f0, 0 30px 90px rgba(15,23,42,.18);
    overflow: hidden;
    display: flex;
    flex-direction: column;
  }

  .browser-bar {
    flex-shrink: 0;
    background: #e5e7eb;
    padding: 10px 14px;
    display: flex;
    align-items: center;
    gap: 14px;
  }
  .browser-dots { display: flex; gap: 6px; flex-shrink: 0; }
  .browser-dots span { width: 11px; height: 11px; border-radius: 50%; display: block; }
  .browser-dots span:nth-child(1) { background: #ff5f57; }
  .browser-dots span:nth-child(2) { background: #febc2e; }
  .browser-dots span:nth-child(3) { background: #28c840; }
  .browser-url {
    flex: 1;
    background: #fff;
    border-radius: 6px;
    padding: 6px 12px;
    font-size: 12px;
    color: #64748b;
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .browser-url svg { flex-shrink: 0; }

  .lp-body { flex: 1; overflow-y: auto; }
  .lp-body::-webkit-scrollbar { width: 6px; }
  .lp-body::-webkit-scrollbar-thumb { background: #e2e8f0; border-radius: 3px; }

  .lp-hero {
    text-align: center;
    padding: 64px 40px 56px;
    background: linear-gradient(180deg, #eef2ff, #fff);
  }
  .lp-headline { font-size: 32px; font-weight: 800; color: #0f172a; line-height: 1.25; max-width: 620px; margin: 0 auto 14px; }
  .lp-subheadline { font-size: 15.5px; color: #475569; max-width: 480px; margin: 0 auto 26px; line-height: 1.6; }
  .lp-cta-btn {
    background: #4f46e5;
    color: #fff;
    border: none;
    border-radius: 10px;
    padding: 13px 28px;
    font-size: 14.5px;
    font-weight: 700;
    cursor: pointer;
  }
  .lp-cta-btn:hover { background: #4338ca; }

  .lp-features {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
    gap: 20px;
    padding: 48px 48px 8px;
  }
  .lp-feature-card {
    background: #f8fafc;
    border: 1px solid #f1f5f9;
    border-radius: 12px;
    padding: 20px;
  }
  .lp-feature-icon {
    width: 34px; height: 34px;
    border-radius: 9px;
    background: linear-gradient(135deg, #6366f1, #a855f7);
    margin-bottom: 12px;
  }
  .lp-feature-title { font-size: 14.5px; font-weight: 700; color: #0f172a; margin-bottom: 6px; }
  .lp-feature-desc { font-size: 13px; color: #64748b; line-height: 1.55; }

  .lp-form-section { padding: 48px; display: flex; justify-content: center; }
  .lp-form-card {
    width: 100%;
    max-width: 380px;
    background: #f8fafc;
    border: 1px solid #f1f5f9;
    border-radius: 14px;
    padding: 26px;
  }
  .lp-form-title { font-size: 17px; font-weight: 700; color: #0f172a; margin-bottom: 18px; text-align: center; }
  .lp-form-field { margin-bottom: 14px; }
  .lp-form-field label { font-size: 12px; font-weight: 600; color: #475569; margin-bottom: 5px; display: block; }
  .lp-form-field input {
    width: 100%;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    padding: 10px 12px;
    font-size: 13.5px;
    font-family: inherit;
    background: #fff;
  }
  .lp-form-field input:focus { outline: none; border-color: #4f46e5; }
  .lp-form-submit-btn {
    width: 100%;
    background: #4f46e5;
    color: #fff;
    border: none;
    border-radius: 9px;
    padding: 12px;
    font-weight: 700;
    font-size: 14px;
    cursor: pointer;
    margin-top: 4px;
  }
  .lp-form-submit-btn:hover { background: #4338ca; }

  .lp-success-icon {
    width: 44px; height: 44px;
    border-radius: 50%;
    background: #dcfce7;
    color: #16a34a;
    display: flex; align-items: center; justify-content: center;
    font-size: 20px;
    margin: 0 auto 12px;
  }
  .lp-success-title { font-size: 15.5px; font-weight: 700; color: #0f172a; text-align: center; margin-bottom: 6px; }
  .lp-success-desc { font-size: 13px; color: #64748b; text-align: center; line-height: 1.6; margin-bottom: 18px; }
  .lp-reset-btn {
    width: 100%;
    background: none;
    border: 1px solid #e2e8f0;
    border-radius: 9px;
    padding: 10px;
    font-weight: 600;
    font-size: 13px;
    color: #475569;
    cursor: pointer;
  }
  .lp-reset-btn:hover { background: #f1f5f9; }
</style>
</head>
<body>

<div class="browser-frame">
  <div class="browser-bar">
    <div class="browser-dots"><span></span><span></span><span></span></div>
    <div class="browser-url">
      <svg width="11" height="12" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0110 0v4"/></svg>
      ${urlSlug}.com
    </div>
  </div>

  <div class="lp-body">
    <div class="lp-hero">
      <div class="lp-headline">${fields.headline || businessName}</div>
      <div class="lp-subheadline">${fields.subheadline}</div>
      <button class="lp-cta-btn" onclick="document.getElementById('lp-form-section').scrollIntoView({behavior:'smooth'})">${fields.cta_label}</button>
    </div>

    <div class="lp-features">
      ${featureCards}
    </div>

    <div class="lp-form-section" id="lp-form-section">
      <div class="lp-form-card" id="lp-form-card">
        <div class="lp-form-title">${fields.form_title}</div>
        <form onsubmit="return submitLandingForm(event)">
          ${formInputs}
          <button type="submit" class="lp-form-submit-btn">${fields.form_submit_label}</button>
        </form>
      </div>
    </div>
  </div>
</div>

<script>
  var LP_FORM_CARD_HTML = document.getElementById('lp-form-card').innerHTML;

  function submitLandingForm(e) {
    e.preventDefault();
    var card = document.getElementById('lp-form-card');
    card.innerHTML =
      '<div class="lp-success-icon">&#10003;</div>' +
      '<div class="lp-success-title">Terima kasih!</div>' +
      '<div class="lp-success-desc">Data Anda sudah kami terima. Tim kami akan segera menghubungi Anda.</div>' +
      '<button class="lp-reset-btn" onclick="resetLandingForm()">&#8592; Kirim lagi</button>';
    return false;
  }

  function resetLandingForm() {
    document.getElementById('lp-form-card').innerHTML = LP_FORM_CARD_HTML;
  }
</script>
</body>
</html>`;
}

export function renderWireframeTemplate(fields: GeneratedFields): string {
  return fields.category === "landing_page" ? landingPageTemplate(fields) : chatAppTemplate(fields);
}
