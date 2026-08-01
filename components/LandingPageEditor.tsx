"use client";

import type { LandingFeature, LandingFormField, LandingPageFields } from "@/lib/sumopod";
import { TERM, inputStyle, smallBtnStyle, Field } from "./editorStyles";

const FEATURES_RANGE = { min: 3, max: 4 };
const FORM_FIELDS_RANGE = { min: 2, max: 4 };

export default function LandingPageEditor({
  fields,
  onChange,
}: {
  fields: LandingPageFields;
  onChange: (next: LandingPageFields) => void;
}) {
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

      <Field label="Headline">
        <input
          style={inputStyle}
          value={fields.headline}
          onChange={(e) => onChange({ ...fields, headline: e.target.value })}
        />
      </Field>

      <Field label="Subheadline">
        <textarea
          style={{ ...inputStyle, resize: "vertical", minHeight: 44 }}
          rows={2}
          value={fields.subheadline}
          onChange={(e) => onChange({ ...fields, subheadline: e.target.value })}
        />
      </Field>

      <Field label="Label Tombol CTA">
        <input
          style={inputStyle}
          value={fields.cta_label}
          onChange={(e) => onChange({ ...fields, cta_label: e.target.value })}
        />
      </Field>

      <FeaturesEditor
        features={fields.features}
        onChange={(features) => onChange({ ...fields, features })}
      />

      <Field label="Judul Form">
        <input
          style={inputStyle}
          value={fields.form_title}
          onChange={(e) => onChange({ ...fields, form_title: e.target.value })}
        />
      </Field>

      <FormFieldsEditor
        formFields={fields.form_fields}
        onChange={(form_fields) => onChange({ ...fields, form_fields })}
      />

      <Field label="Label Tombol Submit">
        <input
          style={inputStyle}
          value={fields.form_submit_label}
          onChange={(e) => onChange({ ...fields, form_submit_label: e.target.value })}
        />
      </Field>
    </div>
  );
}

function FeaturesEditor({
  features,
  onChange,
}: {
  features: LandingFeature[];
  onChange: (features: LandingFeature[]) => void;
}) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <span style={{ fontSize: 11, color: TERM.faint }}>
        Fitur ({features.length}/{FEATURES_RANGE.max})
      </span>

      {features.map((f, i) => (
        <div
          key={i}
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
              value={f.title}
              placeholder="Judul fitur"
              onChange={(e) => {
                const next = features.slice();
                next[i] = { ...next[i], title: e.target.value };
                onChange(next);
              }}
            />
            <button
              style={{ ...smallBtnStyle, color: TERM.danger, flexShrink: 0 }}
              onClick={() => onChange(features.filter((_, j) => j !== i))}
              disabled={features.length <= FEATURES_RANGE.min}
            >
              Hapus
            </button>
          </div>
          <textarea
            style={{ ...inputStyle, resize: "vertical", minHeight: 36 }}
            rows={2}
            value={f.description}
            placeholder="Deskripsi fitur"
            onChange={(e) => {
              const next = features.slice();
              next[i] = { ...next[i], description: e.target.value };
              onChange(next);
            }}
          />
        </div>
      ))}

      <button
        style={smallBtnStyle}
        onClick={() => onChange([...features, { title: "", description: "" }])}
        disabled={features.length >= FEATURES_RANGE.max}
      >
        + Tambah Fitur
      </button>
    </div>
  );
}

function FormFieldsEditor({
  formFields,
  onChange,
}: {
  formFields: LandingFormField[];
  onChange: (formFields: LandingFormField[]) => void;
}) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <span style={{ fontSize: 11, color: TERM.faint }}>
        Field Form ({formFields.length}/{FORM_FIELDS_RANGE.max})
      </span>

      {formFields.map((f, i) => (
        <div key={i} style={{ display: "flex", gap: 6 }}>
          <input
            style={{ ...inputStyle, flex: 1 }}
            value={f.label}
            placeholder="Label field"
            onChange={(e) => {
              const next = formFields.slice();
              next[i] = { ...next[i], label: e.target.value };
              onChange(next);
            }}
          />
          <input
            style={{ ...inputStyle, flex: 1 }}
            value={f.placeholder}
            placeholder="Placeholder"
            onChange={(e) => {
              const next = formFields.slice();
              next[i] = { ...next[i], placeholder: e.target.value };
              onChange(next);
            }}
          />
          <button
            style={smallBtnStyle}
            onClick={() => onChange(formFields.filter((_, j) => j !== i))}
            disabled={formFields.length <= FORM_FIELDS_RANGE.min}
          >
            −
          </button>
        </div>
      ))}

      <button
        style={smallBtnStyle}
        onClick={() => onChange([...formFields, { label: "", placeholder: "" }])}
        disabled={formFields.length >= FORM_FIELDS_RANGE.max}
      >
        + Field
      </button>
    </div>
  );
}
