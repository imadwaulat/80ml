// Client tipis buat panggil Sumopod (proxy OpenAI-compatible) dengan model Claude Haiku 4.5.
// Task-nya cuma satu: interpretasi prompt bebas user -> flag in_scope + field terstruktur untuk template Chat App.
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
}

export interface MenuItem {
  label: string;
  type: MenuItemType;
  list_options?: string[];
  flow_fields?: FlowField[];
  carousel_items?: CarouselItem[];
}

export interface ChatAppFields {
  in_scope: boolean;
  reason: string;
  business_name: string;
  welcome_message: string;
  menu_items: MenuItem[];
}

function buildUserMessage(prompt: string): string {
  return `PENTING: Kamu TIDAK punya akses bash, file system, atau tool apa pun. JANGAN coba invoke tool atau tulis kode apa pun. Kamu adalah scope classifier + field extractor untuk 80ml, tool yang generate wireframe HTML simulator chat WhatsApp-style (multi-screen, menu-driven) dari deskripsi bebas.

Tugas kamu: baca deskripsi user di bawah, lalu tentukan:
1. "in_scope": true HANYA kalau deskripsi itu tentang alur chatbot/customer service ala WhatsApp dengan menu pilihan. false untuk apa pun di luar itu (website, dashboard, aplikasi non-chat, atau request yang tidak berhubungan dengan wireframing chat).
2. Kalau in_scope true, ekstrak:
   - business_name: nama bisnis/produk (string singkat)
   - welcome_message: pesan sambutan chatbot (1-2 kalimat)
   - menu_items: array objek menu utama. Setiap objek WAJIB punya "label" (string) dan "type" (salah satu: "button", "list", "flow", "carousel"). Pilih type paling sesuai konteks:
     - "button": menu simpel, cukup dibalas 1 pesan info singkat (default kalau ragu)
     - "list": menu yang punya beberapa sub-pilihan tersembunyi (mis. "Cek Saldo" -> sub-opsi "Tabungan"/"Giro"/"Deposito") -> WAJIB isi "list_options": array 2-5 string
     - "flow": menu yang butuh user isi data bertahap, mis. transfer/order/pendaftaran -> WAJIB isi "flow_fields": array 2-4 objek {"label": string, "placeholder": string}
     - "carousel": menu yang menampilkan katalog/beberapa produk buat dipilih -> WAJIB isi "carousel_items": array 2-4 objek {"title": string, "subtitle": string, "price": string}
3. PENTING - kalau user secara EKSPLISIT minta struktur tertentu, mis. "cuma N menu pertama yang terlihat langsung, sisanya dimasukkan/digabung/disembunyikan ke (dalam) button list/list", WAJIB ikuti struktur itu persis, JANGAN bikin item terpisah untuk tiap menu yang diminta digabung:
   - Menu yang diminta "terlihat langsung" tetap jadi item menu_items terpisah seperti biasa (type sesuai konteks, boleh "button").
   - SEMUA menu yang diminta "masuk button list" / "digabung" / "disembunyikan" WAJIB dijadikan SATU menu_item tambahan dengan type "list", label-nya nama tombol pembuka yang masuk akal (mis. "Menu Lainnya"), dan "list_options" isinya PERSIS nama-nama menu yang diminta digabung tsb (bukan item terpisah per menu).
   - Total jumlah menu di deskripsi (baik yang terlihat maupun yang digabung ke list) harus tetap sesuai jumlah yang diminta user.

Deskripsi: "${prompt}"

Balas HANYA dengan SATU baris JSON, tanpa teks lain, tanpa markdown, tanpa <function_calls>, sesuai schema:
{"in_scope": boolean, "reason": string, "business_name": string, "welcome_message": string, "menu_items": [{"label": string, "type": "button"|"list"|"flow"|"carousel", "list_options"?: string[], "flow_fields"?: [{"label": string, "placeholder": string}], "carousel_items"?: [{"title": string, "subtitle": string, "price": string}]}]}

Contoh menu_items yang valid (kasus umum, type dipilih otomatis sesuai konteks):
[{"label":"Cek Saldo","type":"list","list_options":["Tabungan","Giro","Deposito"]},{"label":"Transfer Dana","type":"flow","flow_fields":[{"label":"Nomor Rekening Tujuan","placeholder":"1234567890"},{"label":"Jumlah Transfer","placeholder":"Rp 500.000"}]},{"label":"Lihat Produk","type":"carousel","carousel_items":[{"title":"Paket Hemat","subtitle":"Kuota 5GB","price":"Rp 25.000"},{"title":"Paket Premium","subtitle":"Kuota 20GB","price":"Rp 75.000"}]},{"label":"Hubungi CS","type":"button"}]

Contoh menu_items kalau user eksplisit minta "3 menu pertama terlihat, 2 menu lainnya masuk button list" untuk menu A, B, C, D, E:
[{"label":"A","type":"button"},{"label":"B","type":"button"},{"label":"C","type":"button"},{"label":"Menu Lainnya","type":"list","list_options":["D","E"]}]

Kalau in_scope false, isi "reason" dengan alasan singkat kenapa di luar scope, dan field lain boleh string/array kosong.`;
}

const VALID_MENU_TYPES: MenuItemType[] = ["button", "list", "flow", "carousel"];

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

      const listOptions = Array.isArray(obj.list_options)
        ? obj.list_options.filter((o): o is string => typeof o === "string" && o.trim().length > 0)
        : [];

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
            .map((c) => ({
              title: typeof c.title === "string" && c.title.trim() ? c.title : "Produk",
              subtitle: typeof c.subtitle === "string" ? c.subtitle : "",
              price: typeof c.price === "string" ? c.price : "",
            }))
        : [];

      // Fallback ke "button" kalau sub-field yang dibutuhkan type tsb tidak lengkap,
      // supaya template engine tidak pernah render overlay/list kosong.
      if (type === "list" && listOptions.length < 2) type = "button";
      if (type === "flow" && flowFields.length < 2) type = "button";
      if (type === "carousel" && carouselItems.length < 2) type = "button";

      const item: MenuItem = { label, type };
      if (type === "list") item.list_options = listOptions;
      if (type === "flow") item.flow_fields = flowFields;
      if (type === "carousel") item.carousel_items = carouselItems;
      return item;
    })
    .filter((item): item is MenuItem => item !== null)
    .slice(0, 10);
}

export class SumopodError extends Error {}
class RetryableSumopodError extends SumopodError {}

const MAX_ATTEMPTS = 2;

async function callOnce(prompt: string): Promise<ChatAppFields> {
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
      messages: [{ role: "user", content: buildUserMessage(prompt) }],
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

  if (!content) {
    throw new RetryableSumopodError(
      `Sumopod response tidak punya content (finish_reason: ${choice?.finish_reason ?? "unknown"})`
    );
  }

  let parsed: ChatAppFields;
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

  return {
    in_scope: parsed.in_scope,
    reason: parsed.reason || "",
    business_name: parsed.business_name || "",
    welcome_message: parsed.welcome_message || "",
    menu_items: normalizeMenuItems(parsed.menu_items),
  };
}

export async function classifyAndExtract(prompt: string): Promise<ChatAppFields> {
  let lastError: unknown;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      return await callOnce(prompt);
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
