/* ============================================================
   supabaseClient.js
   ------------------------------------------------------------
   Ce fichier contient les DEUX informations qui permettent à ton
   site de "parler" à ta base de données Supabase :
     1. L'URL de ton projet
     2. La clé "anon public" (celle qui est SANS DANGER à exposer
        ici, contrairement à la clé "secret"/"service_role")

   ⚠️ REMPLACE les deux lignes ci-dessous par TES vraies valeurs,
   trouvées dans Supabase → Project Settings → API.
   ============================================================ */

const SUPABASE_URL = "https://rjgjhxrxwcnyqepqxaek.supabase.co";       // ex: https://xxxxx.supabase.co
const SUPABASE_ANON_KEY = "sb_publishable_CxgCcK-kHJHX3pvx5K1Fig_QJYx0XBb"; // ex: sb_publishable_xxxxx

// On appelle notre connexion "supabaseClient" (et non "supabase") pour éviter
// un conflit de nom avec la librairie elle-même, qui utilise déjà ce mot.
const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
