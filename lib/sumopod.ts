// Client tipis buat panggil Sumopod (proxy OpenAI-compatible) dengan model Claude Haiku 4.5.
// Task-nya cuma satu: interpretasi prompt bebas user -> flag in_scope + category + field terstruktur
// (ChatAppFields atau LandingPageFields, lihat GeneratedFields). AI tidak pernah pilih kategori lewat UI --
// category di-auto-detect dari isi prompt, sama seperti in_scope.
//
// PENTING: instruksi ditaruh semua di role "user", BUKAN "system". Dari testing, Sumopod nyisipin
// system-context bawaan (~1.5K token) yang bikin model (baik Kimi K2.6 maupun Claude Haiku 4.5)
// otomatis masuk mode "coding agent" (nyoba invoke tool bash, nulis kode) walau kita minta balikin JSON polos
// lewat role "system" kita sendiri. Menaruh instruksi di role "user" (dengan penekanan eksplisit
// "kamu tidak punya tool") terbukti reliable menghindari perilaku itu (5/5 percobaan bersih, ~2s).

export type MenuItemType = "button" | "list" | "flow" | "carousel";

export interface FlowField {
  label: string;
  placeholder: string;
}

export interface CarouselItem {
  title: string;
  subtitle: string;
  price: string;
  reply_message: string;
}

export interface ListOption {
  label: string;
  reply_message: string;
}

export interface MenuItem {
  label: string;
  type: MenuItemType;
  reply_message?: string;
  list_options?: ListOption[];
  flow_fields?: FlowField[];
  carousel_items?: CarouselItem[];
}

export interface ChatAppFields {
  category: "chat_app";
  in_scope: boolean;
  reason: string;
  business_name: string;
  welcome_message: string;
  menu_items: MenuItem[];
}

export interface LandingFeature {
  title: string;
  description: string;
}

export interface LandingFormField {
  label: string;
  placeholder: string;
}

export interface LandingPageFields {
  category: "landing_page";
  in_scope: boolean;
  reason: string;
  business_name: string;
  headline: string;
  subheadline: string;
  cta_label: string;
  features: LandingFeature[];
  form_title: string;
  form_fields: LandingFormField[];
  form_submit_label: string;
}

export type GeneratedFields = ChatAppFields | LandingPageFields;

export interface TokenUsage {
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
}

function buildUserMessage(prompt: string, menuCountHint?: number): string {
  const menuCountInstruction = menuCountHint
    ? `\n\nPENTING: User menentukan jumlah menu SPESIFIK: tepat ${menuCountHint} item. Instruksi ini WAJIB diikuti persis HANYA kalau category yang kamu pilih "chat_app" -- hasilkan PERSIS ${menuCountHint} item di menu_items, jangan kurang jangan lebih. Kalau category yang kamu pilih "landing_page", ABAIKAN instruksi ini (landing page nggak punya konsep "menu").`
    : "";

  return `PENTING: Kamu TIDAK punya akses bash, file system, atau tool apa pun. JANGAN coba invoke tool atau tulis kode apa pun. Kamu adalah scope classifier + field extractor untuk 80ml, tool yang generate wireframe HTML interaktif dari deskripsi bebas. 80ml mendukung DUA kategori wireframe:
- "chat_app": simulator chat WhatsApp-style (multi-screen, menu-driven, ada bubble percakapan)
- "landing_page": halaman website satu layar (hero, section fitur, form kontak/signup) buat pitch produk/jasa/company profile

Tugas kamu: baca deskripsi user di bawah, lalu tentukan:
1. "in_scope": true kalau deskripsi cocok salah satu dari dua kategori di atas. false untuk apa pun di luar itu (dashboard, aplikasi non-chat non-landing, kode program, atau request yang tidak berhubungan dengan wireframing).
2. Kalau in_scope true, tentukan "category":
   - "chat_app" kalau deskripsi berbasis ALUR/PERCAKAPAN dengan menu pilihan (customer service, chatbot, pemesanan lewat chat)
   - "landing_page" kalau deskripsi berbasis HALAMAN PROMOSI/INFORMASI statis (bukan alur chat) -- produk, jasa, startup, company profile, promosi, landing page pendaftaran
3. Ekstrak field SESUAI category yang kamu pilih. JANGAN campur field dari category lain, JANGAN isi kedua skema sekaligus.

=== SKEMA "chat_app" ===
   - business_name: nama bisnis/produk (string singkat)
   - welcome_message: pesan sambutan chatbot (1-2 kalimat)
   - menu_items: array objek menu utama. Setiap objek WAJIB punya "label" (string) dan "type" (salah satu: "button", "list", "flow", "carousel"). Pilih type paling sesuai konteks:
     - "button": menu simpel -> WAJIB isi "reply_message": balasan chatbot pas menu ini diklik (1-3 kalimat, KONTEKSTUAL ke label & bisnisnya -- JANGAN teks generik kayak "detail menyusul"). Ini default kalau ragu.
     - "list": menu yang punya beberapa sub-pilihan tersembunyi (mis. "Cek Saldo" -> sub-opsi "Tabungan"/"Giro"/"Deposito") -> WAJIB isi "list_options": array 2-5 objek {"label": string, "reply_message": string} -- tiap sub-opsi punya balasan kontekstual sendiri pas dipilih
     - "flow": menu yang butuh user isi data bertahap, mis. transfer/order/pendaftaran -> WAJIB isi "flow_fields": array 2-4 objek {"label": string, "placeholder": string}
     - "carousel": menu yang menampilkan katalog/beberapa produk buat dipilih -> WAJIB isi "carousel_items": array 2-4 objek {"title": string, "subtitle": string, "price": string, "reply_message": string} -- reply_message adalah balasan pas produk itu dipilih (detail produk / next step, bukan generik)
   - PENTING - kalau user secara EKSPLISIT minta struktur tertentu, mis. "cuma N menu pertama yang terlihat langsung, sisanya dimasukkan/digabung/disembunyikan ke (dalam) button list/list", WAJIB ikuti struktur itu persis, JANGAN bikin item terpisah untuk tiap menu yang diminta digabung:
     - Menu yang diminta "terlihat langsung" tetap jadi item menu_items terpisah seperti biasa (type sesuai konteks, boleh "button").
     - SEMUA menu yang diminta "masuk button list" / "digabung" / "disembunyikan" WAJIB dijadikan SATU menu_item tambahan dengan type "list", label-nya nama tombol pembuka yang masuk akal (mis. "Menu Lainnya"), dan "list_options" isinya PERSIS nama-nama menu yang diminta digabung tsb sebagai objek {"label": nama menu, "reply_message": balasan kontekstual} (bukan item terpisah per menu).
     - Total jumlah menu di deskripsi (baik yang terlihat maupun yang digabung ke list) harus tetap sesuai jumlah yang diminta user.

=== SKEMA "landing_page" ===
   - business_name: nama bisnis/produk (string singkat)
   - headline: judul utama hero section (1 kalimat pendek, menjual)
   - subheadline: kalimat pendukung di bawah headline (1-2 kalimat)
   - cta_label: label tombol utama hero (mis. "Coba Gratis", "Mulai Sekarang")
   - features: array 3-4 objek {"title": string, "description": string} -- fitur/keunggulan utama yang disebut di deskripsi
   - form_title: judul section form (mis. "Hubungi Kami", "Daftar Sekarang", "Early Access")
   - form_fields: array 2-4 objek {"label": string, "placeholder": string} -- field form kontak/signup yang masuk akal buat konteksnya
   - form_submit_label: label tombol submit form (mis. "Kirim", "Daftar")

Deskripsi: "${prompt}"${menuCountInstruction}

Balas HANYA dengan SATU baris JSON, tanpa teks lain, tanpa markdown, tanpa <function_calls>. Envelope dasar SELALU sama, isi field sesuai category:
{"in_scope": boolean, "reason": string, "category": "chat_app"|"landing_page", ...field sesuai skema di atas}

Contoh lengkap category "chat_app":
{"in_scope":true,"reason":"","category":"chat_app","business_name":"Toko Kalyana","welcome_message":"Selamat datang di Toko Kalyana!","menu_items":[{"label":"Cek Saldo","type":"list","list_options":[{"label":"Tabungan","reply_message":"Saldo Tabungan Anda saat ini Rp 2.450.000."},{"label":"Giro","reply_message":"Saldo Giro Anda saat ini Rp 8.900.000."},{"label":"Deposito","reply_message":"Anda punya 1 deposito aktif senilai Rp 15.000.000."}]},{"label":"Transfer Dana","type":"flow","flow_fields":[{"label":"Nomor Rekening Tujuan","placeholder":"1234567890"},{"label":"Jumlah Transfer","placeholder":"Rp 500.000"}]},{"label":"Lihat Produk","type":"carousel","carousel_items":[{"title":"Paket Hemat","subtitle":"Kuota 5GB","price":"Rp 25.000","reply_message":"Paket Hemat aktif otomatis dalam 5 menit setelah pembayaran. Lanjut ke pembayaran?"},{"title":"Paket Premium","subtitle":"Kuota 20GB","price":"Rp 75.000","reply_message":"Paket Premium aktif otomatis dalam 5 menit setelah pembayaran. Lanjut ke pembayaran?"}]},{"label":"Hubungi CS","type":"button","reply_message":"Tim CS kami siap membantu Anda setiap hari jam 08.00-21.00 WIB. Silakan tinggalkan pesan Anda di sini."}]}

Contoh menu_items kalau user eksplisit minta "3 menu pertama terlihat, 2 menu lainnya masuk button list" untuk menu A, B, C, D, E:
[{"label":"A","type":"button","reply_message":"Balasan kontekstual buat A"},{"label":"B","type":"button","reply_message":"Balasan kontekstual buat B"},{"label":"C","type":"button","reply_message":"Balasan kontekstual buat C"},{"label":"Menu Lainnya","type":"list","list_options":[{"label":"D","reply_message":"Balasan kontekstual buat D"},{"label":"E","reply_message":"Balasan kontekstual buat E"}]}]

Contoh lengkap category "landing_page":
{"in_scope":true,"reason":"","category":"landing_page","business_name":"Kalyana Fintech","headline":"Transfer Uang Secepat Kedipan Mata","subheadline":"Kirim dan terima uang tanpa biaya tersembunyi, kapan saja, ke mana saja.","cta_label":"Coba Gratis","features":[{"title":"Transfer Instan","description":"Dana sampai dalam hitungan detik ke bank mana pun."},{"title":"Keamanan Berlapis","description":"Enkripsi tingkat bank melindungi setiap transaksi."},{"title":"Cashback Rutin","description":"Dapatkan cashback di setiap transfer bulanan."}],"form_title":"Daftar Early Access","form_fields":[{"label":"Nama Lengkap","placeholder":"John Doe"},{"label":"Email","placeholder":"you@email.com"}],"form_submit_label":"Daftar Sekarang"}

Kalau in_scope false, isi "reason" dengan alasan singkat kenapa di luar scope, "category" boleh "chat_app" (default), dan field lain boleh string/array kosong.`;
}

const VALID_MENU_TYPES: MenuItemType[] = ["button", "list", "flow", "carousel"];

function defaultReplyMessage(label: string): string {
  return `Terima kasih! Ini placeholder respons untuk ${label}. (Detail konten menyusul di fase pengembangan template berikutnya.)`;
}

function normalizeListOptions(raw: unknown): ListOption[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((o): o is Record<string, unknown> => !!o && typeof o === "object")
    .map((o) => {
      const label = typeof o.label === "string" ? o.label.trim() : "";
      return {
        label,
        reply_message:
          typeof o.reply_message === "string" && o.reply_message.trim() ? o.reply_message.trim() : defaultReplyMessage(label),
      };
    })
    .filter((o) => o.label.length > 0);
}

function normalizeMenuItems(raw: unknown): MenuItem[] {
  if (!Array.isArray(raw)) return [];

  return raw
    .map((entry): MenuItem | null => {
      if (!entry || typeof entry !== "object") return null;
      const obj = entry as Record<string, unknown>;

      const label = typeof obj.label === "string" ? obj.label.trim() : "";
      if (!label) return null;

      let type: MenuItemType = VALID_MENU_TYPES.includes(obj.type as MenuItemType)
        ? (obj.type as MenuItemType)
        : "button";

      const listOptions = normalizeListOptions(obj.list_options);

      const flowFields: FlowField[] = Array.isArray(obj.flow_fields)
        ? obj.flow_fields
            .filter((f): f is Record<string, unknown> => !!f && typeof f === "object")
            .map((f) => ({
              label: typeof f.label === "string" && f.label.trim() ? f.label : "Input",
              placeholder: typeof f.placeholder === "string" ? f.placeholder : "",
            }))
        : [];

      const carouselItems: CarouselItem[] = Array.isArray(obj.carousel_items)
        ? obj.carousel_items
            .filter((c): c is Record<string, unknown> => !!c && typeof c === "object")
            .map((c) => {
              const title = typeof c.title === "string" && c.title.trim() ? c.title : "Produk";
              return {
                title,
                subtitle: typeof c.subtitle === "string" ? c.subtitle : "",
                price: typeof c.price === "string" ? c.price : "",
                reply_message:
                  typeof c.reply_message === "string" && c.reply_message.trim()
                    ? c.reply_message.trim()
                    : defaultReplyMessage(title),
              };
            })
        : [];

      // Fallback ke "button" kalau sub-field yang dibutuhkan type tsb tidak lengkap,
      // supaya template engine tidak pernah render overlay/list kosong.
      if (type === "list" && listOptions.length < 2) type = "button";
      if (type === "flow" && flowFields.length < 2) type = "button";
      if (type === "carousel" && carouselItems.length < 2) type = "button";

      const item: MenuItem = { label, type };
      if (type === "button") {
        item.reply_message =
          typeof obj.reply_message === "string" && obj.reply_message.trim()
            ? obj.reply_message.trim()
            : defaultReplyMessage(label);
      }
      if (type === "list") item.list_options = listOptions;
      if (type === "flow") item.flow_fields = flowFields;
      if (type === "carousel") item.carousel_items = carouselItems;
      return item;
    })
    .filter((item): item is MenuItem => item !== null)
    .slice(0, 10);
}

function normalizeLandingFeatures(raw: unknown): LandingFeature[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((f): f is Record<string, unknown> => !!f && typeof f === "object")
    .map((f) => ({
      title: typeof f.title === "string" && f.title.trim() ? f.title.trim() : "Fitur",
      description: typeof f.description === "string" ? f.description.trim() : "",
    }))
    .slice(0, 4);
}

function normalizeLandingFormFields(raw: unknown): LandingFormField[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((f): f is Record<string, unknown> => !!f && typeof f === "object")
    .map((f) => ({
      label: typeof f.label === "string" && f.label.trim() ? f.label.trim() : "Input",
      placeholder: typeof f.placeholder === "string" ? f.placeholder.trim() : "",
    }))
    .slice(0, 4);
}

const DEFAULT_LANDING_FEATURES: LandingFeature[] = [
  { title: "Fitur Unggulan", description: "Deskripsi singkat keunggulan produk." },
  { title: "Mudah Digunakan", description: "Tampilan sederhana, langsung bisa dipakai." },
  { title: "Dukungan Penuh", description: "Tim siap membantu kapan pun dibutuhkan." },
];

const DEFAULT_LANDING_FORM_FIELDS: LandingFormField[] = [
  { label: "Nama Lengkap", placeholder: "John Doe" },
  { label: "Email", placeholder: "you@email.com" },
];

function normalizeLandingFields(parsed: Record<string, unknown>): Omit<LandingPageFields, "category" | "in_scope" | "reason"> {
  const features = normalizeLandingFeatures(parsed.features);
  const formFields = normalizeLandingFormFields(parsed.form_fields);

  return {
    business_name: typeof parsed.business_name === "string" ? parsed.business_name : "",
    headline: typeof parsed.headline === "string" ? parsed.headline : "",
    subheadline: typeof parsed.subheadline === "string" ? parsed.subheadline : "",
    cta_label: typeof parsed.cta_label === "string" && parsed.cta_label ? parsed.cta_label : "Coba Gratis",
    features: features.length >= 3 ? features : DEFAULT_LANDING_FEATURES,
    form_title: typeof parsed.form_title === "string" && parsed.form_title ? parsed.form_title : "Hubungi Kami",
    form_fields: formFields.length >= 2 ? formFields : DEFAULT_LANDING_FORM_FIELDS,
    form_submit_label:
      typeof parsed.form_submit_label === "string" && parsed.form_submit_label ? parsed.form_submit_label : "Kirim",
  };
}

export class SumopodError extends Error {}
class RetryableSumopodError extends SumopodError {}

const MAX_ATTEMPTS = 2;

export interface CallResult {
  fields: GeneratedFields;
  usage: TokenUsage | null;
}

async function callOnce(prompt: string, menuCountHint?: number): Promise<CallResult> {
  const apiKey = process.env.SUMOPOD_API_KEY;
  const baseUrl = process.env.SUMOPOD_BASE_URL;
  const model = process.env.SUMOPOD_MODEL || "claude-haiku-4-5";

  if (!apiKey || !baseUrl) {
    throw new SumopodError("SUMOPOD_API_KEY / SUMOPOD_BASE_URL belum di-set di .env");
  }

  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: [{ role: "user", content: buildUserMessage(prompt, menuCountHint) }],
      max_tokens: 1500,
      tools: [],
      tool_choice: "none",
    }),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new SumopodError(`Sumopod API error ${res.status}: ${text}`);
  }

  const data = await res.json();
  const choice = data?.choices?.[0];
  const content: string | undefined = choice?.message?.content;
  const usage: TokenUsage | null =
    data?.usage &&
    typeof data.usage.prompt_tokens === "number" &&
    typeof data.usage.completion_tokens === "number" &&
    typeof data.usage.total_tokens === "number"
      ? {
          prompt_tokens: data.usage.prompt_tokens,
          completion_tokens: data.usage.completion_tokens,
          total_tokens: data.usage.total_tokens,
        }
      : null;

  if (!content) {
    throw new RetryableSumopodError(
      `Sumopod response tidak punya content (finish_reason: ${choice?.finish_reason ?? "unknown"})`
    );
  }

  let parsed: Record<string, unknown>;
  try {
    // jaga-jaga kalau model tetap bungkus jawaban dalam code fence
    const cleaned = content.trim().replace(/^```json\s*/i, "").replace(/```$/, "");
    parsed = JSON.parse(cleaned);
  } catch {
    throw new RetryableSumopodError("Gagal parse JSON dari LLM response: " + content);
  }

  if (typeof parsed.in_scope !== "boolean") {
    throw new RetryableSumopodError("Response LLM tidak punya field in_scope yang valid");
  }

  const in_scope = parsed.in_scope;
  const reason = typeof parsed.reason === "string" ? parsed.reason : "";

  const fields: GeneratedFields =
    parsed.category === "landing_page"
      ? { category: "landing_page", in_scope, reason, ...normalizeLandingFields(parsed) }
      : {
          category: "chat_app",
          in_scope,
          reason,
          business_name: typeof parsed.business_name === "string" ? parsed.business_name : "",
          welcome_message: typeof parsed.welcome_message === "string" ? parsed.welcome_message : "",
          menu_items: normalizeMenuItems(parsed.menu_items),
        };

  return { fields, usage };
}

export async function classifyAndExtract(prompt: string, menuCountHint?: number): Promise<CallResult> {
  let lastError: unknown;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      return await callOnce(prompt, menuCountHint);
    } catch (err) {
      lastError = err;
      if (!(err instanceof RetryableSumopodError) || attempt === MAX_ATTEMPTS) {
        break;
      }
    }
  }

  if (lastError instanceof SumopodError) throw lastError;
  throw new SumopodError("Gagal generate setelah retry: " + String(lastError));
}
