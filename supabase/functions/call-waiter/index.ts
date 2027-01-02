import { getSupabaseAdmin } from "../_shared/supabaseAdmin.ts";
import { corsHeaders, jsonResponse } from "../_shared/cors.ts";
import { verifyTurnstileToken } from "../_shared/turnstile.ts";
import { checkRateLimits, getClientIp, intFromEnv } from "../_shared/rateLimit.ts";

const TABLE_RE = /^Table ([1-9]|1[0-9]|20)$/;
const TOKEN_RE = /^[a-zA-Z0-9_-]{8,128}$/;

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return jsonResponse({ error: "Méthode non autorisée" }, 405);
  }

  try {
    const ip = getClientIp(req);
    const body = await req.json().catch(() => ({}));

    const tableNumber = String(body?.table_number ?? "").trim();
    const reason = String(body?.reason ?? "").trim().slice(0, 80);
    const clientToken = String(body?.client_token ?? "").trim();
    const turnstileToken = String(body?.turnstile_token ?? "").trim();

    if (!TABLE_RE.test(tableNumber)) return jsonResponse({ error: "Numéro de table invalide." }, 400);
    if (!reason) return jsonResponse({ error: "Raison d'appel invalide." }, 400);
    if (clientToken && !TOKEN_RE.test(clientToken)) {
      return jsonResponse({ error: "Identifiant appareil invalide." }, 400);
    }

    // 1) Rate-limit par IP
    const ipRules = [
      {
        bucketKey: `ip:${ip}`,
        action: "call-waiter-min",
        maxHits: intFromEnv("WAITER_RL_IP_PER_MIN", 30),
        windowSeconds: 60,
      },
      {
        bucketKey: `ip:${ip}`,
        action: "call-waiter-10m",
        maxHits: intFromEnv("WAITER_RL_IP_PER_10MIN", 150),
        windowSeconds: 600,
      },
    ];
    const rlIp = await checkRateLimits(ipRules);
    if (!rlIp.ok) {
      return jsonResponse({ error: rlIp.reason }, 429, { "Retry-After": String(rlIp.retryAfter || 60) });
    }

    // 2) Captcha Turnstile
    const captcha = await verifyTurnstileToken(turnstileToken, ip, "call_waiter");
    if (!captcha.ok) {
      return jsonResponse({ error: captcha.reason || "Captcha invalide." }, 403);
    }

    // 3) Rate-limit par appareil (si token fourni)
    if (clientToken) {
      const tokenRules = [
        {
          bucketKey: `token:${clientToken}`,
          action: "call-waiter-token-10m",
          maxHits: intFromEnv("WAITER_RL_TOKEN_PER_10MIN", 10),
          windowSeconds: 600,
        },
      ];
      const rlToken = await checkRateLimits(tokenRules);
      if (!rlToken.ok) {
        return jsonResponse({ error: rlToken.reason }, 429, { "Retry-After": String(rlToken.retryAfter || 60) });
      }
    }

    // 4) Insertion service_role (trigger SQL anti-doublons / anti-spam actif)
    const admin = getSupabaseAdmin();
    const { data, error } = await admin
      .from("waiter_calls")
      .insert({
        table_number: tableNumber,
        reason,
        resolved: false,
        client_token: clientToken || null,
      })
      .select()
      .single();

    if (error) {
      const msg = String(error.message || "");
      if (/patienter|déjà en cours|Trop d appels|Raison|Table invalide|client_token invalide/i.test(msg)) {
        const is429 = /patienter|déjà en cours|Trop d appels/i.test(msg);
        return jsonResponse({ error: msg }, is429 ? 429 : 400);
      }
      console.error("[call-waiter] Insert error:", msg);
      return jsonResponse({ error: "Impossible d'envoyer la demande pour le moment." }, 500);
    }

    return jsonResponse({ ok: true, call: data });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erreur interne";
    console.error("[call-waiter] Fatal:", message);
    return jsonResponse({ error: "Erreur serveur temporaire. Réessayez dans quelques instants." }, 500);
  }
});
