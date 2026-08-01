import { NextRequest, NextResponse } from "next/server";
import { classifyAndExtract, SumopodError } from "@/lib/sumopod";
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
  let menuCountHint: number | undefined;
  try {
    const body = await req.json();
    prompt = body?.prompt;
    // Hint opsional dari selector "Jumlah menu" di UI — cuma dipakai kalau integer valid 1-10,
    // diabaikan diam-diam kalau nggak (bukan blocker, cuma dorongan lebih kuat ke LLM).
    menuCountHint = Number.isInteger(body?.menu_count_hint) && body.menu_count_hint >= 1 && body.menu_count_hint <= 10
      ? body.menu_count_hint
      : undefined;
  } catch {
    return NextResponse.json({ error: "bad_request", message: "Body harus JSON valid" }, { status: 400 });
  }

  if (!prompt || typeof prompt !== "string" || prompt.trim().length === 0) {
    return NextResponse.json({ error: "bad_request", message: "Prompt tidak boleh kosong" }, { status: 400 });
  }

  let fields, usage;
  try {
    ({ fields, usage } = await classifyAndExtract(prompt, menuCountHint));
  } catch (err) {
    const message = err instanceof SumopodError ? err.message : "Terjadi kesalahan saat memanggil AI";
    // kegagalan teknis (bukan out-of-scope) tidak dihitung ke rate limit
    return NextResponse.json({ error: "generation_failed", message }, { status: 500 });
  }

  // Log token usage per call biar bisa diukur biaya real dari Vercel dashboard > Logs
  // (lihat prd.md section 12 — item "biaya API per generate" sengaja ditunda sampai ada data ini).
  console.log("[80ml][usage]", { in_scope: fields.in_scope, ...usage });

  if (!fields.in_scope) {
    const nextState = recordOutOfScope(guard.state);
    const res = NextResponse.json(
      {
        error: "out_of_scope",
        message: fields.reason || "Prompt di luar cakupan kategori yang didukung 80ml (Chat App atau Landing Page).",
      },
      { status: 400 }
    );
    res.cookies.set(COOKIE_NAME, serializeState(nextState), { httpOnly: true, path: "/", maxAge: 60 * 60 });
    return res;
  }

  const res = NextResponse.json({ fields, usage });
  res.cookies.set(COOKIE_NAME, serializeState(recordSuccess()), { httpOnly: true, path: "/", maxAge: 60 * 60 });
  return res;
}
