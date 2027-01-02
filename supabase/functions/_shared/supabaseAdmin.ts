import { createClient, SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";

// Compatibilité : clé legacy SUPABASE_SERVICE_ROLE_KEY ou nouvelles clés sb_secret_ (SUPABASE_SECRET_KEYS)
export function getServiceKey(): string {
  const legacy = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (legacy) return legacy;

  const rawSecrets = Deno.env.get("SUPABASE_SECRET_KEYS");
  if (rawSecrets) {
    try {
      const parsed = JSON.parse(rawSecrets);
      if (typeof parsed === "string") return parsed;
      if (parsed && typeof parsed.default === "string") return parsed.default;
      if (parsed && typeof parsed === "object") {
        const first = Object.values(parsed).find((v) => typeof v === "string");
        if (typeof first === "string") return first;
      }
    } catch (_) {
      // ignore JSON parse error
    }
  }

  throw new Error("Clé secrète Supabase (service_role / sb_secret) absente de l'environnement de la fonction.");
}

export function getSupabaseAdmin(): SupabaseClient {
  const url = Deno.env.get("SUPABASE_URL");
  if (!url) throw new Error("SUPABASE_URL manquant dans l'environnement de la fonction.");

  return createClient(url, getServiceKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
