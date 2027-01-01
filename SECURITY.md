# Sécurité — Ce qui a été corrigé et ce qu'il reste à faire

## Corrigé dans le code (cette session)

1. **Clés Supabase retirées du code** (`shared.js`)
   - `DEFAULT_SUPABASE_URL` et `DEFAULT_SUPABASE_ANON_KEY` sont maintenant vides.
   - Configurez-les via `admin.html` (bouton *Connecter Supabase*, stocké dans `localStorage` du navigateur concerné) ou renseignez-les uniquement sur votre poste de déploiement.
   - La clé `sb_publishable_...` est publique par conception : **la vraie sécurité doit venir de RLS** (voir ci-dessous). Si votre dépôt est public, vérifiez qu'aucune clé `service_role` n'a jamais été commitée.

2. **Protection XSS** (`esc()`, `isSafeImageUrl()`, `sanitizeText()` dans `shared.js`)
   - Échappement HTML appliqué aux noms de plats, descriptions, notes, extras, tables, paiements, raisons d'appel et données affichées dans le KDS et l'admin.
   - Validation des URLs d'images (`http:` / `https:` uniquement, bloque `javascript:`).

3. **Validation & anti double-envoi côté client** (`index.html`)
   - Longueur max des notes (200 car.), quantités limitées (1–20), table vérifiée (`Table 1` à `Table 20`), modes de paiement limités à la liste blanche.
   - Bouton *Valider la commande* verrouillé pendant l'envoi (évite les doubles commandes sur mauvaise connexion).
   - Suppression de `.select()` après `.insert()` pour rester compatible avec une RLS qui interdit la lecture publique des commandes.

4. **Protection des écrans staff**
   - `admin.html` : les actions créer/modifier/supprimer/basculer le stock exigent une session Supabase Auth active (`requireAdminAuth()`), avec confirmation avant suppression.
   - `cuisine.html` : écran de connexion staff obligatoire (`staffAuthOverlay`) lorsque Supabase est connecté.

## À faire OBLIGATOIREMENT dans Supabase avant ouverture

1. **Exécuter `supabase_security.sql`** dans *Supabase Dashboard → SQL Editor*.
   - Active RLS sur `menu_items`, `orders`, `waiter_calls`.
   - Interdit aux clients anonymes de lire les commandes ou appels des autres tables.
   - Ajoute un trigger SQL (`enforce_order_prices`) qui **recalcule le total et les prix côté serveur** à partir de `menu_items` (un client ne peut plus envoyer un prix à 0 FCFA).

2. **Créer les comptes staff** dans *Authentication → Users* (gérant + cuisine).
   - Connectez le gérant sur `admin.html` et l'équipe cuisine sur `cuisine.html`.
   - Pour restreindre l'écriture du menu au seul gérant (et pas aux cuisiniers), remplacez la policy `"Staff menu write"` par une condition sur `auth.jwt() ->> 'email'` ou un claim de rôle personnalisé.

3. **Suivi de commande client en direct (amélioration prévue)**
   - Avec RLS activé, la bannière de suivi client affiche la commande envoyée depuis son appareil pendant la session, mais ne suit pas son statut en temps réel depuis la base (car la lecture publique est bloquée, à juste titre).
   - Solution recommandée : ajouter une colonne `client_token uuid` à `orders`, le générer une fois dans le navigateur (`crypto.randomUUID()`), l'envoyer à l'insert, puis autoriser une policy `SELECT` filtrée sur ce token et s'abonner en temps réel à cette seule ligne.

## Reste à faire avant un lancement grand public complet

- **Paiement réel** : Wave / Orange Money ne sont pour l'instant que des mentions (aucun débit). Intégrez les API officielles (ou des liens de paiement marchands vérifiés côté serveur) avant de dire aux clients qu'ils paient en ligne.
- **Anti-spam / rate limiting** : une policy SQL limite le contenu, mais un robot peut insérer de fausses commandes avec la clé publique. Ajoutez une Supabase Edge Function (ou Cloudflare Turnstile captcha invisible) pour limiter le débit par IP/table.
- **Durcissement navigateur** : versions fixes + attributs `integrity` (SRI) sur les scripts CDN, Content Security Policy (CSP), hébergement en HTTPS uniquement (Cloudflare Pages / Netlify / Vercel).
- **Fonctionnel** : gestion du stock par ingrédient/plat, gestion multi-tables (combien de couverts), reçu/ticket de commande imprimable, mentions légales + allergènes + politique de confidentialité.
- **Qualité** : tests automatisés, sauvegardes Supabase activées, alertes si la connexion temps réel tombe.
