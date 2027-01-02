import { getSupabaseAdmin } from "./supabaseAdmin.ts";

export type LimitRule = {
  bucketKey: string;       // identifiant du compteur ("ip:1.2.3.4", "token:abc"...)
  action: string;          // nom du compteur / fenêtre
  maxHits: number;
  windowSeconds: number;
};

export function getClientIp(req: Request): string {
  const cf = req.headers.get("cf-connecting-ip");
  if (cf && cf.trim()) return cf.trim();

  const real = req.headers.get("x-real-ip");
  if (real && real.trim()) return real.trim();

  // Dernier élément X-Forwarded-For (ajouté par la passerelle, non falsifiable par le client)
  const xf = req.headers.get("x-forwarded-for") || "";
  const parts = xf.split(",").map((s) => s.trim()).filter(Boolean);
  if (parts.length > 0) return parts[parts.length - 1];

  return "unknown";
}

export function intFromEnv(name: string, fallback: number): number {
  const raw = Deno.env.get(name);
  const n = raw ? parseInt(raw, 10) : NaN;
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

// Appelle la fonction SQL atomique public.check_ip_rate_limit (verrou advisory côté Postgres)
export async function checkRateLimits(
  rules: LimitRule[],
): Promise<{ ok: boolean; reason?: string; retryAfter?: number }> {
  const admin = getSupabaseAdmin();

  for (const rule of rules) {
    const { data, error } = await admin.rpc("check_ip_rate_limit", {
      p_bucket_key: rule.bucketKey,
      p_action: rule.action,
      p_max_hits: rule.maxHits,
      p_window_seconds: rule.windowSeconds,
    });

    if (error) {
      throw new Error("Erreur rate-limit base de données : " + error.message);
    }

    if (!data?.ok) {
      const retryAfter = Math.max(1, Number(data?.retry_after || rule.windowSeconds) || rule.windowSeconds);
      return {
        ok: false,
        retryAfter,
        reason: `Trop de requêtes. Veuillez patienter ${retryAfter}s avant de réessayer.`,
      };
    }
  }

  return { ok: true };
}
