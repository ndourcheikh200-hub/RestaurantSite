import { getSupabaseAdmin } from "../_shared/supabaseAdmin.ts";
import { corsHeaders, jsonResponse } from "../_shared/cors.ts";
import { verifyTurnstileToken } from "../_shared/turnstile.ts";
import { checkRateLimits, getClientIp, intFromEnv } from "../_shared/rateLimit.ts";

type RawItem = {
  name?: unknown;
  qty?: unknown;
  spice?: unknown;
  extras?: unknown;
  note?: unknown;
};

const TABLE_RE = /^Table ([1-9]|1[0-9]|20)$/;
const TOKEN_RE = /^[a-zA-Z0-9_-]{8,128}$/;

function cleanPayment(v: string): string {
  return v === "Especes" ? "Espèces" : v;
}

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
    const paymentMethod = cleanPayment(String(body?.payment_method ?? "").trim());
    const clientToken = String(body?.client_token ?? "").trim();
    const turnstileToken = String(body?.turnstile_token ?? "").trim();
    const items = Array.isArray(body?.items) ? (body.items as RawItem[]) : [];

    // 1) Validation structurelle rapide (avant tout appel externe coûteux)
    if (!TABLE_RE.test(tableNumber)) return jsonResponse({ error: "Numéro de table invalide." }, 400);
    if (!["Wave", "Orange Money", "Espèces"].includes(paymentMethod)) {
      return jsonResponse({ error: "Mode de paiement invalide." }, 400);
    }
    if (!TOKEN_RE.test(clientToken)) {
      return jsonResponse({ error: "Identifiant appareil invalide. Rechargez la page." }, 400);
    }
    if (items.length < 1 || items.length > 30) {
      return jsonResponse({ error: "Votre panier est vide ou contient trop de lignes (max 30)." }, 400);
    }

    // 2) Rate-limit par IP (protège aussi Cloudflare Turnstile des floods, même des requêtes au captcha faux)
    //    Note : plusieurs tables sur le Wi-Fi du restaurant partagent une seule IP publique (NAT).
    //    Seuils par défaut : anti-flood bot élevé pour un humain, mais large pour une salle pleine en Wi-Fi.
    //    Surchargeables via `supabase secrets set ORDER_RL_IP_PER_MIN=...`
    const ipRules = [
      {
        bucketKey: `ip:${ip}`,
        action: "place-order-min",
        maxHits: intFromEnv("ORDER_RL_IP_PER_MIN", 25),
        windowSeconds: 60,
      },
      {
        bucketKey: `ip:${ip}`,
        action: "place-order-10m",
        maxHits: intFromEnv("ORDER_RL_IP_PER_10MIN", 120),
        windowSeconds: 600,
      },
    ];
    const rlIp = await checkRateLimits(ipRules);
    if (!rlIp.ok) {
      return jsonResponse({ error: rlIp.reason }, 429, { "Retry-After": String(rlIp.retryAfter || 60) });
    }

    // 3) Vérification captcha Cloudflare Turnstile (côté serveur uniquement)
    const captcha = await verifyTurnstileToken(turnstileToken, ip, "place_order");
    if (!captcha.ok) {
      return jsonResponse({ error: captcha.reason || "Captcha invalide." }, 403);
    }

    // 4) Rate-limit par appareil (complémentaire à l'IP)
    const tokenRules = [
      {
        bucketKey: `token:${clientToken}`,
        action: "place-order-token-10m",
        maxHits: intFromEnv("ORDER_RL_TOKEN_PER_10MIN", 15),
        windowSeconds: 600,
      },
    ];
    const rlToken = await checkRateLimits(tokenRules);
    if (!rlToken.ok) {
      return jsonResponse({ error: rlToken.reason }, 429, { "Retry-After": String(rlToken.retryAfter || 60) });
    }

    // 5) Nettoyage des items (le trigger SQL recalcule TOUS les prix depuis menu_items)
    const sanitizedItems = items
      .map((it) => ({
        name: String(it?.name ?? "").trim().slice(0, 120),
        qty: Math.min(20, Math.max(1, parseInt(String(it?.qty ?? 1), 10) || 1)),
        spice: String(it?.spice ?? "").trim().slice(0, 30),
        extras: Array.isArray(it?.extras)
          ? it.extras.map((e) => String(e).trim().slice(0, 40)).filter(Boolean).slice(0, 10)
          : [],
        note: String(it?.note ?? "").trim().slice(0, 200),
      }))
      .filter((it) => it.name.length > 0);

    if (!sanitizedItems.length) {
      return jsonResponse({ error: "Panier invalide." }, 400);
    }

    // 6) Insertion via service_role (bypass RLS ; les triggers BEFORE INSERT s'exécutent quand même)
    const admin = getSupabaseAdmin();
    const { data, error } = await admin
      .from("orders")
      .insert({
        table_number: tableNumber,
        payment_method: paymentMethod,
        status: "new",
        total: 0,
        items: sanitizedItems,
        client_token: clientToken,
      })
      .select()
      .single();

    if (error) {
      const msg = String(error.message || "");
      const isSpamOrBusiness =
        /patienter|Limite de commandes|Trop de commandes|Produit introuvable|Trop de suppléments|Montant total invalide|Table invalide|Mode de paiement invalide|client_token invalide/i
          .test(msg);
      const isRateLimit = /patienter|Limite de commandes|Trop de commandes/i.test(msg);
      if (isSpamOrBusiness) {
        return jsonResponse({ error: msg }, isRateLimit ? 429 : 400);
      }
      console.error("[place-order] Insert error:", msg);
      return jsonResponse({ error: "La commande n'a pas pu être enregistrée. Appelez le serveur si le problème persiste." }, 500);
    }

    return jsonResponse({ ok: true, order: data });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erreur interne";
    console.error("[place-order] Fatal:", message);
    return jsonResponse({ error: "Erreur serveur temporaire. Réessayez dans quelques instants." }, 500);
  }
});
