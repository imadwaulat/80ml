import { NextRequest, NextResponse } from "next/server";
import { classifyAndExtract, SumopodError } from "@/lib/sumopod";
import { chatAppTemplate } from "@/lib/templateEngine";
import {
  checkGuard,
  recordOutOfScope,
  recordSuccess,
  serializeState,
  COOKIE_NAME,
} from "@/lib/rateLimit";

export async function POST(req: NextRequest) {
  const cookieRaw = req.cookies.get(COOKIE_NAME)?.value;
  const guard = checkGuard(cookieRaw);

  if (guard.locked) {
    const res = NextResponse.json(
      {
        error: "rate_limited",
        message: `Terlalu banyak percobaan di luar scope. Coba lagi dalam ${guard.remainingSeconds} detik.`,
      },
      { status: 429 }
    );
    return res;
  }

  let prompt: string;
  try {
    const body = await req.json();
    prompt = body?.prompt;
  } catch {
    return NextResponse.json({ error: "bad_request", message: "Body harus JSON valid" }, { status: 400 });
  }

  if (!prompt || typeof prompt !== "string" || prompt.trim().length === 0) {
    return NextResponse.json({ error: "bad_request", message: "Prompt tidak boleh kosong" }, { status: 400 });
  }

  let fields;
  try {
    fields = await classifyAndExtract(prompt);
  } catch (err) {
    const message = err instanceof SumopodError ? err.message : "Terjadi kesalahan saat memanggil AI";
    // kegagalan teknis (bukan out-of-scope) tidak dihitung ke rate limit
    return NextResponse.json({ error: "generation_failed", message }, { status: 500 });
  }

  if (!fields.in_scope) {
    const nextState = recordOutOfScope(guard.state);
    const res = NextResponse.json(
      {
        error: "out_of_scope",
        message: fields.reason || "Prompt di luar cakupan kategori Chat App (satu-satunya kategori yang didukung di MVP ini).",
      },
      { status: 400 }
    );
    res.cookies.set(COOKIE_NAME, serializeState(nextState), { httpOnly: true, path: "/", maxAge: 60 * 60 });
    return res;
  }

  const html = chatAppTemplate(fields);
  const res = NextResponse.json({ html });
  res.cookies.set(COOKIE_NAME, serializeState(recordSuccess()), { httpOnly: true, path: "/", maxAge: 60 * 60 });
  return res;
}
