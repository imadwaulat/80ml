import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { classifyAndExtract, SumopodError } from "./sumopod";

function mockFetchOnce(body: unknown, usage?: Record<string, number>) {
  return {
    ok: true,
    json: async () => ({
      choices: [{ message: { content: JSON.stringify(body) } }],
      usage: usage ?? { prompt_tokens: 100, completion_tokens: 50, total_tokens: 150 },
    }),
  };
}

describe("classifyAndExtract", () => {
  beforeEach(() => {
    process.env.SUMOPOD_API_KEY = "test-key";
    process.env.SUMOPOD_BASE_URL = "https://fake.sumopod.test/v1";
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("normalizes chat_app menu_items: downgrades incomplete list/flow/carousel to button and caps at 10", async () => {
    const menu_items = [
      { label: "Cek Saldo", type: "list", list_options: [{ label: "Cuma satu", reply_message: "X" }] }, // < 2 -> fallback button
      { label: "Transfer", type: "flow", flow_fields: [{ label: "A", placeholder: "" }] }, // < 2 -> fallback button
      { label: "Produk", type: "carousel", carousel_items: [{ title: "X", subtitle: "", price: "", reply_message: "Y" }] }, // < 2 -> fallback button
      ...Array.from({ length: 10 }, (_, i) => ({ label: `Extra ${i}`, type: "button" })),
    ];
    const fetchMock = vi.fn().mockResolvedValue(
      mockFetchOnce({ in_scope: true, reason: "", category: "chat_app", business_name: "Toko", welcome_message: "Hi", menu_items })
    );
    vi.stubGlobal("fetch", fetchMock);

    const { fields } = await classifyAndExtract("bikin chatbot toko");

    expect(fields.category).toBe("chat_app");
    if (fields.category !== "chat_app") throw new Error("unreachable");
    expect(fields.menu_items).toHaveLength(10);
    expect(fields.menu_items[0].type).toBe("button");
    expect(fields.menu_items[1].type).toBe("button");
    expect(fields.menu_items[2].type).toBe("button");
  });

  it("keeps AI-authored reply_message for button, list_options, and carousel_items", async () => {
    const menu_items = [
      { label: "Jam Buka", type: "button", reply_message: "Kami buka Senin-Sabtu, 09.00-17.00 WIB." },
      {
        label: "Cek Saldo",
        type: "list",
        list_options: [
          { label: "Tabungan", reply_message: "Saldo Tabungan Rp 1.000.000." },
          { label: "Giro", reply_message: "Saldo Giro Rp 5.000.000." },
        ],
      },
      {
        label: "Lihat Produk",
        type: "carousel",
        carousel_items: [
          { title: "Paket A", subtitle: "5GB", price: "Rp 25.000", reply_message: "Paket A aktif otomatis." },
          { title: "Paket B", subtitle: "20GB", price: "Rp 75.000", reply_message: "Paket B aktif otomatis." },
        ],
      },
    ];
    const fetchMock = vi.fn().mockResolvedValue(
      mockFetchOnce({ in_scope: true, reason: "", category: "chat_app", business_name: "Toko", welcome_message: "Hi", menu_items })
    );
    vi.stubGlobal("fetch", fetchMock);

    const { fields } = await classifyAndExtract("bikin chatbot toko");

    if (fields.category !== "chat_app") throw new Error("unreachable");
    expect(fields.menu_items[0].reply_message).toBe("Kami buka Senin-Sabtu, 09.00-17.00 WIB.");
    expect(fields.menu_items[1].list_options?.[0].reply_message).toBe("Saldo Tabungan Rp 1.000.000.");
    expect(fields.menu_items[1].list_options?.[1].reply_message).toBe("Saldo Giro Rp 5.000.000.");
    expect(fields.menu_items[2].carousel_items?.[0].reply_message).toBe("Paket A aktif otomatis.");
  });

  it("falls back to a generic reply_message when the AI omits it for button/list_options/carousel_items", async () => {
    const menu_items = [
      { label: "Jam Buka", type: "button" }, // reply_message omitted
      { label: "Cek Saldo", type: "list", list_options: [{ label: "Tabungan" }, { label: "Giro" }] }, // reply_message omitted per option
    ];
    const fetchMock = vi.fn().mockResolvedValue(
      mockFetchOnce({ in_scope: true, reason: "", category: "chat_app", business_name: "Toko", welcome_message: "Hi", menu_items })
    );
    vi.stubGlobal("fetch", fetchMock);

    const { fields } = await classifyAndExtract("bikin chatbot toko");

    if (fields.category !== "chat_app") throw new Error("unreachable");
    expect(fields.menu_items[0].reply_message).toBeTruthy();
    expect(fields.menu_items[1].list_options?.[0].reply_message).toBeTruthy();
    expect(fields.menu_items[1].list_options?.[1].reply_message).toBeTruthy();
  });

  it("injects the menu_count_hint instruction into the LLM prompt only when provided", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      mockFetchOnce({ in_scope: true, reason: "", category: "chat_app", business_name: "Toko", welcome_message: "Hi", menu_items: [] })
    );
    vi.stubGlobal("fetch", fetchMock);

    await classifyAndExtract("bikin chatbot toko", 5);

    const requestBody = JSON.parse(fetchMock.mock.calls[0][1].body);
    const promptContent: string = requestBody.messages[0].content;
    expect(promptContent).toContain("tepat 5 item");
  });

  it("does not mention a menu count instruction when menuCountHint is not provided", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      mockFetchOnce({ in_scope: true, reason: "", category: "chat_app", business_name: "Toko", welcome_message: "Hi", menu_items: [] })
    );
    vi.stubGlobal("fetch", fetchMock);

    await classifyAndExtract("bikin chatbot toko");

    const requestBody = JSON.parse(fetchMock.mock.calls[0][1].body);
    const promptContent: string = requestBody.messages[0].content;
    expect(promptContent).not.toContain("menentukan jumlah menu SPESIFIK");
  });

  it("normalizes landing_page fields: falls back to defaults when features/form_fields are below minimum", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      mockFetchOnce({
        in_scope: true,
        reason: "",
        category: "landing_page",
        business_name: "Kalyana",
        headline: "Judul",
        subheadline: "Sub",
        cta_label: "",
        features: [{ title: "Cuma Satu", description: "Kurang dari 3" }],
        form_title: "",
        form_fields: [{ label: "Cuma Satu Field", placeholder: "" }],
        form_submit_label: "",
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    const { fields } = await classifyAndExtract("bikin landing page kalyana");

    expect(fields.category).toBe("landing_page");
    if (fields.category !== "landing_page") throw new Error("unreachable");
    expect(fields.features.length).toBe(3); // fallback ke DEFAULT_LANDING_FEATURES
    expect(fields.form_fields.length).toBe(2); // fallback ke DEFAULT_LANDING_FORM_FIELDS
    expect(fields.cta_label).toBe("Coba Gratis");
    expect(fields.form_title).toBe("Hubungi Kami");
    expect(fields.form_submit_label).toBe("Kirim");
  });

  it("passes through in_scope: false with reason, without throwing", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      mockFetchOnce({ in_scope: false, reason: "Request di luar scope wireframing", category: "chat_app" })
    );
    vi.stubGlobal("fetch", fetchMock);

    const { fields } = await classifyAndExtract("tolong buatkan kode python sorting");

    expect(fields.in_scope).toBe(false);
    expect(fields.reason).toBe("Request di luar scope wireframing");
  });

  it("passes through token usage from the Sumopod response", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      mockFetchOnce(
        { in_scope: true, reason: "", category: "chat_app", business_name: "Toko", welcome_message: "Hi", menu_items: [] },
        { prompt_tokens: 1355, completion_tokens: 217, total_tokens: 1572 }
      )
    );
    vi.stubGlobal("fetch", fetchMock);

    const { usage } = await classifyAndExtract("bikin chatbot toko");

    expect(usage).toEqual({ prompt_tokens: 1355, completion_tokens: 217, total_tokens: 1572 });
  });

  it("retries once on an empty/malformed response, then succeeds", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ choices: [{ message: { content: "" }, finish_reason: "length" }] }) })
      .mockResolvedValueOnce(
        mockFetchOnce({ in_scope: true, reason: "", category: "chat_app", business_name: "Toko", welcome_message: "Hi", menu_items: [] })
      );
    vi.stubGlobal("fetch", fetchMock);

    const { fields } = await classifyAndExtract("bikin chatbot toko");

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fields.category).toBe("chat_app");
  });

  it("throws SumopodError after exhausting retries", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ choices: [{ message: { content: "" }, finish_reason: "length" }] }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(classifyAndExtract("bikin chatbot toko")).rejects.toBeInstanceOf(SumopodError);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
