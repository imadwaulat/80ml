// Guard anti-abuse (F8): 3x berturut-turut in_scope:false dari sesi/browser yang sama -> cooldown 10 menit.
// MVP belum ada auth, jadi state dilacak lewat cookie, bukan akun (lihat prd.md section 12 untuk trade-off-nya).

const COOKIE_NAME = "80ml_scope_guard";
const MAX_ATTEMPTS = 3;
const COOLDOWN_MS = 10 * 60 * 1000;

interface GuardState {
  failCount: number;
  lockUntil: number | null; // epoch ms
}

function parseState(raw: string | undefined): GuardState {
  if (!raw) return { failCount: 0, lockUntil: null };
  try {
    const parsed = JSON.parse(raw);
    return {
      failCount: typeof parsed.failCount === "number" ? parsed.failCount : 0,
      lockUntil: typeof parsed.lockUntil === "number" ? parsed.lockUntil : null,
    };
  } catch {
    return { failCount: 0, lockUntil: null };
  }
}

export interface GuardCheckResult {
  locked: boolean;
  remainingSeconds?: number;
  state: GuardState;
}

export function checkGuard(cookieRaw: string | undefined): GuardCheckResult {
  const state = parseState(cookieRaw);
  const now = Date.now();

  if (state.lockUntil && now < state.lockUntil) {
    return { locked: true, remainingSeconds: Math.ceil((state.lockUntil - now) / 1000), state };
  }

  // cooldown sudah lewat -> reset
  if (state.lockUntil && now >= state.lockUntil) {
    return { locked: false, state: { failCount: 0, lockUntil: null } };
  }

  return { locked: false, state };
}

export function recordOutOfScope(state: GuardState): GuardState {
  const failCount = state.failCount + 1;
  if (failCount >= MAX_ATTEMPTS) {
    return { failCount: 0, lockUntil: Date.now() + COOLDOWN_MS };
  }
  return { failCount, lockUntil: null };
}

export function recordSuccess(): GuardState {
  return { failCount: 0, lockUntil: null };
}

export function serializeState(state: GuardState): string {
  return JSON.stringify(state);
}

export { COOKIE_NAME };
