# PRD — 80ml

**Status:** Draft v0.2 — Scope MVP terkonfirmasi
**Owner:** Imad Waulat
**Terakhir diupdate:** 2026-07-08

---

## 1. Ringkasan

80ml adalah tool yang generate kode HTML untuk kebutuhan **wireframing, mockup, dan prototyping** — dipakai lintas peran (PM, UI/UX designer, developer, tim bisnis) untuk mempresentasikan ide atau hasil kerjaan ke client/stakeholder, tanpa harus nulis kode dari nol.

Nama "80ml" adalah plesetan dari `.html` — dibaca "eightyml".

## 2. Latar Belakang / Masalah

- Membuat wireframe/mockup interaktif (bukan cuma static image) butuh effort teknis: HTML/CSS/JS, state management sederhana, styling per platform (web/iOS/Android/chat app).
- Tools generatif yang ada sekarang (v0, Bolt, Figma Make, UIzard) condong ke arah **production-ready code** atau **static design file** — bukan spesifik untuk kebutuhan **presentasi cepat ke client** dalam bentuk mockup yang bisa diklik langsung di browser tanpa setup apa pun.
- Proses manual saat ini (lihat project `mockupwhatsapp`) menunjukkan pola berulang: single HTML file, no dependencies, banyak screen/overlay yang saling terhubung, dan rawan bug struktural (contoh: div depth mismatch yang bikin elemen ter-nest salah dan invisible) kalau ditulis/diedit manual atau oleh AI secara bebas tanpa struktur.
- Kebutuhan ini niche, tapi validated secara langsung oleh penggunaan pribadi user pada 3+ file mockup WhatsApp yang sudah dikembangkan iteratif.

## 3. Target User

Cross-functional — satu tool, beberapa mode pemakaian:

| Peran | Kebutuhan utama |
|---|---|
| Product Manager (non-teknis) | Deskripsikan flow/ide, langsung dapet mockup HTML buat didemoin |
| UI/UX Designer | Kontrol lebih detail atas komponen, styling, visual fidelity |
| Developer | Output HTML rapi sebagai basis awal development / handoff |
| Tim Bisnis | Presentasi ide/prototype ke client tanpa perlu dev/designer dilibatkan dulu |

## 4. Diferensiasi

80ml **bukan** code generator production-ready, dan **bukan** static design tool. Positioning:

- **Fokus ke wireframing/mockup/prototyping presentasi**, bukan kode siap deploy — output-nya boleh "cukup meyakinkan untuk didemoin", nggak perlu production-grade.
- **Cross-platform template simulator**: bukan cuma chat app (WhatsApp-style), tapi juga website, mobile app (Android/iOS look & feel), dll — semua dari satu tool yang sama.
- **Template library sebagai fondasi**, bukan freeform code generation — supaya hasil konsisten, nggak gampang rusak (belajar dari bug struktural di project mockupwhatsapp), dan biaya AI lebih terkontrol.
- **Multi-screen interactive flow** sebagai unit dasar output — bukan sekadar satu halaman statis, tapi rangkaian layar yang saling terhubung lewat tombol/aksi (persis pola yang sudah terbukti kepake di mockupwhatsapp).

## 5. Prinsip Desain Produk

1. **AI mengisi struktur, bukan menulis HTML mentah bebas.** LLM (via Sumopod API, model `claude-haiku-4-5`) tugasnya: interpretasi prompt → pilih template + platform → ekstrak/isi field terstruktur (nama, wording, jumlah screen, dst). Rendering HTML final dilakukan deterministik oleh template engine, bukan oleh AI generate raw markup tiap kali.
   - *Kenapa:* konsistensi output, hindari bug struktural (div depth, overlay ter-nest salah), biaya API lebih murah & predictable.
2. **Template-first, bukan blank-canvas-first.** Setiap platform (chat simulator, website, mobile app) punya template dasar dengan struktur yang sudah teruji.
3. **Single HTML file, no dependencies** sebagai output default — gampang dibuka langsung di browser, gampang dikirim ke client (selaras dengan pola project mockupwhatsapp yang sudah jalan).

## 6. Scope MVP

### In scope
- Input: **text prompt** (deskripsi bebas). Kategori template MVP dikunci ke satu pilihan (lihat di bawah), jadi tidak ada selector kategori di UI.
- Output: kode HTML **multi-screen interactive flow**, self-contained, bisa langsung dibuka di browser.
- **1 kategori template untuk MVP (final): Chat app simulator** — basis: pola dari project mockupwhatsapp (menu, carousel, flow form/overlay, payment chain, dst). Kategori lain (Website/app flow generik, dst) masuk Fase 2 (lihat Roadmap).
- Proses generate: AI (LLM via Sumopod, model `claude-haiku-4-5`) menerjemahkan prompt → field terstruktur → template engine render HTML.
- **Guard scope-detection**: LLM call yang sama mengembalikan flag `in_scope: true/false` sekaligus dengan field ekstraksi. Kalau `false`, sistem tolak generate (tidak lanjut ke template engine) — lihat F7 & F8.
- Preview hasil generate langsung di dalam tool (browser-based).
- Output HTML bisa dilihat/di-copy (belum tentu ada tombol download di MVP — lihat Fase 2).

### Out of scope (MVP)
- Fitur **download file HTML** langsung — masuk fase berikutnya (butuh keputusan soal storage/auth).
- Autentikasi user / akun / billing.
- Kolaborasi tim (share/comment/versioning).
- Export ke format lain (Figma, image, PDF).
- Kategori template lain di luar Chat app (Website/app flow generik, Android/iOS native look, dashboard, e-commerce, dll) — masuk roadmap Fase 2.
- Upload referensi visual (screenshot/Figma import) sebagai input.
- Estimasi/benchmark biaya per-generate secara presisi — sengaja ditunda sampai ada skeleton jalan & data pemakaian real (lihat section 12).

## 7. Alur Pengguna (MVP)

1. User buka 80ml (web app). Kategori template MVP sudah dikunci ke "Chat App" (tidak ada selector, karena baru 1 kategori yang didukung).
2. User isi text prompt: deskripsi flow/ide chat app yang mau di-mockup-kan.
3. Sistem (LLM `claude-haiku-4-5`) menerjemahkan prompt → cek `in_scope` → kalau `false`, tampilkan error ke user (lihat F7/F8) dan proses berhenti di sini.
4. Kalau `in_scope: true` → sistem mengisi field terstruktur (jumlah screen, wording, nama produk, dst).
5. Template engine merender HTML multi-screen final.
6. User melihat preview interaktif di dalam tool (klik-klik antar screen seperti hasil akhirnya).
7. (Fase 2) User download file HTML.

## 8. Kebutuhan Fungsional

| # | Requirement |
|---|---|
| F1 | Sistem menyediakan 1 kategori template siap pakai saat MVP launch: **Chat app simulator** |
| F2 | User bisa input text prompt bebas untuk mendeskripsikan flow yang diinginkan |
| F3 | Sistem memanggil LLM (Sumopod API, model `claude-haiku-4-5`) untuk memetakan prompt ke template + field terstruktur, **dalam satu call yang sama** juga menghasilkan flag `in_scope: true/false` |
| F4 | Template engine merender HTML final secara deterministik dari field terstruktur (bukan AI generate markup langsung) |
| F5 | Output HTML adalah single-file, no external dependency, multi-screen dengan navigasi antar screen berfungsi |
| F6 | User bisa preview hasil generate langsung di browser tanpa perlu download dulu |
| F7 | Kalau `in_scope: false` (prompt di luar cakupan Chat app), sistem langsung menampilkan pesan error ke user **tanpa** menjalankan template engine — mencegah biaya render sia-sia |
| F8 | **Rate limit anti-abuse**: setelah 3x berturut-turut hasil `in_scope: false` (dari sesi/browser yang sama, dilacak via cookie/session — belum via akun karena MVP belum ada auth), user dikunci dari generate baru selama 10 menit. Setelah cooldown selesai, counter reset dan siklus berulang jika terulang lagi |

## 9. Kebutuhan Non-Fungsional

- **Konsistensi struktural**: hasil generate harus lolos validasi dasar (mis. HTML tag depth check) sebelum ditampilkan ke user — mencegah bug kelas "invisible overlay" yang pernah terjadi di project manual.
- **Kecepatan**: waktu generate dari submit prompt sampai preview tampil harus terasa cepat untuk demo real-time ke client (target di bawah beberapa detik — angka pasti perlu di-benchmark).
- **Biaya AI terkendali**: karena AI hanya mengisi struktur (bukan generate seluruh HTML per request), biaya per generate harus jauh lebih rendah dibanding tools yang generate freeform code.

## 10. Arsitektur (Gambaran Tingkat Tinggi)

- **Bentuk produk**: web app (SaaS) — MVP boleh jalan tanpa auth/billing dulu, tapi arsitektur disiapkan untuk nambah user account & storage di fase berikutnya.
- **Komponen utama**:
  - Frontend: form input prompt + selector template + area preview.
  - Backend: endpoint yang terima prompt → panggil LLM API (Sumopod, OpenAI-compatible endpoint `https://ai.sumopod.com/v1/chat/completions`, model `claude-haiku-4-5`) → dapat structured output (JSON field) → jalankan template engine → return HTML.
  - Template library: kumpulan template HTML per kategori/platform, dengan placeholder yang jelas (mirip pola constants `MENUS`, `PAKET_INTERNET_DATA`, dst di project mockupwhatsapp).
- **AI Integration**: LLM dipanggil lewat Sumopod (proxy OpenAI-compatible). Instruksi (termasuk skema JSON yang diminta) ditaruh di role **`user`**, BUKAN `system`.
  - ⚠️ **Temuan penting (2026-07-02)**: Sumopod nyisipin system-context bawaan (~1.5-2K token) ke semua request yang bikin model — baik `kimi-k2.6` maupun `claude-haiku-4-5` — otomatis masuk mode "coding agent" (nyoba invoke tool `bash`, nulis kode aplikasi) begitu instruksi kita taruh di role `system`, ngabaikan permintaan buat balikin JSON polos. Fix: pindahin semua instruksi ke role `user` dengan penekanan eksplisit "kamu tidak punya tool apa pun", plus kirim `tools: []` dan `tool_choice: "none"` sebagai lapis kedua. Setelah fix ini, `claude-haiku-4-5` konsisten balikin JSON bersih (tervalidasi 10/10 percobaan, ~1.7-4s per call).
  - **Model final: `claude-haiku-4-5`** (bukan `kimi-k2.6`) — riwayat keputusan ada di section 12.
  - **Retry tetap dipertahankan** di `lib/sumopod.ts` (maks 2 attempt) sebagai jaring pengaman umum kalau ada respons kosong/JSON gagal parse, meski dengan Haiku 4.5 + fix di atas kegagalan jadi jauh lebih jarang.

## 11. Metrik Keberhasilan (usulan, perlu difinalisasi)

- Jumlah generate yang berhasil menghasilkan HTML valid (lolos structural check) tanpa perlu retry.
- Waktu rata-rata dari prompt submit → preview tampil.
- Retensi pemakaian (apakah user balik generate lagi untuk ide/project lain).
- Rasio "prompt gagal dipetakan ke template" — indikator seberapa luas cakupan template dibanding kebutuhan real user.

## 12. Risiko & Pertanyaan Terbuka

| Risiko/Pertanyaan | Catatan |
|---|---|
| Cakupan template MVP | ✅ **Final**: 1 kategori dulu (Chat app simulator). Kategori lain menyusul Fase 2 setelah MVP tervalidasi |
| Fallback UX prompt di luar scope | ✅ **Final**: deteksi `in_scope` jadi bagian dari LLM call yang sama (bukan call terpisah, biar nggak dobel biaya) → langsung error kalau `false`, tanpa render. Lihat F7 |
| Rate limit anti-abuse | ✅ **Final**: 3x berturut-turut `in_scope: false` → cooldown 10 menit, tracked via session/cookie (bukan akun, karena MVP belum ada auth). Lihat F8. Trade-off: bisa di-bypass user ganti browser/incognito — acceptable buat MVP, bukan solusi final |
| Biaya API LLM (Sumopod) per generate | ⏸️ **Sengaja ditunda** — keputusan: lanjut ke skeleton coding dulu, ukur biaya real dari testing, baru putuskan perlu topup/ganti model atau tidak. Jangan blocking development karena estimasi di atas kertas |
| Riwayat keputusan model (Kimi K2.6 → Claude Haiku 4.5) | (2026-07-02) Kimi K2.6 dengan `thinking: disabled` terbukti nggak reliable — ~40-70% percobaan tetap reasoning diam-diam (`content` kosong, `finish_reason: length`, latency 10-60 detik). Ditambah retry 1x pun masih ~50% gagal total. Ganti ke **Claude Haiku 4.5** — tapi ketemu masalah baru: Sumopod nyisipin system-context bawaan yang bikin model masuk mode "coding agent" (invoke tool bash) kalau instruksi kita taruh di role `system`. Fix final: pindah instruksi ke role `user` + `tools: []` + `tool_choice: "none"` → tervalidasi 10/10 percobaan sukses, ~1.7-4s per call. Ini kemungkinan pola yang berlaku untuk model apa pun di Sumopod, bukan cuma Kimi/Haiku — dicatat di section 10 |
| Baseline `prompt_tokens` besar (~2000) per call | Dari hasil tes: request sekecil apa pun tetap kena ~2000 prompt tokens — indikasi Sumopod nyisipin system prompt/tool-definition default. Perlu dicek apakah bisa di-override/distrip — relevan pas nanti ukur biaya real (lihat baris di atas) |
| Model bisnis SaaS (pricing, free tier, dsb) | Belum dibahas — di luar scope PRD MVP ini, perlu dokumen terpisah saat mendekati fase monetisasi |
| Fitur download HTML butuh keputusan storage/hosting | Ditunda ke Fase 2, tapi perlu dipikirkan dari sekarang agar arsitektur tidak perlu rombak total |

## 13. Roadmap

- **Fase 0 (MVP)** — generate HTML multi-screen dari prompt, 1 kategori (Chat app simulator), preview in-browser, guard scope-detection + rate limit. *(scope PRD ini)*
- **Fase 1** — ✅ fitur download HTML langsung. Selesai 2026-07-10.
- **Fase 2** — tambah kategori template baru: Website/app flow generik dulu (✅ **landing page** selesai 2026-08-01, lihat log di bawah), lalu mobile app iOS/Android look, dashboard, e-commerce, dll.
- **Fase 3** — full SaaS: auth, project storage, billing, kolaborasi tim.

## 14. Log Perkembangan

> Catatan status per sesi kerja. Update section ini tiap selesai sesi (minta: "update log perkembangan di PRD").

### 2026-07-01 — Setup awal & PRD
- PRD draft ditulis, scope MVP dikonfirmasi: 1 kategori (Chat App Simulator), fallback out-of-scope + rate limit 3x/10 menit, biaya diukur belakangan.
- Akun Sumopod (AI proxy) disiapkan, `.env` dibuat, koneksi API divalidasi.

### 2026-07-02 — Skeleton jalan, model & UI di-iterasi
- **Stack**: Next.js (App Router, TypeScript) dipilih dan di-scaffold manual di root project. Struktur: `app/page.tsx` (UI), `app/api/generate/route.ts` (endpoint), `lib/sumopod.ts` (LLM client), `lib/templateEngine.ts` (render HTML deterministik), `lib/rateLimit.ts` (guard F8).
- **Model LLM final: `claude-haiku-4-5`** (lewat Sumopod, endpoint OpenAI-compatible). Riwayat: sempat pakai `kimi-k2.6` tapi `thinking: disabled`-nya nggak reliable (~40-70% gagal, lihat section 12) → pindah ke Haiku. Sempat ketemu masalah kedua (Sumopod bikin model masuk mode "coding agent" kalau instruksi di role `system`) → fix dengan pindahin instruksi ke role `user` + `tools: []`. Sekarang stabil (~1.7-4 detik per call, 10/10 percobaan sukses).
- **Template chat app**: didesain ulang total supaya persis simulator WhatsApp asli (bukan sekadar mockup generik) — reuse pattern CSS dari project `mockupwhatsapp` (dynamic island, status bar, app bar, bubble+tail, qr-btn, input bar).
- **UI tool (bukan template chat)**: awalnya kelihatan "jelek" (font textarea default browser, area preview nabrak background) — diperbaiki pakai skill `ui-ux-pro-max` (font Poppins/Open Sans, warna slate+blue, area preview di-background-matching biar nggak ada efek kotak-dalam-kotak).
- **Background phone mockup**: diubah dari gradient biru-hijau jadi putih polos, biar konsisten sama background app di sekitarnya.
- Endpoint `/api/generate` sudah tervalidasi end-to-end: in-scope prompt → render HTML benar, out-of-scope prompt → ditolak tanpa render (F7), 3x out-of-scope berturut-turut → rate limited 10 menit (F8).
- **Belum dikerjakan**: fitur download HTML (Fase 1), kategori template selain Chat App (Fase 2), estimasi biaya presisi per-generate (section 12).

### 2026-07-08 — Push ke GitHub & deploy ke Vercel
- Repo lokal di-`git init`, commit awal, push ke `https://github.com/imadwaulat/80ml` (branch `main`). `.env` tetap ke-ignore, credential tidak ikut ke-commit.
- Deploy production ke Vercel: **https://80ml.vercel.app/**. Env var (`SUMOPOD_API_KEY`, `SUMOPOD_BASE_URL`, `SUMOPOD_MODEL`) di-set manual lewat dashboard Vercel karena `.env` tidak ikut repo.
- Guard rate limit (F8) pakai cookie sisi client, jadi kompatibel dengan environment serverless Vercel tanpa perlu ubah arsitektur.

### 2026-07-10 — Fase 1 selesai: download HTML
- Tombol download ditambah di panel preview wireframe (`app/page.tsx`) — export hasil generate jadi file `.html` standalone yang bisa dibuka langsung tanpa server.
- Fase 1 di roadmap (section 13) resmi ditutup.

### 2026-07-13 — Inline editor untuk wireframe
- **Perubahan arsitektur data flow**: `/api/generate` sekarang balikin `ChatAppFields` mentah (bukan HTML pre-rendered) — rendering pindah ke client via `chatAppTemplate`, dipanggil ulang tiap field berubah (debounce ~300ms) biar preview live-update tanpa re-prompt ke AI.
- `components/WireframeEditor.tsx` ditambah: UI buat add/remove/edit menu item, tombol, dan wording langsung dari field terstruktur — pola "mutasi `ChatAppFields`, bukan DOM/HTML" ditetapkan di sini sebagai konvensi buat fitur editing berikutnya.
- `CLAUDE.md` ditambah ke repo — dokumentasi arsitektur buat sesi Claude Code berikutnya, supaya nggak perlu re-derive dari nol tiap sesi.

### 2026-07-15 — Redesign flow overlay & menu overflow
- **Flow overlay**: dari pagination satu-field-per-step jadi single-screen (semua field tampil sekaligus + satu tombol "Kirim"), submit-nya nongol sebagai chat bubble (Konfirmasi/Kembali) — niru perilaku WhatsApp Flow asli, bukan summary/success screen di dalam overlay.
- Minimum `flow_fields` dinaikkan jadi 2 (dari sebelumnya bisa 1), biar flow selalu kerasa seperti form multi-step, bukan satu input doang.
- **Menu overflow**: kalau menu item >3, cuma 2 tombol non-`list` pertama yang tampil langsung; sisanya (termasuk item `list` bikinan AI, di posisi manapun) dilipat ke satu bottom-sheet "See All Options" — supaya nggak pernah ada dua tombol gaya "See All Options" muncul bareng. Batas total menu item dinaikkan dari 6 ke 10 buat cocok sama aturan overflow ini.
- Ketemu bug halus: quote `\'` di dalam template literal `<script>` di `templateEngine.ts` kena escape duluan sama TypeScript sebelum sampai ke browser (jadi `''`, bukan `\'`) — fix-nya pakai `this` di onclick handler, bukan hand-escape string. Dicatat di `CLAUDE.md` biar nggak keulang.
- `CLAUDE.md` diupdate buat dokumentasikan arsitektur flow overlay baru dan aturan overflow menu.

### 2026-08-01 — Token usage per generate mulai diukur
- `lib/sumopod.ts`: `classifyAndExtract` sekarang balikin `{ fields, usage }` (bukan `ChatAppFields` langsung) — `usage` diambil dari field `usage` response Sumopod (`prompt_tokens`/`completion_tokens`/`total_tokens`), tipe baru `TokenUsage`.
- `app/api/generate/route.ts`: log `[80ml][usage]` ke console tiap call (server-side, keliatan di Vercel dashboard > Logs), termasuk buat request `out_of_scope` (tetap makan token walau ditolak). `usage` juga ikut dibalikin di response JSON.
- `app/page.tsx`: token count ditampilin kecil di log panel, di baris "Rendered in Xs" (mis. "1572 tokens (1355 in / 217 out)").
- Hasil tes cepat: in-scope call ~1355 prompt tokens (dekat sama estimasi ~2000 di section 12) + ~217 completion tokens. Out-of-scope call ~1342 prompt tokens (baseline besar ini konsisten buat kedua kasus, kemungkinan besar dari system-context bawaan Sumopod).
- **Belum dikerjakan**: harga per token dari Sumopod buat model `claude-haiku-4-5` belum ada, jadi biaya Rp/generate belum bisa dihitung — baru token count. Begitu ada angka harga, tinggal dikalikan dari data yang udah kelog ini.

### 2026-08-01 — Fase 2 dimulai: kategori "Landing Page"
- **Kategori template kedua resmi masuk**: selain Chat App Simulator, 80ml sekarang dukung **Landing Page** — browser-frame mockup (hero, grid fitur, form kontak/signup). Tidak ada selector kategori baru di UI — LLM auto-detect `category` (`"chat_app"` | `"landing_page"`) dari prompt bebas yang sama, konsisten sama filosofi single-input MVP.
- **Data model** (`lib/sumopod.ts`): `ChatAppFields` dan `LandingPageFields` sekarang jadi union `GeneratedFields` lewat discriminant `category`. `classifyAndExtract` balikin `{ fields: GeneratedFields, usage }`. Prompt LLM di-restrukturisasi jadi dua skema conditional (masih di role `user`, `tools: []`, `tool_choice: "none"` — quirk Sumopod nggak berubah).
- **Template engine** (`lib/templateEngine.ts`): fungsi baru `landingPageTemplate` (independen total dari `chatAppTemplate`, CSS/JS sendiri) + dispatcher `renderWireframeTemplate(fields)` yang jadi satu-satunya entry point dipanggil dari client.
- **UI**: `components/LandingPageEditor.tsx` (baru, sibling `WireframeEditor.tsx`) buat edit field landing page. Style constants (`TERM`, `inputStyle`, `smallBtnStyle`, `Field`) yang tadinya duplikat lokal di `WireframeEditor.tsx` di-extract ke `components/editorStyles.tsx` biar dipakai bareng dua editor. `app/page.tsx` render editor & ukuran iframe preview secara conditional berdasar `fields.category`.
- Baseline `prompt_tokens` naik dari ~1350-2000 ke ~2100 (instruksi lebih panjang buat dua skema) — dicatat di sini biar konsisten sama pemantauan biaya yang dimulai sesi sebelumnya.
- Diverifikasi: build (`npm run build`) sukses, test manual chat_app (regresi aman, field sama seperti sebelum perubahan), landing_page (field masuk akal dari prompt fintech contoh), dan out_of_scope (masih ditolak benar) lewat `curl` ke `/api/generate`. HTML landing page divalidasi terpisah (JS syntax check, tag balance, dibuka manual di browser) karena headless-browser tooling (chromium-cli/Playwright) belum ter-install di environment kerja.
- **Belum dikerjakan**: kategori Fase 2 berikutnya (mobile app iOS/Android look, dashboard, e-commerce) belum digarap.

### 2026-08-01 — Test suite pertama (Vitest)
- Install `vitest` sebagai dev dependency, tambah script `npm test` (`vitest run`).
- `lib/templateEngine.test.ts`: test langsung terhadap `chatAppTemplate`/`landingPageTemplate`/`renderWireframeTemplate` — pure function, jadi ditest tanpa mock (escaping XSS di business_name/headline, fallback ke `DEFAULT_MENU_ITEMS`, aturan overflow ">3 item" cuma munculin 1 "See All Options", item `list` AI ikut kefold ke overflow, flow field render sekaligus di 1 layar, dispatcher milih phone-frame vs browser-frame yang benar).
- `lib/sumopod.test.ts`: test `classifyAndExtract` dengan `global.fetch` di-stub (`vi.stubGlobal`) — fokus ke logic normalisasi yang punya nilai regresi (fallback type menu item yang sub-field-nya kurang, cap 10 menu item, fallback landing page features/form_fields ke default kalau di bawah minimum, retry sekali kalau response kosong, `SumopodError` setelah retry habis, passthrough `in_scope:false` dan `usage`).
- 17 test, semua lolos. `npm run build` tetap bersih setelah nambah file test.
- Coverage sengaja sempit: `app/page.tsx`, komponen editor, dan `app/api/generate/route.ts` belum ditest (glue code tipis, masih dicek manual).
- Ketemu 3 kerentanan `high` dari `npm audit` (pre-existing, dari `next`/`postcss`/`sharp` — bukan dari `vitest`) pas install. Belum di-fix, dicatat di sini biar kelacak.

### 2026-08-01 — Balasan kontekstual per menu + kontrol jumlah menu
- **Masalah yang dibenerin**: klik menu `button` (dan sub-opsi `list`, dan item `carousel`) di chat_app SELALU munculin balasan generik "Terima kasih! Ini placeholder respons... (Detail konten menyusul...)" — nggak ada isi beneran, ngerusak nilai jual wireframe buat presentasi ke klien.
- **Data model** (`lib/sumopod.ts`): `MenuItem` dapet `reply_message?: string` (buat `button`). `list_options` ganti bentuk total dari `string[]` jadi `ListOption[]` (`{label, reply_message}`) — breaking change yang nyentuh prompt, normalizer, editor, dan template sekaligus. `CarouselItem` dapet `reply_message` juga. `flow` sengaja TIDAK disentuh — udah punya balasan real lewat bubble konfirmasi (echo field yang diisi user).
- **Prompt LLM**: skema `chat_app` diupdate biar AI wajib nulis `reply_message` kontekstual (bukan template generik) buat tiap button/list-option/carousel-item. Fallback tetap ada di `normalizeMenuItems`/`normalizeListOptions` (`defaultReplyMessage`) kalau AI kebetulan skip field-nya.
- **Kontrol jumlah menu**: selector baru "Jumlah menu" (1-10, default "Otomatis") di form prompt (`app/page.tsx`) → dikirim sebagai `menu_count_hint` ke `/api/generate` → `classifyAndExtract(prompt, menuCountHint)` nyisipin instruksi "hasilkan PERSIS N item" ke prompt LLM, HANYA berlaku kalau hasil kategorinya `chat_app` (landing_page nggak punya konsep "menu", instruksi diabaikan). Soft constraint via prompt, sama kayak instruksi overflow menu yang udah ada — nggak ada hard validation baru di server.
- **Editor** (`WireframeEditor.tsx`): tombol `button` sekarang punya textarea "Balasan saat diklik". `ListOptionsEditor` dan `CarouselItemsEditor` masing-masing dapet textarea balasan tambahan per baris.
- **Test**: 7 test baru (total 24, semua lolos) — normalisasi reply_message + fallback generik, passthrough `menu_count_hint` ke prompt LLM (dan absennya instruksi itu kalau hint nggak dikirim), render reply_message di ketiga jalur klik.
- Diverifikasi: `npm run build` + `npm test` bersih.

### 2026-08-01 — Editor wireframe dipindah ke panel sendiri
- **Masalah**: `WireframeEditor`/`LandingPageEditor` sebelumnya nampil nyampur di dalam log chat kiri, gampang ke-scroll ketutup histori percakapan — kurang "menonjol" sebagai fitur.
- **Fix**: editor dipindah jadi panel tersendiri (340px, dark) di sisi kiri area preview (`app/page.tsx`), dibuka/tutup lewat tombol "Edit Wireframe" di header PREVIEW — otomatis kebuka begitu generate selesai. Log chat kiri sekarang cuma nyisain penunjuk singkat ke panel kanan.
- **Bug ketemu & dibenerin selama testing**: preview phone-frame (`height: 900` fixed) bisa overflow ke atas nutupin tombol header di viewport pendek (headless test 900px ke-trigger persis). Fix: dibikin responsif pakai pola `min()` yang sama kayak landing page (`width: min(460px, 92%), height: min(900px, 88%)`).
- **Cara verifikasi**: install Playwright ad-hoc di scratchpad (bukan dependency project) buat drive browser asli — generate → cek editor auto-terbuka → edit label menu → screenshot buktiin preview iframe ikut berubah live → tutup editor → screenshot buktiin panel ilang bersih. Ketemu juga gotcha `next build` nggak boleh dijalanin bareng `next dev` yang lagi aktif (rebutan folder `.next`, bikin dev server 500 "Cannot find module") — perlu restart dev server abis build kalau kejadian.

---

*Scope MVP sudah dikonfirmasi (2026-07-01) — siap masuk fase eksekusi (skeleton kode). Item yang sengaja ditunda (biaya presisi, kategori tambahan, model bisnis) dicatat di section 12 & 13, bukan blocker.*
