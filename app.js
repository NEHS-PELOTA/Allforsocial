/* ============================================================
   ALLFORSOCIAL — app.js (version desktop)
   ------------------------------------------------------------
   Nouveauté par rapport à la version mobile : le menu latéral
   (sidebar) n'est pas écrit à la main dans le HTML. On le
   CONSTRUIT ici, à partir d'une simple liste JavaScript.
   Avantage : pour ajouter un écran, on ajoute une ligne ici,
   pas besoin de dupliquer du HTML à 3 endroits différents.
   ============================================================ */

// Le "plan du site" : pour chaque rôle, la liste ordonnée des écrans
// avec un nom technique (screen) et un libellé affiché (label).
const screensByPersona = {
  expediteur: [
    { screen: "accueil", label: "Accueil" },
    { screen: "creation", label: "Nouvelle livraison" },
    { screen: "tarif", label: "Tarif" },
    { screen: "paiement", label: "Paiement" },
    { screen: "livreurs", label: "Choisir un livreur" },
    { screen: "attente", label: "Attente de réponse" },
    { screen: "suivi", label: "Suivi" },
  ],
  livreur: [
    { screen: "dashboard", label: "Tableau de bord" },
    { screen: "mission", label: "Mission entrante" },
    { screen: "navigation", label: "Navigation" },
    { screen: "otp", label: "Code OTP" },
    { screen: "credite", label: "Gain crédité" },
  ],
  destinataire: [
    { screen: "login", label: "Connexion" },
    { screen: "verify", label: "Vérification" },
    { screen: "notif", label: "Notification" },
    { screen: "suivi", label: "Suivi" },
    { screen: "otp", label: "Code de réception" },
    { screen: "notation", label: "Notation" },
  ],
  admin: [
    { screen: "validation", label: "Livreurs en attente" },
  ],
};

const state = {
  currentPersona: "expediteur",
  currentScreen: { expediteur: "accueil", livreur: "dashboard", destinataire: "login", admin: "validation" },
};

const allScreens = document.querySelectorAll(".screen");
const roleButtons = document.querySelectorAll(".role-btn");
const sideNav = document.getElementById("sideNav");

// ---- Construit le menu latéral pour le rôle actuellement sélectionné ----
function renderSideNav() {
  const persona = state.currentPersona;
  const items = screensByPersona[persona];

  // On vide le menu précédent...
  sideNav.innerHTML = "";

  // ...puis on crée un bouton par écran de ce rôle
  items.forEach((item) => {
    const btn = document.createElement("button");
    btn.className = "side-link";
    btn.textContent = item.label;
    btn.dataset.goto = `${persona}:${item.screen}`;
    if (item.screen === state.currentScreen[persona]) {
      btn.classList.add("is-active");
    }
    sideNav.appendChild(btn);
  });
}

// ---- Affiche le bon écran + met à jour les états visuels ----
function render() {
  const persona = state.currentPersona;
  const screenName = state.currentScreen[persona];

  allScreens.forEach((section) => {
    const matches = section.dataset.persona === persona && section.dataset.screen === screenName;
    section.classList.toggle("is-active", matches);
  });

  roleButtons.forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.persona === persona);
  });

  renderSideNav();
}

// ---- Clic sur un rôle dans la sidebar ----
roleButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    state.currentPersona = btn.dataset.persona;
    render();
  });
});

// ---- Clic sur n'importe quel élément "data-goto" (boutons ET liens du menu) ----
// Délégation d'événements : un seul écouteur sur tout le document,
// qui vérifie ensuite quel élément précis a été cliqué.
document.addEventListener("click", (event) => {
  const target = event.target.closest("[data-goto]");
  if (!target) return;

  const [persona, screen] = target.dataset.goto.split(":");
  state.currentPersona = persona;
  state.currentScreen[persona] = screen;
  render();
});

render();

/* ============================================================
   COURSES RÉCENTES — première vraie donnée affichée depuis Supabase
   ------------------------------------------------------------
   1. On demande à Supabase les 5 dernières lignes de "Livraison"
   2. Pour chacune, on construit le petit bloc HTML (comme avant,
      mais généré par du code au lieu d'être écrit à la main)
   3. On insère le tout dans #coursesRecentes
   ============================================================ */
async function chargerCoursesRecentes() {
  const container = document.getElementById("coursesRecentes");

  const { data, error } = await supabaseClient
    .from("Livraison")
    .select("*")
    .order("id", { ascending: false })
    .limit(5);

  if (error) {
    container.innerHTML = `<p class="hint">Erreur de chargement : ${error.message}</p>`;
    console.error(error);
    return;
  }

  if (!data || data.length === 0) {
    container.innerHTML = `<p class="hint">Aucune course pour l'instant.</p>`;
    return;
  }

  // .map() transforme chaque ligne de données en un morceau de HTML,
  // puis .join("") recolle tous ces morceaux en un seul long texte
  container.innerHTML = data
    .map(
      (course) => `
        <div class="list-card">
          <span>📦</span>
          <span class="list-card__text">
            <b>#${course.id} · ${course.quartier_depart || "?"} → ${course.quartier_arrivee || "?"}</b><br />
            <small class="ok">✓ ${course.statut || "En attente"}</small>
          </span>
          <span class="mono">${course.prix ?? 0} F</span>
        </div>
      `
    )
    .join("");
}

chargerCoursesRecentes();

/* ============================================================
   PRIX NÉGOCIÉ PAR LE CLIENT (plus de calcul automatique)
   ------------------------------------------------------------
   Le client saisit lui-même son prix. La commission de la
   plateforme reste FIXE à 30%, quel que soit le montant négocié.
   Ces fonctions mettent à jour tous les écrans concernés dès
   que ce prix change, pour que tout reste cohérent.
   ============================================================ */
const TAUX_COMMISSION = 0.30;

function formatFCFA(montant) {
  return montant.toLocaleString("fr-FR") + " F";
}

function appliquerPrixPropose() {
  const input = document.getElementById("prixPropose");
  if (!input) return;

  const prix = Number(input.value) || 0;
  const commission = Math.round(prix * TAUX_COMMISSION);
  const gainNet = prix - commission;

  // Écran "Votre proposition" (expéditeur)
  const tarifAffiche = document.getElementById("tarifAffiche");
  if (tarifAffiche) tarifAffiche.textContent = formatFCFA(prix);

  // Écran "Paiement" (expéditeur)
  const paiementAffiche = document.getElementById("paiementAffiche");
  if (paiementAffiche) paiementAffiche.textContent = formatFCFA(prix);
  const btnPayerFinal = document.getElementById("btnPayerFinal");
  if (btnPayerFinal) btnPayerFinal.textContent = `Payer ${formatFCFA(prix)} →`;

  // Écran "Nouvelle mission" (livreur)
  const missionGainNet = document.getElementById("missionGainNet");
  if (missionGainNet) missionGainNet.textContent = formatFCFA(gainNet);
  const missionDetailPrix = document.getElementById("missionDetailPrix");
  if (missionDetailPrix) {
    missionDetailPrix.textContent = `Le client propose ${formatFCFA(prix)} · Commission plateforme 30% (${formatFCFA(commission)})`;
  }

  // Écran "Livraison confirmée" (livreur, après OTP)
  const crediteClient = document.getElementById("crediteClient");
  if (crediteClient) crediteClient.textContent = formatFCFA(prix);
  const crediteCommission = document.getElementById("crediteCommission");
  if (crediteCommission) crediteCommission.textContent = `− ${formatFCFA(commission)}`;
  const crediteNet = document.getElementById("crediteNet");
  if (crediteNet) crediteNet.textContent = formatFCFA(gainNet);
}

// On recalcule à chaque fois que le client tape un nouveau montant...
document.addEventListener("input", (event) => {
  if (event.target && event.target.id === "prixPropose") {
    appliquerPrixPropose();
  }
});

// ...et aussi dès le chargement de la page, pour que les écrans
// affichent déjà une valeur cohérente avant toute saisie.
appliquerPrixPropose();

/* ============================================================
   SÉLECTION DES CHIPS (type de colis) ET OPTIONS (urgence)
   ------------------------------------------------------------
   Simple gestion "un seul choix actif à la fois" dans un groupe
   de boutons, en cliquant on ajoute .is-active au bon bouton et
   on la retire des autres du même groupe.
   ============================================================ */
function activerSelectionUnique(groupeId) {
  const groupe = document.getElementById(groupeId);
  if (!groupe) return;
  groupe.addEventListener("click", (event) => {
    const bouton = event.target.closest("button[data-value]");
    if (!bouton) return;
    groupe.querySelectorAll("button").forEach((b) => b.classList.remove("is-active"));
    bouton.classList.add("is-active");
  });
}
activerSelectionUnique("typeColisGroup");
activerSelectionUnique("urgenceGroup");

function valeurActive(groupeId) {
  const bouton = document.querySelector(`#${groupeId} button.is-active`);
  return bouton ? bouton.dataset.value : "";
}

/* ============================================================
   CRÉATION RÉELLE D'UNE LIVRAISON DANS SUPABASE
   ------------------------------------------------------------
   Au clic sur "Proposer ce prix", on lit tous les champs du
   formulaire et on les envoie à Supabase avec .insert(). On
   garde l'id retourné dans "livraisonEnCoursId" pour pouvoir
   le réutiliser sur les écrans suivants (paiement, choix du
   livreur...).
   ============================================================ */
let livraisonEnCoursId = null;

async function creerLivraison() {
  const bouton = document.getElementById("btnCalculerTarif");
  const erreurEl = document.getElementById("creationErreur");
  erreurEl.style.display = "none";

  // Un vrai code à 4 chiffres, généré aléatoirement pour CETTE livraison.
  // C'est lui que le destinataire recevra, et que le livreur devra saisir
  // pour clôturer la course.
  const codeOtpGenere = String(Math.floor(1000 + Math.random() * 9000));

  const nouvelleLivraison = {
    statut: "En attente",
    type_colis: valeurActive("typeColisGroup"),
    urgence: valeurActive("urgenceGroup"),
    prix: Number(document.getElementById("prixPropose").value) || 0,
    province_depart: document.getElementById("depProvince").value,
    ville_depart: document.getElementById("depVille").value,
    quartier_depart: document.getElementById("depQuartier").value,
    quartier_arrivee: document.getElementById("arrQuartier").value,
    destinataire_nom: document.getElementById("destinataireNom").value,
    destinataire_telephone: document.getElementById("destinataireTelephone").value,
    expediteur_id: currentUser ? currentUser.id : null,
    code_otp: codeOtpGenere,
  };

  bouton.disabled = true;
  bouton.textContent = "Création en cours…";

  const { data, error } = await supabaseClient
    .from("Livraison")
    .insert(nouvelleLivraison)
    .select()
    .single();

  bouton.disabled = false;
  bouton.textContent = "Proposer ce prix →";

  if (error) {
    erreurEl.textContent = "Erreur : " + error.message;
    erreurEl.style.display = "block";
    console.error(error);
    return;
  }

  // On retient l'id de cette nouvelle ligne pour la suite du parcours
  livraisonEnCoursId = data.id;
  console.log("✅ Livraison créée dans Supabase :", data);

  // On met à jour l'affichage du prix sur les écrans suivants,
  // puis on avance à l'écran "Votre proposition"
  appliquerPrixPropose();
  state.currentPersona = "expediteur";
  state.currentScreen.expediteur = "tarif";
  render();

  // Et on rafraîchit la liste "Courses récentes" pour que la
  // nouvelle livraison apparaisse tout de suite sur l'accueil
  chargerCoursesRecentes();
}

document.getElementById("btnCalculerTarif").addEventListener("click", creerLivraison);

/* ============================================================
   LIVREURS À PROXIMITÉ — vraies données depuis Supabase
   ------------------------------------------------------------
   Un livreur est stocké dans DEUX tables reliées :
     - "utilisateurs"      → nom, téléphone
     - "livreurs_profils"  → véhicule, zone, note (avec le même id)

   On demande à Supabase de nous les donner déjà "jointes" en une
   seule requête grâce à : utilisateurs ( nom, telephone )
   ============================================================ */
const ICONE_VEHICULE = { moto: "🏍️", voiture: "🚗", pied: "🚶" };

async function chargerLivreursProches() {
  const container = document.getElementById("listeLivreurs");

  const { data, error } = await supabaseClient
    .from("livreurs_profils")
    .select("*, utilisateurs ( nom, telephone )")
    .eq("statut_validation", "valide");

  if (error) {
    container.innerHTML = `<p class="hint">Erreur de chargement : ${error.message}</p>`;
    console.error(error);
    return;
  }

  if (!data || data.length === 0) {
    container.innerHTML = `<p class="hint">Aucun livreur disponible pour l'instant.</p>`;
    return;
  }

  container.innerHTML = data
    .map((profil) => {
      const nom = profil.utilisateurs ? profil.utilisateurs.nom : "Livreur";
      const icone = ICONE_VEHICULE[profil.vehicule_type] || "🏍️";
      return `
        <div class="courier-card">
          <div class="courier-card__top">
            <span class="avatar">${icone}</span>
            <div class="courier-card__text">
              <b>${nom}</b><br />
              <small>${profil.quartier || "?"}, ${profil.ville || "?"} · ${profil.plaque || ""}</small>
            </div>
            <span class="mono">★ ${profil.note ?? "-"}</span>
          </div>
          <div class="courier-card__stats">
            <span>Courses <b>${profil.courses_total ?? 0}</b></span>
            <span>Réussite <b>${profil.taux_reussite ?? 0}%</b></span>
          </div>
          <button class="btn-full btn-full--forest btn-full--small" data-goto="expediteur:attente" data-livreur-id="${profil.id}">
            Choisir ce livreur
          </button>
        </div>
      `;
    })
    .join("");
}

chargerLivreursProches();

/* ============================================================
   CHOISIR UN LIVREUR — écrit réellement livreur_id dans Supabase
   ------------------------------------------------------------
   Au clic sur "Choisir ce livreur", on récupère son id (stocké
   dans data-livreur-id par chargerLivreursProches), et on met à
   jour la ligne de livraison créée plus tôt (livraisonEnCoursId)
   pour y inscrire ce livreur.
   ============================================================ */
let livreurChoisiId = null;

document.addEventListener("click", async (event) => {
  const bouton = event.target.closest("[data-livreur-id]");
  if (!bouton) return;

  if (!livraisonEnCoursId) {
    console.error("Aucune livraison en cours — crée d'abord une livraison.");
    return;
  }

  livreurChoisiId = bouton.dataset.livreurId;
  const nomLivreur = bouton.closest(".courier-card").querySelector("b").textContent;
  document.getElementById("livreurChoisiNom").textContent = nomLivreur;

  const { error } = await supabaseClient
    .from("Livraison")
    .update({ livreur_id: livreurChoisiId })
    .eq("id", livraisonEnCoursId);

  if (error) {
    console.error("❌ Erreur en choisissant le livreur :", error.message);
  } else {
    console.log(`✅ Livreur ${nomLivreur} enregistré sur la livraison #${livraisonEnCoursId}`);
  }
});

/* ============================================================
   VÉRIFIER LE STATUT — l'expéditeur consulte la vraie réponse du livreur
   ------------------------------------------------------------
   L'acceptation se fait maintenant pour de vrai, depuis le compte
   du livreur lui-même (voir plus bas). Ici, l'expéditeur relit
   simplement l'état actuel de SA livraison dans Supabase.
   ============================================================ */
document.getElementById("btnVerifierStatut").addEventListener("click", async () => {
  const erreurEl = document.getElementById("attenteErreur");
  const statutTexte = document.getElementById("attenteStatutTexte");
  erreurEl.style.display = "none";

  if (!livraisonEnCoursId) {
    erreurEl.textContent = "Aucune livraison en cours.";
    erreurEl.style.display = "block";
    return;
  }

  const { data, error } = await supabaseClient
    .from("Livraison")
    .select("statut")
    .eq("id", livraisonEnCoursId)
    .single();

  if (error) {
    erreurEl.textContent = "Erreur : " + error.message;
    erreurEl.style.display = "block";
    console.error(error);
    return;
  }

  if (data.statut === "En attente") {
    statutTexte.textContent = "Toujours en attente — le livreur n'a pas encore répondu.";
    return;
  }

  console.log(`✅ Statut actuel : livraison #${livraisonEnCoursId} → ${data.statut}`);
  state.currentPersona = "expediteur";
  state.currentScreen.expediteur = "suivi";
  render();
  chargerCoursesRecentes();
});

/* ============================================================
   FIN DU PARCOURS LIVREUR — navigation, code OTP, clôture réelle
   ============================================================ */

// L'id de la livraison que CE livreur est en train de traiter
// (différent de livraisonEnCoursId, qui sert côté expéditeur).
let livraisonLivreurActive = null;

/* ---- Dashboard : lister les vraies missions proposées à ce livreur ---- */
async function chargerMissionsLivreur() {
  const container = document.getElementById("missionsLivreurListe");
  if (!container || !currentUser) return;

  const { data, error } = await supabaseClient
    .from("Livraison")
    .select("*")
    .eq("livreur_id", currentUser.id)
    .eq("statut", "En attente");

  if (error) {
    container.innerHTML = `<p class="hint">Erreur : ${error.message}</p>`;
    return;
  }

  if (!data || data.length === 0) {
    container.innerHTML = `<p class="hint">Aucune mission en attente pour l'instant.</p>`;
    return;
  }

  container.innerHTML = data
    .map(
      (m) => `
        <button class="list-card" data-mission-id="${m.id}" style="width:100%">
          <span>📦</span>
          <span class="list-card__text">
            <b>${m.quartier_depart || "?"} → ${m.quartier_arrivee || "?"}</b><br />
            <small>${m.type_colis || "Colis"} · ${m.urgence || "Standard"}</small>
          </span>
          <span class="mono">${m.prix ?? 0} F</span>
        </button>
      `
    )
    .join("");
}

// Clic sur une mission de la liste → afficher son détail réel
document.addEventListener("click", async (event) => {
  const carte = event.target.closest("[data-mission-id]");
  if (!carte) return;

  livraisonLivreurActive = carte.dataset.missionId;

  const { data: m, error } = await supabaseClient
    .from("Livraison")
    .select("*")
    .eq("id", livraisonLivreurActive)
    .single();

  if (error) {
    console.error(error);
    return;
  }

  const commission = Math.round((m.prix || 0) * TAUX_COMMISSION);
  const gainNet = (m.prix || 0) - commission;
  const isExpress = m.urgence === "Express";

  document.getElementById("missionGainNet").textContent = formatFCFA(gainNet);
  document.getElementById("missionDetailPrix").textContent =
    `Le client propose ${formatFCFA(m.prix || 0)} · Commission plateforme 30% (${formatFCFA(commission)})`;
  document.getElementById("missionZoneDepart").textContent = `🟡 ${m.quartier_depart || "?"}, ${m.ville_depart || "?"}`;
  document.getElementById("missionZoneArrivee").textContent = `🔵 ${m.quartier_arrivee || "?"}`;
  document.getElementById("missionDetailColis").textContent = `${m.type_colis || "Colis"} · ${m.urgence || "Standard"}`;
  document.getElementById("missionTagExpress").style.display = isExpress ? "inline-block" : "none";
  document.getElementById("missionHintExpress").style.display = isExpress ? "block" : "none";

  state.currentPersona = "livreur";
  state.currentScreen.livreur = "mission";
  render();
});

// "Accepter" → vraie mise à jour de statut pour CETTE mission précise
document.getElementById("btnAccepterMission").addEventListener("click", async () => {
  const erreurEl = document.getElementById("missionErreur");
  erreurEl.style.display = "none";

  const { error } = await supabaseClient
    .from("Livraison")
    .update({ statut: "Acceptée" })
    .eq("id", livraisonLivreurActive);

  if (error) {
    erreurEl.textContent = "Erreur : " + error.message;
    erreurEl.style.display = "block";
    return;
  }

  state.currentPersona = "livreur";
  state.currentScreen.livreur = "navigation";
  render();
});

// "Refuser" → on libère la mission (retour dans le pool des livreurs disponibles)
document.getElementById("btnRefuserMission").addEventListener("click", async () => {
  await supabaseClient
    .from("Livraison")
    .update({ livreur_id: null })
    .eq("id", livraisonLivreurActive);

  livraisonLivreurActive = null;
  state.currentPersona = "livreur";
  state.currentScreen.livreur = "dashboard";
  render();
  chargerMissionsLivreur();
});

// "Colis récupéré, confirmer" → statut réel "Colis récupéré", puis écran OTP
document.getElementById("btnColisRecupere").addEventListener("click", async () => {
  if (livraisonLivreurActive) {
    await supabaseClient
      .from("Livraison")
      .update({ statut: "Colis récupéré" })
      .eq("id", livraisonLivreurActive);
  }
  state.currentPersona = "livreur";
  state.currentScreen.livreur = "otp";
  render();
});

// "Valider le code" → on compare avec le VRAI code stocké dans Supabase
document.getElementById("btnValiderOtp").addEventListener("click", async () => {
  const erreurEl = document.getElementById("otpErreur");
  const codeSaisi = document.getElementById("otpSaisi").value.trim();
  erreurEl.style.display = "none";

  if (!livraisonLivreurActive) {
    erreurEl.textContent = "Aucune mission active.";
    erreurEl.style.display = "block";
    return;
  }

  // On va chercher la livraison telle qu'elle existe VRAIMENT en base
  // (pas ce qu'on a en mémoire dans le navigateur), pour être sûr de
  // comparer au bon code — et récupérer le vrai prix pour le calcul du gain.
  const { data: livraison, error: erreurLecture } = await supabaseClient
    .from("Livraison")
    .select("code_otp, prix")
    .eq("id", livraisonLivreurActive)
    .single();

  if (erreurLecture) {
    erreurEl.textContent = "Erreur : " + erreurLecture.message;
    erreurEl.style.display = "block";
    return;
  }

  if (codeSaisi !== livraison.code_otp) {
    erreurEl.textContent = "Code incorrect — redemandez-le au destinataire.";
    erreurEl.style.display = "block";
    return;
  }

  // Code correct : on clôture la livraison pour de vrai
  const { error: erreurMaj } = await supabaseClient
    .from("Livraison")
    .update({ statut: "Livrée" })
    .eq("id", livraisonLivreurActive);

  if (erreurMaj) {
    erreurEl.textContent = "Erreur : " + erreurMaj.message;
    erreurEl.style.display = "block";
    return;
  }

  // On calcule le gain à partir du VRAI prix enregistré en base
  const prix = livraison.prix || 0;
  const commission = Math.round(prix * TAUX_COMMISSION);
  const gainNet = prix - commission;

  document.getElementById("crediteClient").textContent = formatFCFA(prix);
  document.getElementById("crediteCommission").textContent = `− ${formatFCFA(commission)}`;
  document.getElementById("crediteNet").textContent = formatFCFA(gainNet);

  console.log(`✅ Livraison #${livraisonLivreurActive} clôturée — gain net : ${gainNet} F`);

  // Recalcule courses_total et taux_reussite à partir du vrai historique
  if (currentUser) {
    await recalculerStatsLivreur(currentUser.id);
  }

  livraisonLivreurActive = null;
  state.currentPersona = "livreur";
  state.currentScreen.livreur = "credite";
  render();
  chargerCoursesRecentes();
});

/* ============================================================
   PARCOURS DESTINATAIRE — retrouver sa vraie livraison
   ------------------------------------------------------------
   Le destinataire tape le numéro que l'expéditeur a renseigné à
   la création. On cherche dans Supabase une livraison PAS ENCORE
   livrée avec ce numéro exact dans "destinataire_telephone".
   ============================================================ */
let telephoneDestinataireSaisi = "";
let livraisonDestinataireTrouvee = null;

document.getElementById("btnEnvoyerCodeDestinataire").addEventListener("click", () => {
  const erreurEl = document.getElementById("loginErreur");
  const valeur = document.getElementById("telephoneDestinataire").value.trim();
  erreurEl.style.display = "none";

  if (!valeur) {
    erreurEl.textContent = "Merci de saisir un numéro.";
    erreurEl.style.display = "block";
    return;
  }

  telephoneDestinataireSaisi = valeur;
  document.getElementById("verifyTelAffiche").textContent = valeur;
  state.currentPersona = "destinataire";
  state.currentScreen.destinataire = "verify";
  render();
});

document.getElementById("btnVerifierDestinataire").addEventListener("click", async () => {
  const erreurEl = document.getElementById("verifyErreur");
  erreurEl.style.display = "none";

  // Dans une vraie version, un code SMS serait vérifié ici. Pour l'instant,
  // on considère l'étape franchie et on recherche directement la livraison.
  const { data, error } = await supabaseClient
    .from("Livraison")
    .select("*")
    .eq("destinataire_telephone", telephoneDestinataireSaisi)
    .neq("statut", "Livrée")
    .order("id", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    erreurEl.textContent = "Erreur : " + error.message;
    erreurEl.style.display = "block";
    return;
  }

  if (!data) {
    erreurEl.textContent = "Aucune livraison en attente trouvée pour ce numéro.";
    erreurEl.style.display = "block";
    return;
  }

  livraisonDestinataireTrouvee = data;

  document.getElementById("notifDetail").textContent =
    `${data.type_colis || "Colis"} · ${data.quartier_depart || "?"} → ${data.quartier_arrivee || "?"}`;
  document.getElementById("destinataireCodeAffiche").textContent =
    (data.code_otp || "----").split("").join(" ");

  // Si un livreur a déjà été choisi, on va chercher son nom pour l'afficher
  const infoLivreurEl = document.getElementById("suiviLivreurInfo");
  if (data.livreur_id) {
    const { data: livreur } = await supabaseClient
      .from("utilisateurs")
      .select("nom")
      .eq("id", data.livreur_id)
      .maybeSingle();
    infoLivreurEl.innerHTML = `<b>${livreur ? livreur.nom : "Livreur"}</b><br /><small>Statut : ${data.statut}</small>`;
  } else {
    infoLivreurEl.innerHTML = `<b>En attente d'un livreur</b><br /><small>Statut : ${data.statut}</small>`;
  }

  state.currentPersona = "destinataire";
  state.currentScreen.destinataire = "notif";
  render();
});

/* ============================================================
   AUTHENTIFICATION RÉELLE — Supabase Auth
   ------------------------------------------------------------
   Supabase Auth fonctionne avec un email + mot de passe. Comme
   nos utilisateurs s'identifient par téléphone, on transforme
   discrètement leur numéro en une fausse adresse du type
   "0741234567@allforsocial.app" — ils ne la voient jamais,
   c'est juste un identifiant technique en coulisses.

   currentUser contient : { id, nom, telephone, role } une fois
   connecté. Tant qu'il vaut null, personne n'est identifié.
   ============================================================ */
let currentUser = null;
let modeInscription = false;

function telephoneVersEmail(tel) {
  return tel.replace(/\s+/g, "") + "@allforsocial.app";
}

// --- Sélection du rôle à l'inscription (3 boutons, un seul actif) ---
const boutonsRoleAuth = [
  ...document.querySelectorAll("#authRoleGroup button"),
  document.getElementById("authRoleDestinataire"),
];
boutonsRoleAuth.forEach((bouton) => {
  bouton.addEventListener("click", () => {
    boutonsRoleAuth.forEach((b) => b.classList.remove("is-active"));
    bouton.classList.add("is-active");
    // Le profil véhicule/zone ne s'affiche que si "Livreur" est choisi
    document.getElementById("blocProfilLivreur").style.display =
      bouton.dataset.value === "livreur" ? "block" : "none";
  });
});
function roleChoisiAuth() {
  const actif = boutonsRoleAuth.find((b) => b.classList.contains("is-active"));
  return actif ? actif.dataset.value : "expediteur";
}

// --- Sélection du véhicule (masque la plaque si "à pied") ---
const boutonsVehiculeAuth = [...document.querySelectorAll("#authVehiculeGroup button")];
boutonsVehiculeAuth.forEach((bouton) => {
  bouton.addEventListener("click", () => {
    boutonsVehiculeAuth.forEach((b) => b.classList.remove("is-active"));
    bouton.classList.add("is-active");
    document.getElementById("blocPlaqueLivreur").style.display =
      bouton.dataset.value === "pied" ? "none" : "block";
  });
});
function vehiculeChoisiAuth() {
  const actif = boutonsVehiculeAuth.find((b) => b.classList.contains("is-active"));
  return actif ? actif.dataset.value : "moto";
}

// --- Basculer entre "Se connecter" et "Créer un compte" via les onglets ---
function definirModeAuth(inscription) {
  modeInscription = inscription;

  document.getElementById("ongletConnexion").classList.toggle("is-active", !inscription);
  document.getElementById("ongletInscription").classList.toggle("is-active", inscription);

  document.getElementById("blocNomInscription").style.display = inscription ? "block" : "none";
  document.getElementById("blocRoleInscription").style.display = inscription ? "block" : "none";
  // Le bloc véhicule/plaque/zone ne doit apparaître qu'en inscription,
  // ET seulement si le rôle "Livreur" est sélectionné — jamais en connexion.
  document.getElementById("blocProfilLivreur").style.display = "none";

  document.getElementById("authInstruction").textContent = inscription
    ? "Renseigne tes informations pour créer ton compte — un compte correspond à un seul rôle."
    : "Entre ton numéro de téléphone et ton mot de passe pour accéder à ton compte.";

  document.getElementById("authHintTelephone").textContent = inscription
    ? "Ce sera ton identifiant pour te reconnecter la prochaine fois."
    : "Le numéro utilisé lors de ton inscription.";

  document.getElementById("btnAuthSubmit").textContent = inscription ? "Créer mon compte" : "Se connecter";

  document.getElementById("landingFooterTexte").textContent = inscription
    ? "Déjà un compte ? Clique sur \"Se connecter\" ci-dessus."
    : "Pas encore de compte ? Clique sur \"Créer un compte\" ci-dessus.";

  document.getElementById("authErreur").style.display = "none";

  // On remet toujours le choix de rôle par défaut sur "Expéditeur" —
  // sinon le dernier choix (ex: "Livreur") reste affiché la fois suivante.
  boutonsRoleAuth.forEach((b) => b.classList.remove("is-active"));
  document.querySelector('#authRoleGroup button[data-value="expediteur"]').classList.add("is-active");
}

document.getElementById("ongletConnexion").addEventListener("click", () => definirModeAuth(false));
document.getElementById("ongletInscription").addEventListener("click", () => definirModeAuth(true));

// --- Entrer dans l'application une fois connecté ---
function entrerDansApp() {
  document.getElementById("authOverlay").style.display = "none";
  document.getElementById("appShell").style.display = "grid";

  document.getElementById("compteConnecteInfo").textContent = `${currentUser.nom} (${currentUser.role})`;

  // On ne montre que le rôle réel de la personne connectée — un vrai
  // compte n'a pas de raison de pouvoir switcher vers un autre rôle.
  document.querySelectorAll(".role-btn").forEach((bouton) => {
    bouton.style.display = bouton.dataset.persona === currentUser.role ? "block" : "none";
  });

  state.currentPersona = currentUser.role;
  render();
  chargerCoursesRecentes();
  chargerLivreursProches();

  if (currentUser.role === "livreur") {
    document.getElementById("livreurNomAffiche").textContent = currentUser.nom;
    chargerMissionsLivreur();
    afficherStatsLivreurDashboard();
  }

  if (currentUser.role === "admin") {
    chargerLivreursEnAttente();
  }
}

// --- Inscription ---
async function inscrire() {
  const erreurEl = document.getElementById("authErreur");
  const nom = document.getElementById("authNom").value.trim();
  const telephone = document.getElementById("authTelephone").value.trim();
  const motDePasse = document.getElementById("authMotDePasse").value;
  const role = roleChoisiAuth();

  if (!nom || !telephone || motDePasse.length < 6) {
    erreurEl.textContent = "Remplis tous les champs (mot de passe : 6 caractères minimum).";
    erreurEl.style.display = "block";
    return;
  }

  const { data, error } = await supabaseClient.auth.signUp({
    email: telephoneVersEmail(telephone),
    password: motDePasse,
  });

  if (error) {
    erreurEl.textContent = "Erreur : " + error.message;
    erreurEl.style.display = "block";
    return;
  }

  // On crée le profil correspondant, avec LE MÊME id que le compte Auth
  const { error: erreurProfil } = await supabaseClient.from("utilisateurs").insert({
    id: data.user.id,
    nom,
    telephone,
    role,
  });

  if (erreurProfil) {
    erreurEl.textContent = "Compte créé, mais erreur de profil : " + erreurProfil.message;
    erreurEl.style.display = "block";
    return;
  }

  // Si c'est un livreur, on crée aussi sa fiche livreurs_profils avec ses
  // vraies infos (véhicule, plaque, zone), en attente de validation admin
  if (role === "livreur") {
    const vehiculeType = vehiculeChoisiAuth();
    const { error: erreurProfilLivreur } = await supabaseClient.from("livreurs_profils").insert({
      id: data.user.id,
      vehicule_type: vehiculeType,
      plaque: vehiculeType === "pied" ? null : document.getElementById("authPlaque").value.trim(),
      province: document.getElementById("authProvinceLivreur").value,
      ville: document.getElementById("authVilleLivreur").value.trim(),
      quartier: document.getElementById("authQuartierLivreur").value.trim(),
      statut_validation: "en_attente",
    });

    if (erreurProfilLivreur) {
      erreurEl.textContent = "Compte créé, mais erreur sur le profil livreur : " + erreurProfilLivreur.message;
      erreurEl.style.display = "block";
      console.error(erreurProfilLivreur);
      return;
    }
  }

  currentUser = { id: data.user.id, nom, telephone, role };
  entrerDansApp();
}

// --- Connexion ---
async function connecter() {
  const erreurEl = document.getElementById("authErreur");
  const telephone = document.getElementById("authTelephone").value.trim();
  const motDePasse = document.getElementById("authMotDePasse").value;

  const { data, error } = await supabaseClient.auth.signInWithPassword({
    email: telephoneVersEmail(telephone),
    password: motDePasse,
  });

  if (error) {
    erreurEl.textContent = "Numéro ou mot de passe incorrect.";
    erreurEl.style.display = "block";
    return;
  }

  const { data: profil, error: erreurProfil } = await supabaseClient
    .from("utilisateurs")
    .select("*")
    .eq("id", data.user.id)
    .single();

  if (erreurProfil) {
    erreurEl.textContent = "Connecté, mais profil introuvable : " + erreurProfil.message;
    erreurEl.style.display = "block";
    return;
  }

  currentUser = profil;
  entrerDansApp();
}

document.getElementById("btnAuthSubmit").addEventListener("click", () => {
  document.getElementById("authErreur").style.display = "none";
  if (modeInscription) inscrire();
  else connecter();
});

// --- Déconnexion ---
document.getElementById("btnDeconnexion").addEventListener("click", async () => {
  await supabaseClient.auth.signOut();
  currentUser = null;
  document.getElementById("appShell").style.display = "none";
  document.getElementById("authOverlay").style.display = "flex";

  // On remet le formulaire à zéro, en mode "Connexion" par défaut —
  // sinon il garde l'état "Inscription" de la dernière fois.
  definirModeAuth(false);
  document.getElementById("authNom").value = "";
  document.getElementById("authTelephone").value = "";
  document.getElementById("authMotDePasse").value = "";
});

// --- Rester connecté si une session existe déjà (rechargement de page) ---
(async function verifierSessionExistante() {
  const { data } = await supabaseClient.auth.getSession();
  if (!data.session) return;

  const { data: profil } = await supabaseClient
    .from("utilisateurs")
    .select("*")
    .eq("id", data.session.user.id)
    .single();

  if (profil) {
    currentUser = profil;
    entrerDansApp();
  }
})();

/* ============================================================
   ADMIN — validation des comptes livreurs
   ------------------------------------------------------------
   Liste tous les profils livreurs avec statut_validation =
   "en_attente", avec leurs infos (véhicule, plaque, zone) et
   leur nom/téléphone (table utilisateurs). Un admin peut alors
   les faire passer à "valide" ou "refuse".
   ============================================================ */
async function chargerLivreursEnAttente() {
  const container = document.getElementById("listeLivreursEnAttente");
  if (!container) return;

  const { data, error } = await supabaseClient
    .from("livreurs_profils")
    .select("*, utilisateurs ( nom, telephone )")
    .eq("statut_validation", "en_attente");

  if (error) {
    container.innerHTML = `<p class="hint">Erreur : ${error.message}</p>`;
    console.error(error);
    return;
  }

  if (!data || data.length === 0) {
    container.innerHTML = `<p class="hint">Aucun livreur en attente de validation.</p>`;
    return;
  }

  container.innerHTML = data
    .map((profil) => {
      const nom = profil.utilisateurs ? profil.utilisateurs.nom : "—";
      const tel = profil.utilisateurs ? profil.utilisateurs.telephone : "—";
      const icone = ICONE_VEHICULE[profil.vehicule_type] || "🏍️";
      return `
        <div class="courier-card" style="margin-bottom:12px">
          <div class="courier-card__top">
            <span class="avatar">${icone}</span>
            <div class="courier-card__text">
              <b>${nom}</b><br />
              <small>${tel} · ${profil.vehicule_type || "?"}${profil.plaque ? " · " + profil.plaque : ""}</small>
            </div>
          </div>
          <div class="courier-card__stats">
            <span>Zone <b>${profil.quartier || "?"}, ${profil.ville || "?"}</b></span>
            <span>Province <b>${profil.province || "?"}</b></span>
          </div>
          <div class="two-col" style="margin-top:10px">
            <button class="option-btn" data-refuser-livreur="${profil.id}">Refuser</button>
            <button class="option-btn option-btn--forest" data-valider-livreur="${profil.id}">Valider</button>
          </div>
        </div>
      `;
    })
    .join("");
}

document.addEventListener("click", async (event) => {
  const btnValider = event.target.closest("[data-valider-livreur]");
  const btnRefuser = event.target.closest("[data-refuser-livreur]");
  if (!btnValider && !btnRefuser) return;

  const id = (btnValider || btnRefuser).dataset.validerLivreur || (btnValider || btnRefuser).dataset.refuserLivreur;
  const nouveauStatut = btnValider ? "valide" : "refuse";

  const { error } = await supabaseClient
    .from("livreurs_profils")
    .update({ statut_validation: nouveauStatut })
    .eq("id", id);

  if (error) {
    console.error("Erreur de validation :", error.message);
    return;
  }

  console.log(`✅ Livreur ${id} → ${nouveauStatut}`);
  chargerLivreursEnAttente();
});

/* ============================================================
   CALCUL AUTOMATIQUE — note (avis) et taux de réussite (courses)
   ------------------------------------------------------------
   Deux mécanismes bien séparés :
     1. La NOTE vient des avis laissés par les destinataires
        (table "avis"). On recalcule la moyenne à chaque nouvel avis.
     2. Le TAUX DE RÉUSSITE et le nombre de courses sont calculés
        directement à partir de l'historique réel des livraisons
        (table "Livraison"), jamais saisis à la main.
   ============================================================ */

// --- Sélection des étoiles (1 à 5) ---
let noteSelectionnee = 0;
const etoilesSpans = document.querySelectorAll("#etoilesGroup span");
etoilesSpans.forEach((span) => {
  span.addEventListener("click", () => {
    noteSelectionnee = Number(span.dataset.note);
    etoilesSpans.forEach((s) => {
      s.classList.toggle("is-selected", Number(s.dataset.note) <= noteSelectionnee);
    });
  });
});

// --- Recalcule la note moyenne d'un livreur à partir de TOUS ses avis ---
async function recalculerNoteLivreur(livreurId) {
  // On ne calcule plus la moyenne nous-mêmes ici : le destinataire n'a
  // pas le droit de modifier le profil d'un livreur (RLS). On appelle
  // à la place une fonction Supabase qui a le droit de le faire pour nous,
  // de façon sécurisée et limitée à ce seul calcul.
  const { error } = await supabaseClient.rpc("recalculer_note_livreur", {
    p_livreur_id: livreurId,
  });

  if (error) {
    console.error("Erreur recalcul note :", error.message);
  }
}

// --- "Envoyer la note" : vraie insertion dans la table avis ---
document.getElementById("btnEnvoyerNote").addEventListener("click", async () => {
  const erreurEl = document.getElementById("notationErreur");
  erreurEl.style.display = "none";

  if (!livraisonDestinataireTrouvee) {
    erreurEl.textContent = "Aucune livraison trouvée à noter.";
    erreurEl.style.display = "block";
    return;
  }
  if (noteSelectionnee === 0) {
    erreurEl.textContent = "Sélectionne une note avant d'envoyer.";
    erreurEl.style.display = "block";
    return;
  }

  const { error } = await supabaseClient.from("avis").insert({
    livraison_id: livraisonDestinataireTrouvee.id,
    livreur_id: livraisonDestinataireTrouvee.livreur_id,
    note: noteSelectionnee,
    commentaire: document.getElementById("commentaireAvis").value.trim() || null,
  });

  if (error) {
    erreurEl.textContent = "Erreur : " + error.message;
    erreurEl.style.display = "block";
    console.error(error);
    return;
  }

  // On recalcule tout de suite la moyenne du livreur avec ce nouvel avis inclus
  if (livraisonDestinataireTrouvee.livreur_id) {
    await recalculerNoteLivreur(livraisonDestinataireTrouvee.livreur_id);
  }

  console.log("✅ Avis enregistré, note du livreur recalculée.");
  noteSelectionnee = 0;
  etoilesSpans.forEach((s) => s.classList.remove("is-selected"));
  document.getElementById("commentaireAvis").value = "";

  state.currentPersona = "destinataire";
  state.currentScreen.destinataire = "login";
  render();
});

// --- Recalcule courses_total et taux_reussite d'un livreur,
//     à partir de son VRAI historique de livraisons ---
async function recalculerStatsLivreur(livreurId) {
  const { data: toutesSesCourses, error } = await supabaseClient
    .from("Livraison")
    .select("statut")
    .eq("livreur_id", livreurId);

  if (error || !toutesSesCourses) return;

  const totalAssignees = toutesSesCourses.length;
  const totalLivrees = toutesSesCourses.filter((c) => c.statut === "Livrée").length;
  const tauxReussite = totalAssignees > 0 ? Math.round((totalLivrees / totalAssignees) * 100) : 0;

  await supabaseClient
    .from("livreurs_profils")
    .update({ courses_total: totalLivrees, taux_reussite: tauxReussite })
    .eq("id", livreurId);

  // Si c'est le livreur actuellement connecté, on met à jour son tableau de bord
  if (currentUser && currentUser.id === livreurId) {
    afficherStatsLivreurDashboard();
  }
}

// --- Affiche les vraies stats du livreur connecté sur son dashboard ---
async function afficherStatsLivreurDashboard() {
  if (!currentUser) return;
  const { data: profil, error } = await supabaseClient
    .from("livreurs_profils")
    .select("note, taux_reussite, courses_total")
    .eq("id", currentUser.id)
    .single();

  if (error || !profil) return;

  document.getElementById("statNote").textContent = profil.note ?? "-";
  document.getElementById("statReussite").textContent = (profil.taux_reussite ?? 0) + "%";
  document.getElementById("statCourses").textContent = profil.courses_total ?? 0;
}

/* ============================================================
   PAIEMENT RÉEL — appel de l'Edge Function qui parle à pawaPay
   ------------------------------------------------------------
   Le site n'appelle JAMAIS pawaPay directement (la clé secrète
   n'existe que côté serveur). Il appelle notre Edge Function
   "payer-livraison", qui elle-même appelle pawaPay et nous
   renvoie le résultat.
   ============================================================ */
document.getElementById("btnPayerFinal").addEventListener("click", async () => {
  const bouton = document.getElementById("btnPayerFinal");
  const erreurEl = document.getElementById("paiementErreur");
  const statutEl = document.getElementById("paiementStatut");
  erreurEl.style.display = "none";
  statutEl.style.display = "none";

  if (!livraisonEnCoursId) {
    erreurEl.textContent = "Aucune livraison en cours.";
    erreurEl.style.display = "block";
    return;
  }

  const telephone = document.getElementById("telephonePaiement").value.trim();
  const provider = document.querySelector(".method-btn.is-active").dataset.provider;
  const montant = document.getElementById("prixPropose")
    ? Number(document.getElementById("prixPropose").value) || 0
    : 0;

  bouton.disabled = true;
  bouton.textContent = "Paiement en cours…";

  const { data, error } = await supabaseClient.functions.invoke("payer-livraison", {
    body: { livraisonId: livraisonEnCoursId, montant, telephone, provider },
  });

  bouton.disabled = false;
  bouton.textContent = `Payer ${formatFCFA(montant)} →`;

  if (error) {
    let detail = error.message;
    // Le SDK Supabase garde parfois la vraie réponse de la fonction
    // dans error.context — on essaie de l'afficher si elle existe.
    try {
      if (error.context && typeof error.context.json === "function") {
        const corps = await error.context.json();
        detail += " — détail : " + JSON.stringify(corps);
      }
    } catch (_) {}
    erreurEl.textContent = "Erreur de connexion au paiement : " + detail;
    erreurEl.style.display = "block";
    console.error(error);
    return;
  }

const statutPawapay = data?.pawapay?.data?.status || data?.pawapay?.status;
  console.log("Réponse pawaPay (statut final) :", data);

  // Maintenant que la fonction attend et revérifie, on ne considère
  // le paiement réussi QUE s'il est vraiment "COMPLETED" — un vrai
  // résultat final, plus une simple prise en compte de la demande.
  if (statutPawapay === "COMPLETED") {
    statutEl.textContent = "✅ Paiement confirmé par Airtel Money.";
    statutEl.style.display = "block";

    await supabaseClient
      .from("Livraison")
      .update({ statut: "En attente" }) // le paiement est fait, en attente d'un livreur
      .eq("id", livraisonEnCoursId);

    setTimeout(() => {
      state.currentPersona = "expediteur";
      state.currentScreen.expediteur = "livreurs";
      render();
    }, 1200);
  } else if (statutPawapay === "SUBMITTED" || statutPawapay === "ACCEPTED") {
    erreurEl.textContent = "Le paiement est encore en cours de traitement chez Airtel — réessaie dans quelques secondes.";
    erreurEl.style.display = "block";
  } else {
    erreurEl.textContent = "Paiement refusé (" + (statutPawapay || "inconnu") + ") : " + JSON.stringify(data?.pawapay);
    erreurEl.style.display = "block";
  }
});