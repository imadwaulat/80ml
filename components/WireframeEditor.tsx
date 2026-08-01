"use client";

import type { ChatAppFields, ListOption, MenuItem, MenuItemType } from "@/lib/sumopod";
import { TERM, inputStyle, smallBtnStyle, Field } from "./editorStyles";

const MAX_MENU_ITEMS = 10;
const LIST_OPTIONS_RANGE = { min: 2, max: 5 };
const FLOW_FIELDS_RANGE = { min: 2, max: 4 };
const CAROUSEL_ITEMS_RANGE = { min: 2, max: 4 };

function emptyListOptions(): ListOption[] {
  return [
    { label: "", reply_message: "" },
    { label: "", reply_message: "" },
  ];
}
function emptyFlowFields() {
  return [
    { label: "", placeholder: "" },
    { label: "", placeholder: "" },
  ];
}
function emptyCarouselItems() {
  return [
    { title: "", subtitle: "", price: "", reply_message: "" },
    { title: "", subtitle: "", price: "", reply_message: "" },
  ];
}

function withType(item: MenuItem, type: MenuItemType): MenuItem {
  const next: MenuItem = { label: item.label, type };
  if (type === "button") next.reply_message = item.reply_message ?? "";
  if (type === "list") next.list_options = item.list_options?.length ? item.list_options : emptyListOptions();
  if (type === "flow") next.flow_fields = item.flow_fields?.length ? item.flow_fields : emptyFlowFields();
  if (type === "carousel") next.carousel_items = item.carousel_items?.length ? item.carousel_items : emptyCarouselItems();
  return next;
}

export default function WireframeEditor({
  fields,
  onChange,
}: {
  fields: ChatAppFields;
  onChange: (next: ChatAppFields) => void;
}) {
  function updateItem(idx: number, next: MenuItem) {
    const items = fields.menu_items.slice();
    items[idx] = next;
    onChange({ ...fields, menu_items: items });
  }

  function removeItem(idx: number) {
    onChange({ ...fields, menu_items: fields.menu_items.filter((_, i) => i !== idx) });
  }

  function addItem() {
    onChange({
      ...fields,
      menu_items: [...fields.menu_items, { label: "Menu Baru", type: "button", reply_message: "" }],
    });
  }

  return (
    <div
      style={{
        marginTop: 10,
        border: `1px solid ${TERM.border}`,
        borderRadius: 6,
        padding: 12,
        display: "flex",
        flexDirection: "column",
        gap: 12,
      }}
    >
      <span style={{ fontSize: 11.5, color: TERM.accent, letterSpacing: 0.3, fontWeight: 600 }}>
        EDIT WIREFRAME
      </span>

      <Field label="Nama Bisnis">
        <input
          style={inputStyle}
          value={fields.business_name}
          onChange={(e) => onChange({ ...fields, business_name: e.target.value })}
        />
      </Field>

      <Field label="Pesan Sambutan">
        <textarea
          style={{ ...inputStyle, resize: "vertical", minHeight: 44 }}
          rows={2}
          value={fields.welcome_message}
          onChange={(e) => onChange({ ...fields, welcome_message: e.target.value })}
        />
      </Field>

      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <span style={{ fontSize: 11, color: TERM.faint }}>Menu ({fields.menu_items.length}/{MAX_MENU_ITEMS})</span>

        {fields.menu_items.map((item, idx) => (
          <div
            key={idx}
            style={{
              border: `1px solid ${TERM.border}`,
              borderRadius: 4,
              padding: 8,
              display: "flex",
              flexDirection: "column",
              gap: 6,
            }}
          >
            <div style={{ display: "flex", gap: 6 }}>
              <input
                style={{ ...inputStyle, flex: 1 }}
                value={item.label}
                onChange={(e) => updateItem(idx, { ...item, label: e.target.value })}
                placeholder="Label menu"
              />
              <select
                style={{ ...inputStyle, width: 90, flexShrink: 0 }}
                value={item.type}
                onChange={(e) => updateItem(idx, withType(item, e.target.value as MenuItemType))}
              >
                <option value="button">button</option>
                <option value="list">list</option>
                <option value="flow">flow</option>
                <option value="carousel">carousel</option>
              </select>
              <button
                style={{ ...smallBtnStyle, color: TERM.danger, flexShrink: 0 }}
                onClick={() => removeItem(idx)}
                disabled={fields.menu_items.length <= 1}
                title="Hapus menu"
              >
                Hapus
              </button>
            </div>

            {item.type === "button" && (
              <textarea
                style={{ ...inputStyle, resize: "vertical", minHeight: 40 }}
                rows={2}
                value={item.reply_message || ""}
                placeholder="Balasan saat diklik"
                onChange={(e) => updateItem(idx, { ...item, reply_message: e.target.value })}
              />
            )}
            {item.type === "list" && (
              <ListOptionsEditor
                options={item.list_options || []}
                onChange={(opts) => updateItem(idx, { ...item, list_options: opts })}
              />
            )}
            {item.type === "flow" && (
              <FlowFieldsEditor
                fieldsList={item.flow_fields || []}
                onChange={(f) => updateItem(idx, { ...item, flow_fields: f })}
              />
            )}
            {item.type === "carousel" && (
              <CarouselItemsEditor
                items={item.carousel_items || []}
                onChange={(c) => updateItem(idx, { ...item, carousel_items: c })}
              />
            )}
          </div>
        ))}

        <button
          style={smallBtnStyle}
          onClick={addItem}
          disabled={fields.menu_items.length >= MAX_MENU_ITEMS}
        >
          + Tambah Menu
        </button>
      </div>
    </div>
  );
}

function ListOptionsEditor({ options, onChange }: { options: ListOption[]; onChange: (opts: ListOption[]) => void }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6, paddingLeft: 8 }}>
      {options.map((opt, i) => (
        <div
          key={i}
          style={{
            border: `1px solid ${TERM.border}`,
            borderRadius: 4,
            padding: 6,
            display: "flex",
            flexDirection: "column",
            gap: 4,
          }}
        >
          <div style={{ display: "flex", gap: 6 }}>
            <input
              style={{ ...inputStyle, flex: 1 }}
              value={opt.label}
              placeholder={`Opsi ${i + 1}`}
              onChange={(e) => {
                const next = options.slice();
                next[i] = { ...next[i], label: e.target.value };
                onChange(next);
              }}
            />
            <button
              style={smallBtnStyle}
              onClick={() => onChange(options.filter((_, j) => j !== i))}
              disabled={options.length <= LIST_OPTIONS_RANGE.min}
            >
              −
            </button>
          </div>
          <textarea
            style={{ ...inputStyle, resize: "vertical", minHeight: 36 }}
            rows={2}
            value={opt.reply_message}
            placeholder="Balasan saat opsi ini dipilih"
            onChange={(e) => {
              const next = options.slice();
              next[i] = { ...next[i], reply_message: e.target.value };
              onChange(next);
            }}
          />
        </div>
      ))}
      <button
        style={smallBtnStyle}
        onClick={() => onChange([...options, { label: "", reply_message: "" }])}
        disabled={options.length >= LIST_OPTIONS_RANGE.max}
      >
        + Opsi
      </button>
    </div>
  );
}

function FlowFieldsEditor({
  fieldsList,
  onChange,
}: {
  fieldsList: { label: string; placeholder: string }[];
  onChange: (f: { label: string; placeholder: string }[]) => void;
}) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4, paddingLeft: 8 }}>
      {fieldsList.map((f, i) => (
        <div key={i} style={{ display: "flex", gap: 6 }}>
          <input
            style={{ ...inputStyle, flex: 1 }}
            value={f.label}
            placeholder="Label field"
            onChange={(e) => {
              const next = fieldsList.slice();
              next[i] = { ...next[i], label: e.target.value };
              onChange(next);
            }}
          />
          <input
            style={{ ...inputStyle, flex: 1 }}
            value={f.placeholder}
            placeholder="Placeholder"
            onChange={(e) => {
              const next = fieldsList.slice();
              next[i] = { ...next[i], placeholder: e.target.value };
              onChange(next);
            }}
          />
          <button
            style={smallBtnStyle}
            onClick={() => onChange(fieldsList.filter((_, j) => j !== i))}
            disabled={fieldsList.length <= FLOW_FIELDS_RANGE.min}
          >
            −
          </button>
        </div>
      ))}
      <button
        style={smallBtnStyle}
        onClick={() => onChange([...fieldsList, { label: "", placeholder: "" }])}
        disabled={fieldsList.length >= FLOW_FIELDS_RANGE.max}
      >
        + Field
      </button>
    </div>
  );
}

function CarouselItemsEditor({
  items,
  onChange,
}: {
  items: { title: string; subtitle: string; price: string; reply_message: string }[];
  onChange: (c: { title: string; subtitle: string; price: string; reply_message: string }[]) => void;
}) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6, paddingLeft: 8 }}>
      {items.map((it, i) => (
        <div
          key={i}
          style={{
            border: `1px solid ${TERM.border}`,
            borderRadius: 4,
            padding: 6,
            display: "flex",
            flexDirection: "column",
            gap: 4,
          }}
        >
          <div style={{ display: "flex", gap: 6 }}>
            <input
              style={{ ...inputStyle, flex: 1 }}
              value={it.title}
              placeholder="Judul"
              onChange={(e) => {
                const next = items.slice();
                next[i] = { ...next[i], title: e.target.value };
                onChange(next);
              }}
            />
            <input
              style={{ ...inputStyle, flex: 1 }}
              value={it.subtitle}
              placeholder="Subjudul"
              onChange={(e) => {
                const next = items.slice();
                next[i] = { ...next[i], subtitle: e.target.value };
                onChange(next);
              }}
            />
            <input
              style={{ ...inputStyle, width: 70, flexShrink: 0 }}
              value={it.price}
              placeholder="Harga"
              onChange={(e) => {
                const next = items.slice();
                next[i] = { ...next[i], price: e.target.value };
                onChange(next);
              }}
            />
            <button
              style={smallBtnStyle}
              onClick={() => onChange(items.filter((_, j) => j !== i))}
              disabled={items.length <= CAROUSEL_ITEMS_RANGE.min}
            >
              −
            </button>
          </div>
          <textarea
            style={{ ...inputStyle, resize: "vertical", minHeight: 36 }}
            rows={2}
            value={it.reply_message}
            placeholder="Balasan saat produk ini dipilih"
            onChange={(e) => {
              const next = items.slice();
              next[i] = { ...next[i], reply_message: e.target.value };
              onChange(next);
            }}
          />
        </div>
      ))}
      <button
        style={smallBtnStyle}
        onClick={() => onChange([...items, { title: "", subtitle: "", price: "", reply_message: "" }])}
        disabled={items.length >= CAROUSEL_ITEMS_RANGE.max}
      >
        + Item
      </button>
    </div>
  );
}
