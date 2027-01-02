export type TurnstileResult = { ok: boolean; reason?: string; skipped?: boolean };

export async function verifyTurnstileToken(
  token: string,
  ip: string | null,
  expectedAction?: string,
): Promise<TurnstileResult> {
  const secret = (Deno.env.get("TURNSTILE_SECRET_KEY") || "").trim();

  // Sans secret configuré, le captcha serveur n'est pas encore activé (le rate-limit IP reste actif).
  // Définissez TURNSTILE_SECRET_KEY dans les secrets Supabase pour l'exiger obligatoirement.
  if (!secret) {
    console.warn("[turnstile] TURNSTILE_SECRET_KEY non défini : vérification captcha ignorée.");
    return { ok: true, skipped: true };
  }

  if (!token) {
    return { ok: false, reason: "Vérification anti-bot requise. Rechargez la page et réessayez." };
  }

  try {
    const form = new URLSearchParams();
    form.set("secret", secret);
    form.set("response", token);
    form.set("idempotency_key", crypto.randomUUID());
    if (ip && ip !== "unknown") form.set("remoteip", ip);

    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: form,
      signal: AbortSignal.timeout(10000),
    });

    if (!res.ok) {
      return { ok: false, reason: "Service anti-bot momentanément indisponible. Réessayez." };
    }

    const data = await res.json();

    if (!data?.success) {
      return { ok: false, reason: "Captcha invalide ou expiré. Veuillez réessayer." };
    }

    if (expectedAction && data.action && String(data.action) !== expectedAction) {
      return { ok: false, reason: "Token captcha non valide pour cette action." };
    }

    // Vérification optionnelle du domaine (TURNSTILE_HOSTNAMES="monsite.fr,www.monsite.fr")
    const expectedHosts = (Deno.env.get("TURNSTILE_HOSTNAMES") || "")
      .split(",")
      .map((h) => h.trim().toLowerCase())
      .filter(Boolean);

    if (expectedHosts.length > 0) {
      const host = String(data.hostname || "").toLowerCase();
      if (!expectedHosts.includes(host)) {
        return { ok: false, reason: "Captcha refusé pour ce domaine." };
      }
    }

    return { ok: true };
  } catch (err) {
    console.error("[turnstile] Erreur de vérification :", err);
    // Quand un secret est configuré, on échoue FERMÉ (pas de contournement en cas de panne réseau)
    return { ok: false, reason: "Impossible de valider le captcha pour le moment. Réessayez." };
  }
}
