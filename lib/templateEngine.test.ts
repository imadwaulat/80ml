import { describe, expect, it } from "vitest";
import { chatAppTemplate, landingPageTemplate, renderWireframeTemplate } from "./templateEngine";
import type { ChatAppFields, LandingPageFields, MenuItem } from "./sumopod";

function chatFields(overrides: Partial<ChatAppFields> = {}): ChatAppFields {
  return {
    category: "chat_app",
    in_scope: true,
    reason: "",
    business_name: "Toko Kalyana",
    welcome_message: "Selamat datang!",
    menu_items: [
      { label: "Cek Stok", type: "button" },
      { label: "Hubungi CS", type: "button" },
    ],
    ...overrides,
  };
}

function landingFields(overrides: Partial<LandingPageFields> = {}): LandingPageFields {
  return {
    category: "landing_page",
    in_scope: true,
    reason: "",
    business_name: "Kalyana Fintech",
    headline: "Transfer Uang Secepat Kedipan Mata",
    subheadline: "Kirim dan terima uang tanpa biaya tersembunyi.",
    cta_label: "Coba Gratis",
    features: [
      { title: "Transfer Instan", description: "Dana sampai dalam hitungan detik." },
      { title: "Keamanan Berlapis", description: "Enkripsi tingkat bank." },
      { title: "Cashback Rutin", description: "Cashback di setiap transaksi." },
    ],
    form_title: "Daftar Early Access",
    form_fields: [
      { label: "Nama Lengkap", placeholder: "John Doe" },
      { label: "Email", placeholder: "you@email.com" },
    ],
    form_submit_label: "Daftar Sekarang",
    ...overrides,
  };
}

describe("chatAppTemplate", () => {
  it("escapes business_name to prevent HTML/script injection", () => {
    const html = chatAppTemplate(chatFields({ business_name: "<script>alert(1)</script>" }));
    expect(html).not.toContain("<script>alert(1)</script>");
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
  });

  it("falls back to DEFAULT_MENU_ITEMS when menu_items is empty", () => {
    const html = chatAppTemplate(chatFields({ menu_items: [] }));
    expect(html).toContain("Info Produk");
    expect(html).toContain("Bantuan");
  });

  it("renders items directly with no overflow sheet when <= 3 items", () => {
    const html = chatAppTemplate(chatFields({ menu_items: [
      { label: "A", type: "button" },
      { label: "B", type: "button" },
      { label: "C", type: "button" },
    ] }));
    expect(html).not.toContain("list-sheet-overflow");
    expect(html).not.toContain("See All Options");
  });

  it("collapses everything past the first 2 non-list items into a single overflow sheet when > 3 items", () => {
    const menu_items: MenuItem[] = [
      { label: "A", type: "button" },
      { label: "B", type: "button" },
      { label: "C", type: "button" },
      { label: "D", type: "button" },
    ];
    const html = chatAppTemplate(chatFields({ menu_items }));

    // Cuma 1 tombol "See All Options" yang boleh muncul, walau ada banyak item overflow.
    const seeAllCount = (html.match(/See All Options/g) || []).length;
    expect(seeAllCount).toBe(1);
    expect(html).toContain('id="list-sheet-overflow"');
    // A dan B tetap direct button, C dan D masuk overflow sheet.
    expect(html).toContain("selectOverflowItem(2)");
    expect(html).toContain("selectOverflowItem(3)");
  });

  it("folds an AI-authored list item into overflow too, never showing two 'See All Options' buttons", () => {
    const menu_items: MenuItem[] = [
      { label: "A", type: "button" },
      { label: "B", type: "button" },
      { label: "Cek Saldo", type: "list", list_options: ["Tabungan", "Giro"] },
      { label: "D", type: "button" },
    ];
    const html = chatAppTemplate(chatFields({ menu_items }));
    const seeAllCount = (html.match(/See All Options/g) || []).length;
    expect(seeAllCount).toBe(1);
  });

  it("renders all flow_fields on one screen with a single Kirim submit button", () => {
    const menu_items: MenuItem[] = [
      {
        label: "Transfer Dana",
        type: "flow",
        flow_fields: [
          { label: "Nomor Rekening", placeholder: "1234567890" },
          { label: "Jumlah", placeholder: "Rp 500.000" },
        ],
      },
    ];
    const html = chatAppTemplate(chatFields({ menu_items }));
    expect((html.match(/class="flow-field"/g) || []).length).toBe(2);
    expect(html).toContain("submitFlow(0)");
    expect(html).toContain("Kirim");
  });
});

describe("landingPageTemplate", () => {
  it("escapes headline/subheadline to prevent HTML/script injection", () => {
    const html = landingPageTemplate(landingFields({ headline: "<img src=x onerror=alert(1)>" }));
    expect(html).not.toContain("<img src=x onerror=alert(1)>");
    expect(html).toContain("&lt;img src=x onerror=alert(1)&gt;");
  });

  it("renders every feature card and form field", () => {
    const html = landingPageTemplate(landingFields());
    expect((html.match(/lp-feature-card/g) || []).length).toBeGreaterThanOrEqual(3);
    expect((html.match(/class="lp-form-field"/g) || []).length).toBe(2);
    expect(html).toContain("Daftar Early Access");
    expect(html).toContain("Daftar Sekarang");
  });

  it("wires the CTA button to scroll to the form section", () => {
    const html = landingPageTemplate(landingFields());
    expect(html).toContain("lp-form-section");
    expect(html).toContain("scrollIntoView");
  });
});

describe("renderWireframeTemplate", () => {
  it("dispatches chat_app fields to the phone-frame template", () => {
    const html = renderWireframeTemplate(chatFields());
    expect(html).toContain('class="phone"');
    expect(html).not.toContain('class="browser-frame"');
  });

  it("dispatches landing_page fields to the browser-frame template", () => {
    const html = renderWireframeTemplate(landingFields());
    expect(html).toContain('class="browser-frame"');
    expect(html).not.toContain('class="phone"');
  });
});
