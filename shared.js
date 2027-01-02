// =========================================================================
// TERANGA LOUNGE & GRILL — MODULE PARTAGÉ (Données, LocalStorage & Supabase)
// =========================================================================

const CATEGORIES = ['Tous', 'Entrées', 'Plats', 'Grillades', 'Boissons', 'Desserts'];
const MENU_STORAGE_KEY = 'teranga_menu_items_v1';
const STORAGE_KEY = 'teranga_kds_state_v1';
const SUPA_CONFIG_KEY = 'teranga_supabase_config_v1';
const CLIENT_TOKEN_KEY = 'teranga_client_token_v1';

// Configuration production PUBLIQUE : URL + clé anon / publishable uniquement.
// La sécurité repose sur RLS + rôles staff en SQL + Edge Functions (captcha + rate-limit IP).
// NE JAMAIS mettre la clé service_role / sb_secret ici.
const DEFAULT_SUPABASE_URL = 'https://anhcimhiwtphwjsuurmw.supabase.co';
const DEFAULT_SUPABASE_ANON_KEY = 'sb_publishable_-BRHHDmT1_FWZsDaJ-X7Uw_JIeCYQAo';

// Anti-bot Cloudflare Turnstile : collez votre SITE KEY publique ici (ex: '0x4AAAA...').
// Le SECRET correspondant se met uniquement dans les secrets des Edge Functions (TURNSTILE_SECRET_KEY).
const TURNSTILE_SITE_KEY = '0x4AAAAAAHNU0VBMZTP5o5L8';
const ORDER_FUNCTION_NAME = 'place-order';
const WAITER_FUNCTION_NAME = 'call-waiter';

const SPICE_OPTIONS = ['Doux', 'Moyen', 'Pimenté 🔥'];
const EXTRAS = [
  { id: 'alloco', label: 'Alloco', price: 1000 },
  { id: 'frites', label: 'Frites', price: 1000 },
  { id: 'riz', label: 'Riz blanc', price: 500 },
  { id: 'piment', label: 'Piment maison', price: 300 }
];

const DEFAULT_MENU_ITEMS = [
  { id: 'thieb-rouge', name: 'Thieboudienne Rouge', category: 'Plats', price: 4500, desc: 'Riz cassé rouge mijoté, thiof frais, légumes du marché et yett.', emoji: '🍛', color: 'from-orange-500 to-red-500', image: 'https://images.unsplash.com/photo-1604329760661-e71dc83f8f26?auto=format&fit=crop&w=400&q=75', available: true, hasSpice: true },
  { id: 'yassa-poulet', name: 'Yassa Poulet', category: 'Plats', price: 3500, desc: 'Poulet mariné au citron vert, moutarde de Dijon et oignons caramélisés.', emoji: '🍗', color: 'from-amber-400 to-yellow-600', image: 'https://images.unsplash.com/photo-1598515214211-89d3c73ae83b?auto=format&fit=crop&w=400&q=75', available: true, hasSpice: true },
  { id: 'mafe-boeuf', name: 'Mafé Bœuf', category: 'Plats', price: 4000, desc: 'Ragoût de bœuf fondant à la pâte d\'arachide grillée et patates douces.', emoji: '🥘', color: 'from-amber-700 to-orange-800', image: 'https://images.unsplash.com/photo-1547592166-23ac45744acd?auto=format&fit=crop&w=400&q=75', available: true, hasSpice: true },
  { id: 'dibi-agneau', name: 'Dibi Agneau', category: 'Grillades', price: 5000, desc: 'Agneau grillé au feu de bois, oignons frais, moutarde et épices nokoss.', emoji: '🥩', color: 'from-stone-700 to-amber-800', image: 'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=400&q=75', available: true, hasSpice: true },
  { id: 'fataya-complet', name: 'Fataya Complet', category: 'Entrées', price: 1500, desc: 'Chaussons dorés au poisson épicé, servis avec sauce tomate maison et frites.', emoji: '🥟', color: 'from-amber-500 to-orange-600', image: 'https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=400&q=75', available: true, hasSpice: true },
  { id: 'pastels-thon', name: 'Pastels Thon', category: 'Entrées', price: 2000, desc: 'Portion de 5 beignets croustillants farcis au thon, accompagnés de sauce tomate.', emoji: '🍤', color: 'from-orange-400 to-amber-600', image: 'https://images.unsplash.com/photo-1626082927389-6cd097cdc6ec?auto=format&fit=crop&w=400&q=75', available: true, hasSpice: true },
  { id: 'bissap-rouge', name: 'Bissap Rouge', category: 'Boissons', price: 1000, desc: 'Fleurs d\'hibiscus infusées à la menthe fraîche et fleur d\'oranger.', emoji: '🍷', color: 'from-rose-600 to-pink-700', image: 'https://images.unsplash.com/photo-1544145945-f90425340c7e?auto=format&fit=crop&w=400&q=75', available: true, hasSpice: false },
  { id: 'bouye', name: 'Bouye', category: 'Boissons', price: 1200, desc: 'Nectar onctueux de fruit de baobab parfumé à la vanille et muscade.', emoji: '🥛', color: 'from-amber-200 to-stone-400', image: 'https://images.unsplash.com/photo-1553530666-ba11a7da3888?auto=format&fit=crop&w=400&q=75', available: true, hasSpice: false },
  { id: 'cafe-touba', name: 'Café Touba', category: 'Boissons', price: 500, desc: 'Café épicé traditionnel au poivre de Guinée (djar) et clou de girofle.', emoji: '☕', color: 'from-stone-800 to-amber-950', image: 'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&w=400&q=75', available: true, hasSpice: false },
  { id: 'thiacry', name: 'Thiacry', category: 'Desserts', price: 1500, desc: 'Grains de mil tendres, yaourt onctueux vanillé, noix de muscade et raisins secs.', emoji: '🍨', color: 'from-orange-200 to-amber-400', image: 'https://images.unsplash.com/photo-1488477181946-6428a0291777?auto=format&fit=crop&w=400&q=75', available: true, hasSpice: false }
];

let MENU_ITEMS = loadMenuItems();
let state = loadLocalState();
let supabaseClient = null;
let supabaseConnected = false;
let realtimeChannels = [];
let soundEnabled = true;

function formatFCFA(amount) {
  return Number(amount || 0).toLocaleString('fr-FR') + ' FCFA';
}

function getCurrentTimeStr(dateObj = new Date()) {
  return new Date(dateObj).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeText(value, max = 200) {
  return String(value ?? '').trim().slice(0, max);
}

function isSafeImageUrl(url) {
  if (!url) return false;
  try { const u = new URL(url); return u.protocol === 'https:' || u.protocol === 'http:'; } catch { return false; }
}

// ==================== RÔLES STAFF (RBAC vérifié côté serveur + contrôlé ici pour l'UI) ====================
// Rôles : 'manager' (gérant : carte, QR, KDS, rôles) et 'kitchen' (cuisine : KDS uniquement).
// SÉCURITÉ : on ne lit JAMAIS user_metadata.role (modifiable par l'utilisateur via l'API Auth).
// Source de vérité : table public.staff_roles (via RLS user_id = auth.uid()), repli app_metadata.role.

const STAFF_ROLES = { MANAGER: 'manager', KITCHEN: 'kitchen' };

function normalizeRole(role) {
  const r = String(role || '').toLowerCase().trim();
  if (['manager', 'admin', 'owner', 'gerant', 'gérant'].includes(r)) return STAFF_ROLES.MANAGER;
  if (['kitchen', 'cuisine'].includes(r)) return STAFF_ROLES.KITCHEN;
  return '';
}

function getUserRole(user) {
  if (!user) return '';
  const meta = user.app_metadata || {};
  return normalizeRole(meta.role || meta.staff_role || '');
}

function roleLabel(role) {
  if (role === STAFF_ROLES.MANAGER) return 'Gérant';
  if (role === STAFF_ROLES.KITCHEN) return 'Cuisine';
  return 'Sans rôle';
}

async function getCurrentStaffSession() {
  if (!supabaseConnected || !supabaseClient) return { session: null, user: null, role: '' };
  try {
    const { data: { session } } = await supabaseClient.auth.getSession();
    const user = session?.user || null;
    if (!user) return { session: null, user: null, role: '' };

    let role = '';
    let checkedTable = false;
    try {
      const { data, error } = await supabaseClient
        .from('staff_roles')
        .select('role')
        .eq('user_id', user.id)
        .maybeSingle();
      if (!error) {
        checkedTable = true;
        role = data?.role ? normalizeRole(data.role) : '';
      }
    } catch (e) { /* fallback ci-dessous si la table staff_roles n'existe pas encore */ }

    // Repli app_metadata.role UNIQUEMENT si la table staff_roles n'a pas pu être lue
    // (script SQL pas encore exécuté). Si la table existe, elle fait foi à 100 % (révocation immédiate).
    if (!checkedTable) role = getUserRole(user);
    return { session, user, role };
  } catch (e) {
    return { session: null, user: null, role: '' };
  }
}

async function requireStaffRole(allowedRoles = []) {
  const ctx = await getCurrentStaffSession();
  if (!ctx.session) return { ok: false, reason: 'auth', ...ctx };
  if (!ctx.role) return { ok: false, reason: 'role_missing', ...ctx };
  if (allowedRoles.length && !allowedRoles.includes(ctx.role)) return { ok: false, reason: 'forbidden', ...ctx };
  return { ok: true, reason: '', ...ctx };
}

function formatRoleError(result, allowedRoles = []) {
  if (!result || result.ok) return '';
  if (result.reason === 'auth') return 'Connexion requise.';
  if (result.reason === 'role_missing') return "Ce compte n'a aucun rôle staff assigné. Demandez au gérant de lui attribuer le rôle manager ou kitchen.";
  if (result.reason === 'forbidden') return `Accès refusé. Rôle requis : ${allowedRoles.map(roleLabel).join(' ou ')}. Votre rôle actuel : ${roleLabel(result.role)}.`;
  return 'Accès refusé.';
}

// ==================== ANTI-BOT (Cloudflare Turnstile) ====================
// Le widget est rendu dans #turnstileContainer, qui DOIT être hors des modales/tiroirs
// et dans un parent toujours visible (jamais display:none) pour pouvoir s'afficher si Cloudflare demande une interaction.
let turnstileScriptPromise = null;
let turnstileInFlight = null;

function ensureTurnstileScript() {
  if (!TURNSTILE_SITE_KEY) return Promise.reject(new Error('Site key captcha non configurée.'));
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (turnstileScriptPromise) return turnstileScriptPromise;
  turnstileScriptPromise = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    s.async = true;
    s.defer = true;
    s.dataset.turnstile = '1';
    s.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error('Captcha indisponible.')));
    s.onerror = () => {
      turnstileScriptPromise = null;
      reject(new Error('Chargement du captcha impossible (vérifiez votre connexion).'));
    };
    document.head.appendChild(s);
  });
  return turnstileScriptPromise;
}

// Retourne un token Turnstile frais (usage unique), ou '' si TURNSTILE_SITE_KEY n'est pas renseignée.
async function getTurnstileToken(action = 'submit') {
  if (!TURNSTILE_SITE_KEY) return '';
  if (turnstileInFlight) return turnstileInFlight;

  turnstileInFlight = (async () => {
    await ensureTurnstileScript();
    const container = document.getElementById('turnstileContainer');
    if (!container) throw new Error('Conteneur captcha introuvable sur la page.');

    return new Promise((resolve, reject) => {
      let settled = false;
      let renderedId = null;

      const cleanup = () => {
        if (renderedId !== null && window.turnstile) {
          try { window.turnstile.remove(renderedId); } catch (e) {}
        }
        renderedId = null;
      };

      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(new Error('La vérification anti-bot a pris trop de temps. Réessayez.'));
      }, 30000);

      const finish = (err, token) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        cleanup();
        if (err) reject(err); else resolve(token || '');
      };

      try {
        renderedId = window.turnstile.render(container, {
          sitekey: TURNSTILE_SITE_KEY,
          size: 'compact',
          appearance: 'interaction-only',
          execution: 'execute',
          action: String(action || 'submit').slice(0, 32),
          callback: (token) => finish(null, token),
          'error-callback': () => finish(new Error('Échec de la vérification anti-bot. Veuillez réessayer.')),
          'expired-callback': () => finish(new Error('Captcha expiré. Veuillez réessayer.'))
        });
        window.turnstile.execute(renderedId);
      } catch (e) {
        finish(e);
      }
    });
  })();

  try {
    return await turnstileInFlight;
  } finally {
    turnstileInFlight = null;
  }
}

// Appelle une Edge Function publique et remonte le VRAI message d'erreur serveur (ex: 429 rate-limit, 403 captcha)
async function invokePublicFunction(functionName, payload) {
  if (!supabaseConnected || !supabaseClient) {
    throw new Error("Connexion au serveur du restaurant indisponible. Vérifiez votre réseau.");
  }

  const { data, error } = await supabaseClient.functions.invoke(functionName, { body: payload });

  if (error) {
    let serverMessage = '';
    let status = 0;
    try {
      const ctx = error.context;
      if (ctx && typeof ctx.clone === 'function') {
        status = Number(ctx.status) || 0;
        const parsed = await ctx.clone().json();
        if (parsed?.error) serverMessage = String(parsed.error);
        else if (parsed?.message) serverMessage = String(parsed.message);
      }
    } catch (_) { /* pas de JSON dans la réponse d'erreur */ }

    if (!serverMessage && status === 404) {
      serverMessage = `Le service sécurisé « ${functionName} » n'est pas encore déployé sur Supabase.`;
    } else if (!serverMessage && status === 401) {
      serverMessage = "Accès refusé par la passerelle Supabase (vérifiez que verify_jwt = false est configuré pour la fonction).";
    }

    throw new Error(serverMessage || error.message || 'Service momentanément indisponible.');
  }

  if (data && data.error) throw new Error(String(data.error));
  return data;
}

function generateClientToken() {
  try {
    if (window.crypto && window.crypto.getRandomValues) {
      const bytes = new Uint8Array(16);
      window.crypto.getRandomValues(bytes);
      bytes[6] = (bytes[6] & 0x0f) | 0x40;
      bytes[8] = (bytes[8] & 0x3f) | 0x80;
      const hex = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
      return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
    }
  } catch (e) {}
  return 'ct_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 10);
}

function getClientToken() {
  try {
    const existing = localStorage.getItem(CLIENT_TOKEN_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,128}$/.test(existing)) return existing;
    const created = generateClientToken();
    localStorage.setItem(CLIENT_TOKEN_KEY, created);
    return created;
  } catch (e) {
    return generateClientToken();
  }
}

function loadMenuItems() {
  try {
    const raw = localStorage.getItem(MENU_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (e) {}
  return DEFAULT_MENU_ITEMS.map(item => ({ ...item }));
}

function saveMenuItems() {
  try { localStorage.setItem(MENU_STORAGE_KEY, JSON.stringify(MENU_ITEMS)); } catch (e) {}
}

function createInitialOrders() {
  return [
    {
      id: 101, table: 'Table 2', time: '12:42', payment: 'Wave', status: 'preparing', total: 10000,
      items: [
        { name: 'Thieboudienne Rouge', qty: 2, unitPrice: 4500, spice: 'Doux', extras: [], note: 'Bien chaud svp' },
        { name: 'Bissap Rouge', qty: 1, unitPrice: 1000, spice: '', extras: [], note: 'Peu sucré' }
      ]
    },
    {
      id: 102, table: 'Table 7', time: '12:55', payment: 'Orange Money', status: 'new', total: 7200,
      items: [
        { name: 'Dibi Agneau', qty: 1, unitPrice: 5000, spice: 'Pimenté 🔥', extras: ['Alloco'], note: 'Bien grillé' },
        { name: 'Bouye', qty: 1, unitPrice: 1200, spice: '', extras: [], note: '' }
      ]
    }
  ];
}

function loadLocalState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.orders)) return parsed;
    }
  } catch (e) {}
  return { nextOrderId: 103, orders: createInitialOrders(), waiterAlerts: [] };
}

function saveLocalState() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
}

function mapDbOrderToLocal(row) {
  return {
    id: row.id,
    table: row.table_number,
    time: getCurrentTimeStr(row.created_at),
    payment: row.payment_method,
    status: row.status,
    total: row.total,
    items: Array.isArray(row.items) ? row.items : [],
    clientToken: row.client_token || ''
  };
}

function mapDbCallToLocal(row) {
  return {
    id: row.id,
    table: row.table_number,
    reason: row.reason,
    time: getCurrentTimeStr(row.created_at)
  };
}

function mapDbMenuItemToLocal(row) {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    price: Number(row.price || 0),
    desc: row.description || '',
    emoji: row.emoji || '🍽️',
    color: 'from-emerald-600 to-teal-700',
    image: row.image || '',
    available: row.available !== false,
    hasSpice: row.has_spice !== false
  };
}

function playNotificationSound(type = 'order') {
  if (!soundEnabled) return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    if (type === 'order') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, ctx.currentTime);
      osc.frequency.setValueAtTime(880, ctx.currentTime + 0.12);
      gain.gain.setValueAtTime(0.18, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.42);
    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(740, ctx.currentTime);
      osc.frequency.setValueAtTime(520, ctx.currentTime + 0.14);
      gain.gain.setValueAtTime(0.16, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.36);
    }
  } catch (e) {}
}

function showGlobalToast(msg, type = 'info') {
  const el = document.getElementById('globalToast');
  if (!el) return;
  el.textContent = msg;
  el.className = `fixed bottom-5 right-5 z-50 border text-xs font-semibold px-4 py-3 rounded-xl shadow-2xl ${
    type === 'error' ? 'bg-rose-950 border-rose-700 text-rose-100' : 'bg-slate-900 border-slate-700 text-white'
  }`;
  el.classList.remove('hidden');
  clearTimeout(window._gToast);
  window._gToast = setTimeout(() => el.classList.add('hidden'), 3200);
}

function updateConnectionBadgeUI() {
  const badge = document.getElementById('connStatusBadge');
  if (!badge) return;
  if (supabaseConnected) {
    badge.className = 'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30';
    badge.innerHTML = `<span class="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span> Supabase Temps Réel`;
  } else {
    badge.className = 'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30';
    badge.innerHTML = `<span class="w-1.5 h-1.5 rounded-full bg-amber-400"></span> Mode Démo local`;
  }
}

function disconnectRealtimeChannels() {
  if (supabaseClient && realtimeChannels.length) {
    realtimeChannels.forEach(ch => { try { supabaseClient.removeChannel(ch); } catch (e) {} });
  }
  realtimeChannels = [];
}

let supabaseAuthSubscription = null;
let myOrdersPollTimer = null;
let lastMyOrdersSignature = '';
let clientModeActive = false;
let activeClientTokenForPoll = '';

async function initSupabaseAuto(onSyncCallback, options = {}) {
  try {
    // 1. Priorité aux clés sauvegardées dans le navigateur (via admin.html)
    const raw = localStorage.getItem(SUPA_CONFIG_KEY);
    if (raw) {
      const cfg = JSON.parse(raw);
      if (cfg.url && cfg.key && cfg.autoConnect) {
        return await connectSupabaseShared(cfg.url, cfg.key, true, onSyncCallback, options);
      }
    }
    // 2. Sinon, connexion automatique avec les clés publiques par défaut
    if (DEFAULT_SUPABASE_URL && DEFAULT_SUPABASE_ANON_KEY) {
      return await connectSupabaseShared(DEFAULT_SUPABASE_URL, DEFAULT_SUPABASE_ANON_KEY, true, onSyncCallback, options);
    }
  } catch (e) {}
  return false;
}

// Récupère UNIQUEMENT les commandes de cet appareil via la RPC sécurisée (RLS stricte respectée)
async function fetchMyOrdersFromServer(token) {
  const tok = token || getClientToken();
  if (!supabaseConnected || !supabaseClient || !tok) return false;
  const { data, error } = await supabaseClient.rpc('get_my_orders', { p_client_token: tok, p_limit: 10 });
  if (error || !Array.isArray(data)) return false;
  const mapped = data.map(mapDbOrderToLocal);
  const signature = mapped.map(o => `${o.id}:${o.status}:${o.total}`).join('|');
  const changed = signature !== lastMyOrdersSignature;
  lastMyOrdersSignature = signature;
  state.orders = mapped;
  return changed;
}

async function connectSupabaseShared(url, key, silent = false, onSyncCallback = () => {}, options = {}) {
  if (!window.supabase || !window.supabase.createClient) {
    if (!silent) showGlobalToast('SDK Supabase indisponible', 'error');
    return false;
  }

  // Sécurité : interdire le stockage d'une clé secrète (service_role / sb_secret) dans le navigateur
  if (isLikelySecretKey(key)) {
    if (!silent) showGlobalToast('Clé refusée : utilisez la clé publique (anon / sb_publishable), jamais service_role.', 'error');
    return false;
  }

  try {
    disconnectRealtimeChannels();
    if (supabaseAuthSubscription) {
      try { supabaseAuthSubscription.unsubscribe(); } catch (e) {}
      supabaseAuthSubscription = null;
    }
    if (myOrdersPollTimer) {
      clearInterval(myOrdersPollTimer);
      myOrdersPollTimer = null;
    }

    const cleanUrl = String(url || '').trim().replace(/\/+$/, '');
    const cleanKey = String(key || '').trim();
    clientModeActive = options.mode === 'client' || Boolean(options.onlyOwnOrdersToken);
    activeClientTokenForPoll = options.clientToken || options.onlyOwnOrdersToken || '';

    supabaseClient = window.supabase.createClient(cleanUrl, cleanKey);

    // La carte est en lecture publique : sert aussi de test de connexion
    const { data: menuData, error: menuErr } = await supabaseClient
      .from('menu_items').select('*').order('created_at', { ascending: true });
    if (menuErr) throw menuErr;
    if (Array.isArray(menuData) && menuData.length > 0) {
      MENU_ITEMS = menuData.map(mapDbMenuItemToLocal);
      saveMenuItems();
    }

    supabaseConnected = true;
    try { localStorage.setItem(SUPA_CONFIG_KEY, JSON.stringify({ url: cleanUrl, key: cleanKey, autoConnect: true })); } catch (e) {}

    async function loadStaffData() {
      if (clientModeActive || !supabaseConnected || !supabaseClient) return;
      const { data: sessionData } = await supabaseClient.auth.getSession();
      if (!sessionData?.session) {
        state.orders = [];
        state.waiterAlerts = [];
        return;
      }
      const { data: ordersData, error: ordersErr } = await supabaseClient
        .from('orders').select('*').order('created_at', { ascending: false }).limit(100);
      if (!ordersErr && Array.isArray(ordersData)) state.orders = ordersData.map(mapDbOrderToLocal);

      const { data: callsData } = await supabaseClient
        .from('waiter_calls').select('*').eq('resolved', false).order('created_at', { ascending: false });
      if (Array.isArray(callsData)) state.waiterAlerts = callsData.map(mapDbCallToLocal);
    }

    let realtimeBuildSeq = 0;
    async function rebuildRealtimeChannels() {
      const mySeq = ++realtimeBuildSeq;
      disconnectRealtimeChannels();
      const channels = [];

      // Canal public : carte / disponibilités
      const menuChannel = supabaseClient.channel('public:menu_items')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'menu_items' }, payload => {
          if (payload.eventType === 'INSERT') {
            const item = mapDbMenuItemToLocal(payload.new);
            if (!MENU_ITEMS.some(i => i.id === item.id)) MENU_ITEMS.push(item);
          } else if (payload.eventType === 'UPDATE') {
            const updated = mapDbMenuItemToLocal(payload.new);
            const idx = MENU_ITEMS.findIndex(i => i.id === updated.id);
            if (idx !== -1) MENU_ITEMS[idx] = updated;
          } else if (payload.eventType === 'DELETE') {
            MENU_ITEMS = MENU_ITEMS.filter(i => i.id !== payload.old.id);
          }
          saveMenuItems();
          onSyncCallback('menu');
        }).subscribe();
      channels.push(menuChannel);

      // Canaux staff (commandes + appels) : uniquement pour l'interface staff avec session Auth
      if (!clientModeActive) {
        const { data: sessionData } = await supabaseClient.auth.getSession();
        if (sessionData?.session) {
          const ordersChannel = supabaseClient.channel('public:orders')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, payload => {
              if (payload.eventType === 'INSERT') {
                const newO = mapDbOrderToLocal(payload.new);
                if (!state.orders.some(o => o.id === newO.id)) {
                  state.orders.unshift(newO);
                  playNotificationSound('order');
                  showGlobalToast(`Nouvelle commande #${newO.id} (${newO.table})`);
                }
              } else if (payload.eventType === 'UPDATE') {
                const updated = mapDbOrderToLocal(payload.new);
                const idx = state.orders.findIndex(o => o.id === updated.id);
                if (idx !== -1) state.orders[idx] = updated;
              } else if (payload.eventType === 'DELETE') {
                state.orders = state.orders.filter(o => o.id !== payload.old.id);
              }
              onSyncCallback('orders');
            }).subscribe();

          const callsChannel = supabaseClient.channel('public:waiter_calls')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'waiter_calls' }, payload => {
              if (payload.eventType === 'INSERT' && !payload.new.resolved) {
                const newC = mapDbCallToLocal(payload.new);
                if (!state.waiterAlerts.some(a => a.id === newC.id)) {
                  state.waiterAlerts.unshift(newC);
                  playNotificationSound('waiter');
                  showGlobalToast(`Appel serveur : ${newC.table}`);
                }
              } else if (payload.eventType === 'UPDATE' && payload.new.resolved) {
                state.waiterAlerts = state.waiterAlerts.filter(a => a.id !== payload.new.id);
              }
              onSyncCallback('calls');
            }).subscribe();

          channels.push(ordersChannel, callsChannel);
        }
      }

      // Si une reconstruction plus récente a démarré pendant l'attente, on nettoie celle-ci
      if (mySeq !== realtimeBuildSeq) {
        channels.forEach(ch => { try { supabaseClient.removeChannel(ch); } catch (e) {} });
        return;
      }
      realtimeChannels = channels;
    }

    // Connexion initiale selon le contexte (client vs staff)
    if (clientModeActive) {
      const tok = activeClientTokenForPoll || getClientToken();
      activeClientTokenForPoll = tok;
      lastMyOrdersSignature = '';
      await fetchMyOrdersFromServer(tok);
      state.waiterAlerts = [];
      myOrdersPollTimer = setInterval(async () => {
        if (!supabaseConnected || !supabaseClient || document.hidden) return;
        const changed = await fetchMyOrdersFromServer(activeClientTokenForPoll);
        if (changed) onSyncCallback('orders');
      }, 10000);
    } else {
      await loadStaffData();
    }

    await rebuildRealtimeChannels();

    // Réagit aux connexions / déconnexions staff sans bloquer le verrou Auth de supabase-js
    const { data: authListener } = supabaseClient.auth.onAuthStateChange((event) => {
      if (!['SIGNED_IN', 'SIGNED_OUT', 'USER_UPDATED'].includes(event)) return;
      setTimeout(async () => {
        if (!supabaseClient) return;
        try {
          if (!clientModeActive) {
            await loadStaffData();
            await rebuildRealtimeChannels();
            onSyncCallback('orders');
          }
          onSyncCallback('auth');
        } catch (e) {}
      }, 50);
    });
    supabaseAuthSubscription = authListener?.subscription || null;

    updateConnectionBadgeUI();
    onSyncCallback('all');
    if (!silent) showGlobalToast('✅ Connecté à Supabase en temps réel !');
    return true;
  } catch (err) {
    supabaseConnected = false;
    updateConnectionBadgeUI();
    if (!silent) showGlobalToast('Erreur Supabase : ' + (err.message || 'Vérifiez vos clés'), 'error');
    return false;
  }
}

function isLikelySecretKey(key) {
  const k = String(key || '').trim();
  if (!k) return false;
  if (k.startsWith('sb_secret_')) return true;
  // Les anciennes clés JWT contiennent le claim "role":"service_role"
  try {
    const parts = k.split('.');
    if (parts.length === 3) {
      let b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      b64 += '='.repeat((4 - (b64.length % 4)) % 4);
      const payload = JSON.parse(atob(b64));
      if (payload?.role === 'service_role') return true;
    }
  } catch (e) {}
  return false;
}