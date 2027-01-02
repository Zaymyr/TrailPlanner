# Décisions

> **Règle : toute décision structurante prise dans une conversation Claude doit être ajoutée ici.**

Journal en ajout seul, la plus récente en haut. Format : `## AAAA-MM-JJ — Titre`, puis Contexte / Décision / Conséquence (2 à 4 lignes chacun). Les décisions d'architecture détaillées (ADR) vont dans [docs/08-decisions/](../08-decisions/README.md).

## 2027-01-02 — Chaque vidéo des réseaux a sa miniature, « collage et dossard »

**Contexte.** La grille du profil affichait la première image de chaque vidéo : titres coupés, aucune unité.

**Décision.** Choix de Faustin entre trois styles : Faustin ou un objet découpé, fond de couleur, titre géant, question sur un dossard. La miniature ne donne jamais la réponse.

**Conséquence.** Le site envoie la miniature avec la vidéo sur Instagram, et l'essaie sur Facebook après la mise en ligne. Détail : [instagram-publishing.md](../05-integrations/instagram-publishing.md#cover-image-2027-01-02).

## 2027-01-02 — Instagram et Facebook se publient depuis le site, sans Windsor

**Contexte.** L'essai de Windsor se termine le 3 janvier. Le site publiait déjà sur Instagram, mais seulement les vidéos de courses.

**Décision.** Demande de Faustin : passer par le flux Meta du site. Il publie maintenant n'importe quel MP4 sur Instagram et sur la page Facebook, avec l'étiquette « contenu IA ».

**Conséquence.** Un seul jeton, `IG_SYSTEM_USER_TOKEN`, avec les droits de la page en plus. `FB_PAGE_ID` devient obligatoire pour Facebook. Les publications automatiques restent coupées. Détail : [instagram-publishing.md](../05-integrations/instagram-publishing.md#any-video-on-instagram-and-facebook-2027-01-02).

## 2026-12-31 — « À emporter » : montrer le début de la répartition, vendre la suite

**Contexte.** 20 coureurs ont un plan pour une course à venir, 2 seulement y ont mis des produits. Sans plan payant, « Répartir » ne montrait que l'offre.

**Décision.** Choix de Faustin : dès qu'un coureur a des favoris, l'onglet Ma nutrition affiche gratuitement le total par produit pour la prochaine course de sa saison. « Voir la répartition » ouvre le plan avec le départ et le premier ravito déjà remplis, dans les cartes existantes ; la suite et la liste à cocher sont payantes. Sans favori, le bloc demande d'abord d'en choisir.

**Conséquence.** L'aperçu gratuit de l'appli s'étend au premier ravito, sauf si la course n'en a qu'un. Rien n'est enregistré avant le déblocage, et une répartition faite par le coureur n'est jamais recalculée. Détail : [mobile-app.md](../01-architecture/mobile-app.md#à-emporter-2026-12-31).

## 2026-12-31 — Un sitemap par type de page, sans pagination ni formats terminés

**Contexte.** Google lit peu de pages : 111 fiches course et 1 page événement entre le 2 et le 31 décembre, pour 2 086 URL au sitemap. Un seul fichier ne disait pas quel type de page est indexé.

**Décision.** Accord de Faustin : `/sitemap.xml` devient un index de quatre fichiers (pages, sélections, événements, formats). Les pages 2 et suivantes des sélections et les formats terminés dont l'événement a une page permanente en sortent.

**Conséquence.** Les pages retirées restent en ligne et indexables. Le levier principal reste les liens depuis les sites des organisateurs. Remplace, pour les sélections, la règle « chaque page » du 2026-11-22. Détail : [public-race-discovery.md](../03-business-rules/public-race-discovery.md).

## 2026-12-31 — « Ma nutrition » devient un onglet de l'appli

**Contexte.** Les produits favoris étaient rangés dans Profil > Infos perso. 159 coureurs sur 1 450 en ont choisi au moins un.

**Décision.** Demande de Faustin : un quatrième onglet, après Ma saison, avec deux vues, « Mes produits » et « Catalogue ». La carte « Ma nutrition » de Profil est retirée pour ne garder qu'une entrée ; le raccourci « Nutrition » d'un plan reste.

**Conséquence.** Remplace la décision du 2026-12-08 sur l'accès par Profil. Changement d'interface seulement, livrable par OTA. Détail : [mobile-app.md](../01-architecture/mobile-app.md#ma-nutrition-tab-2026-12-31).

## 2026-12-29 — « Ma saison » : planifier, pas enregistrer

**Contexte.** « Mes courses » listait des favoris et des plans, sans ordre ni prochaine étape. Un favori porte sur un événement, qui a presque toujours plusieurs distances.

**Décision.** L'onglet devient une chronologie de dossards. Le cœur reste sur l'événement ; le statut (favori, à inscrire, inscrit) et l'objectif portent sur une distance, dans `user_season_races`. Une course hors catalogue est un dossard normal et envoie une demande à l'admin, qui le relie en un geste à la course une fois ajoutée. Un dossard montre un seul temps : le résultat, sinon le plan, sinon une estimation tirée d'une seule réponse du coureur.

**Conséquence.** Pas d'import d'activités ni de fourchette de temps. Une course supprimée du catalogue reste dans la saison. Les données d'un coureur ne sont jamais montrées aux organisateurs. Détail : [runner-season.md](../03-business-rules/runner-season.md).

## 2026-12-29 — La carte et la recherche par ville arrivent dans l'appli, sans position du téléphone

**Contexte.** Le site cherche déjà autour d'une ville et montre une carte. L'appli ne filtrait que par nom, distance et date.

**Décision.** Choix de Faustin : « Ville et carte », livré en mise à jour à distance. La carte est dessinée avec Leaflet dans une WebView, comme celle du Livret. La position du téléphone est écartée, car elle demande une nouvelle version dans les stores.

**Conséquence.** Le site et l'appli partagent les rayons et le regroupement des points (`packages/shared`). L'appli garde l'ordre des dates, le site montre les plus proches d'abord. La ville choisie reste sur le téléphone et n'est jamais envoyée aux statistiques. Détail : [mobile-app.md](../01-architecture/mobile-app.md#courses-around-a-town-and-on-a-map-2026-12-29).

## 2026-12-29 — Les comptes invités vides sont supprimés après 6 mois

**Contexte.** L'appli ouvre un compte invité à chaque visiteur : 840 comptes sur 1 450 environ. Beaucoup ne contiennent rien et ne servent plus.

**Décision.** Accord de Faustin : une tâche quotidienne supprime les comptes invités sans aucun contenu et inutilisés depuis 6 mois. Un invité qui a, ou a eu, un plan n'est jamais supprimé automatiquement.

**Conséquence.** Rien ne part avant le 26 février 2027, car le plus ancien compte invité date du 26 août 2026. Toute nouvelle table liée au coureur par une clé étrangère protège son compte sans autre changement. Détail : [user-profiles.md](../02-database/tables/user-profiles.md#inactive-empty-guests-are-deleted-2026-12-29).

## 2026-12-29 — Une seule source pour le GPX et le lieu d'une course

**Contexte.** `races` gardait deux colonnes pour le GPX et deux pour le lieu. Le code écrivait les deux, les lectures choisissaient l'une ou l'autre, et 24 lignes se contredisaient.

**Décision.** `gpx_storage_path` et `location_text` font foi. Le code n'écrit plus les anciennes colonnes : la base les recopie elle-même. Un import qui ne remplit que `location` remplit aussi `location_text` s'il est vide.

**Conséquence.** Aucune colonne n'est supprimée et aucune course ne change de visibilité. `is_published` reste, car les règles d'accès des courses personnelles s'en servent, mais ne doit pas être lu ailleurs. Détail : [races.md](../02-database/tables/races.md#one-source-for-the-gpx-and-the-place-2026-12-29).

## 2026-12-29 — Retirer d'abord le code, supprimer les tables plus tard

**Contexte.** `plan_aid_stations` était écrite à chaque plan et jamais relue. `nutrition_plans` est vide. `affiliate_offers` n'a qu'une ligne, et ses trois adresses n'étaient appelées ni par le site ni par l'appli.

**Décision.** Le code qui s'en sert disparaît maintenant : l'écriture des ravitos en double, les trois adresses d'affiliation, un composant et un module jamais affichés. Les tables, elles, restent. Leur suppression fera l'objet d'une autre PR, au plus tôt deux semaines après la mise en production.

**Conséquence.** Les ravitos d'un plan ne vivent que dans `race_plans.planner_values`. Revenir en arrière reste possible tant que les tables existent. Détail : [plan-aid-stations.md](../02-database/tables/plan-aid-stations.md).

## 2026-12-29 — Le GPX d'un plan supprimé est effacé, avec un délai de 7 jours

**Contexte.** Supprimer un plan ne supprimait jamais sa copie privée du GPX : 84 fichiers sur 100 ne servaient plus à aucun plan.

**Décision.** Une tâche quotidienne compare le stockage aux plans et efface les copies orphelines de plus de 7 jours, 50 au plus par passage. Pas de déclencheur sur la suppression d'un plan ni de table d'attente.

**Conséquence.** Un plan se supprime toujours aussi vite, même si le stockage est en panne, et un raté se rattrape le lendemain. Toute nouvelle colonne qui garde un chemin `plan-gpx` doit être ajoutée à `list_orphan_plan_gpx`. Détail : [gpx-import.md](../03-business-rules/gpx-import.md#gpx-of-deleted-plans-2026-12-29).

## 2026-12-29 — Un temps de course survit à la course

**Contexte.** `race_results` s'effaçait en cascade avec le format. Un organisateur qui supprimait un format ou une édition effaçait donc les temps saisis par les coureurs. La table était encore vide.

**Décision.** Un résultat n'est effacé que par le coureur ou avec son compte. Quand la course disparaît du catalogue, le résultat reste avec son nom, sa date, sa distance et son D+.

**Conséquence.** L'appli installée continue d'envoyer ses résultats sans changement. Un résultat sans course du catalogue ne peut pas encore être saisi : ce choix appartient à « Ma saison ». Détail : [race-results.md](../02-database/tables/race-results.md).

## 2026-12-28 — Après la course : le temps réel fait revenir le coureur

**Contexte.** Au 28 décembre, 13 coureurs sur 530 ont un plan sur un deuxième événement, et aucun résultat n'était enregistré. Les rappels envoyés par le serveur échouaient chaque jour depuis fin septembre.

**Décision.** Le lendemain de la course, l'appli demande « Tu as mis combien ? », propose une allure corrigée et montre trois courses proches avec un temps estimé. Le résultat n'est lisible que par le coureur, et son allure ne change que s'il accepte. Quatre notifications au plus entourent une course : ravitos vides 3 semaines avant, matériel à cocher 3 jours avant, « Tu as mis combien ? » le lendemain, « Trouve ta prochaine course ! » un mois après, avec une course proche de l'événement préparé (plan, matériel coché ou favori). « Ton prochain plan t'attend » disparaît. Un coureur ne reçoit jamais deux rappels en deux jours, ni deux fois le même, et sur un seul téléphone (demande de Faustin). L'avis sur l'appli est demandé après un résultat.

**Conséquence.** Les temps estimés sont des fourchettes de ±10 %. Les courses proches partent du lieu de l'événement, jamais de la position du téléphone. La fonction `push-reminders` doit être déployée à la main après la migration. Détail : [race-results.md](../03-business-rules/race-results.md), [supabase-edge-functions.md](../05-integrations/supabase-edge-functions.md).

## 2026-12-28 — Performance : purge ciblée, démarrage expliqué à l'écran, lectures admin partagées

**Contexte.** L'audit du 23 décembre montre trois attentes : 58 % des visites de fiches course attendaient un recalcul, l'appli attendait la mise à jour au démarrage sans limite, et la console admin approchait le délai SQL de 8 s.

**Décision.** Un enregistrement d'organisateur ne vide le cache de tout le catalogue que si les listes publiques ont changé. L'appli cherche une mise à jour pendant 2,5 s au plus. Si elle en trouve une, elle le dit, montre l'avancement puis annonce l'installation (choix de Faustin : le coureur ne doit jamais croire que l'appli a planté). Après 5 s de téléchargement, il peut ouvrir l'appli sans attendre. La console admin partage ses lectures lourdes (1 minute pour la santé, 5 minutes pour la croissance).

**Conséquence.** Sur un réseau lent, ou s'il n'attend pas, un coureur peut garder l'ancienne version de l'appli une session de plus. Les chiffres de croissance de l'admin peuvent dater de 5 minutes. La durée de cache publique reste à 15 minutes, car elle seule fait apparaître les courses écrites en SQL. Détail : [public-race-discovery.md](../03-business-rules/public-race-discovery.md#targeted-cache-purge-2026-12-28), [mobile-app.md](../01-architecture/mobile-app.md#startup-update-screen-2026-12-28), [web-app.md](../01-architecture/web-app.md).

## 2026-12-28 — Catalogue : une seule page type, pour que le visiteur garde ses repères

**Contexte.** Les pages région, distance et mois n'avaient ni recherche ni carte, et gardaient des rangées de bulles. Faustin veut que le visiteur prenne des habitudes et ne soit jamais perdu d'une page à l'autre.

**Décision.** `/courses` et toutes les pages région, distance et mois utilisent le même composant : même recherche déjà réglée sur le choix, même bascule « Liste / Carte », mêmes cartes d'événement. Les bulles deviennent trois listes repliées, aussi sur l'accueil et le blog. Les pages événement et course finissent toutes par « Autres courses » : région, mois et alentours sur la carte.

**Conséquence.** Une évolution du catalogue s'applique partout d'un coup, et aucune page du catalogue ne doit avoir son propre gabarit. Les adresses, les pages indexées et les liens lus par Google ne changent pas. Détail : [public-race-discovery.md](../03-business-rules/public-race-discovery.md#one-template-for-the-whole-catalogue-2026-12-28).

## 2026-12-27 — Calendrier : régions et dates dans les filtres, un week-end va du vendredi au dimanche

**Contexte.** Faustin trouve « Explorer le calendrier » difficile sur mobile : des dizaines de bulles, placées après la carte. Il veut une liste à choix multiple et la recherche d'un week-end précis.

**Décision.** Le formulaire de `/courses` a un champ « Région » (plusieurs choix) et un champ « Dates » (un week-end, plusieurs mois ou une période). Un week-end garde les formats du vendredi au dimanche. Les bulles deviennent deux listes repliées.

**Conséquence.** Les filtres marchent aussi sur la carte et ne sont pas indexés : les pages région et mois restent les seules visées par Google, et leurs liens restent dans le HTML. Un événement français sans code région n'apparaît dans aucune région. Détail : [public-race-discovery.md](../03-business-rules/public-race-discovery.md#region-and-date-choices-2026-12-27).

## 2026-12-27 — Carte des courses : Leaflet et OpenStreetMap, la liste reste la vue par défaut

**Contexte.** Faustin veut voir les courses sur une carte. Le site affiche déjà les tracés GPX avec Leaflet et OpenStreetMap. Mapbox est facturé au chargement.

**Décision.** `/courses` a deux vues, « Liste » et « Carte » (`vue=carte`), avec les mêmes filtres. La carte réutilise Leaflet et OpenStreetMap. Elle montre un point par commune, avec la liste de ses événements.

**Conséquence.** La liste reste la vue par défaut et la seule indexée, et la carte n'est téléchargée que si on l'ouvre. Les fonds de carte viennent des serveurs publics d'OpenStreetMap, sans garantie : prévoir un fournisseur si l'usage grandit. Les crédits OpenStreetMap et GeoNames doivent rester visibles. Détail : [public-race-discovery.md](../03-business-rules/public-race-discovery.md#map-view-2026-12-27).

## 2026-12-27 — Fiche course : une information, un seul endroit

**Contexte.** Sur téléphone, Faustin trouve qu'on ne sait pas où regarder. La fiche mesurait environ 6 000 px et répétait l'heure de départ six fois, avec des blocs vides (tracé absent, météo trop tôt).

**Décision.** Les horaires et barrières se lisent dans la liste des ravitos. La FAQ et les temps par indice UTMB sont repliés, les blocs vides disparaissent, le résumé en phrases passe dans « À propos ». Une barrière après minuit affiche son jour.

**Conséquence.** Le texte des réponses reste dans la page envoyée aux moteurs de recherche et aux IA, avec les mêmes données structurées. Tout nouveau bloc doit apporter une information absente du reste de la fiche. Détail : [public-race-discovery.md](../03-business-rules/public-race-discovery.md#shorter-course-page-2026-12-27).

## 2026-12-27 — Appli : la langue est demandée en tout premier, une seule fois

**Contexte.** À la première ouverture, l'appli suivait la langue du téléphone sans rien demander. Le choix n'existait que dans le profil.

**Décision.** Le choix de la langue est le premier écran d'une nouvelle installation, avant l'accueil et avant toute création de session. La langue du téléphone est proposée en premier.

**Conséquence.** Les personnes qui utilisent déjà l'appli ne voient pas cette question et gardent leur langue. Le consentement aux e-mails ne change pas : case à l'inscription par e-mail, fenêtre après Google ou Apple, rien pour un invité. Détail : [mobile-app.md](../01-architecture/mobile-app.md#language-registry-2026-12-04).

## 2026-12-27 — Départ et barrières affichés sans Livret quand la course n'a pas d'organisateur

**Contexte.** La fiche publique ne montrait l'heure de départ et les barrières qu'avec un Livret publié. Cette règle protège le brouillon d'un organisateur, mais elle masquait aussi les données du catalogue de courses que personne ne gère dans Pace Yourself.

**Décision.** Sans Livret publié, la fiche affiche le départ, la limite d'arrivée, la note de barrière et les barrières des ravitos si l'événement n'a jamais eu d'organisateur (actif ou retiré). Une donnée provisoire, d'une autre édition ou ambiguë reste masquée. Le reste (accès, dossards, matériel, assistance) attend toujours le Livret.

**Conséquence.** Ces données alimentent aussi la FAQ, les données structurées et le calculateur de barrières. Dès qu'un organisateur est rattaché, elles disparaissent jusqu'à la publication de son Livret. Aucune migration. Détail : [public-race-discovery.md](../03-business-rules/public-race-discovery.md#catalogue-schedule-without-a-livret-2026-12-27).

## 2026-12-27 — Courses près de moi : distance à vol d'oiseau, position arrondie avant l'URL

**Contexte.** Faustin veut que le calendrier `/courses` montre les courses près de chez soi. Les événements ont une position au centre de leur commune, et les adresses de page arrivent dans les journaux et les statistiques.

**Décision.** Recherche autour d'une ville ou de la position du visiteur, rayon de 25 à 200 km (100 par défaut), du plus proche au plus loin. La position n'est demandée qu'au clic, elle est arrondie à environ 10 km dans le navigateur et n'est jamais enregistrée en base. La distance est à vol d'oiseau et annoncée comme telle.

**Conséquence.** Un événement sans position n'apparaît pas dans cette recherche, la page dit combien. Ces pages ne sont pas indexées. La politique de confidentialité mentionne la position approximative. Détail : [public-race-discovery.md](../03-business-rules/public-race-discovery.md#near-me-search-2026-12-27).

## 2026-12-27 — Position des événements : remplie chaque jour, jamais devinée

**Contexte.** Faustin veut trouver les courses près de chez soi et les voir sur une carte. Seuls 122 des 315 événements à venir avaient une position : elle n'était écrite que par des migrations, jamais à la création d'un événement.

**Décision.** Une tâche quotidienne complète les événements français depuis le registre officiel des communes (geo.api.gouv.fr). Elle n'écrit que si le nom correspond exactement à une seule commune du département. Les cas particuliers et les villes étrangères sont relus à la main et passent par une migration.

**Conséquence.** La position est celle du centre de la commune, pas de la ligne de départ : toute distance affichée est à vol d'oiseau et approximative. Les départs sur plusieurs communes, les îles et les parcs restent sans position. Détail : [geocoding.md](../05-integrations/geocoding.md#daily-job-missing-coordinates-2026-12-27).

## 2026-12-27 — Plan de course sans GPX : distance, D+ et ravitos, sans profil inventé

**Contexte.** Les GPX sont difficiles à récupérer : 1 138 des 1 213 courses à venir avec une distance et un D+ n'en ont pas. Le site refusait de créer leur plan alors qu'il estimait déjà leur temps. L'appli créait le plan, mais avec une montée régulière inventée et sans compter la descente.

**Décision.** Un plan part du GPX s'il existe, sinon de la distance, du D+ et des ravitos publiés. La montée et la descente sont réparties sur toute la distance avec une seule règle partagée (`unknown-profile.ts`), la même que l'estimation publique. Le profil inconnu est annoncé, jamais dessiné. Sans distance ou sans D+, le plan reste refusé avec un message clair.

**Conséquence.** Les plans de l'appli sans profil s'allongent d'environ 10 %, car la descente compte. Un GPX ajouté plus tard à la course ne met pas à jour un plan existant du site : le coureur peut l'importer dans son plan. Remplace la règle « bouton vers le planificateur seulement avec un GPX » de l'entrée suivante. Détail : [pacing-algorithm.md](../03-business-rules/pacing-algorithm.md#plans-of-races-without-a-gpx-2026-12-27).

## 2026-12-27 — Outils publics : peu d'outils, reliés au catalogue, sur un seul moteur de temps

**Contexte.** Le site n'apparaît pas sur « calculateur trail », alors que le calcul de temps existe déjà dans le planificateur et sur les fiches course. Faustin a validé un plan en cinq livraisons : temps trail, km-effort et page `/outils`, glucides, fiches course, barrières horaires.

**Décision.** Quatre outils publics au plus, tutoiement partout, aucun résultat avant le clic. Chaque outil utilise le moteur du planificateur et peut partir d'une course du catalogue, même sans GPX. Le moteur est corrigé avant d'être mis en avant : une descente inconnue (0 en base) vaut la montée, sauf montée sèche à partir de 120 m de D+ par km, et la fatigue est calculée par étapes de 5 km au plus.

**Conséquence.** Les temps affichés sur la plupart des fiches course, dans les carrousels et le reel du lundi augmentent d'environ 10 %. Le bouton vers le planificateur n'apparaît que pour les courses avec un GPX enregistré (75 sur 1 213 au 27/12). « Outils » devient une entrée du menu, après « Planificateur » ; un nouvel outil s'ajoute dans `lib/public-tools.ts`. Détail : [pacing-algorithm.md](../03-business-rules/pacing-algorithm.md) et [web-app.md](../01-architecture/web-app.md).

## 2026-12-21 — Téléchargement du GPX autorisé par l'organisateur, interdit par défaut

**Contexte.** Faustin veut que l'organisateur choisisse si le fichier GPX d'un format peut être téléchargé depuis la fiche course. Le tracé et le profil restent affichés : seul le téléchargement est contrôlé.

**Décision.** Nouveau réglage `races.organizer_details.gpxDisplay.allowDownload` (défaut `false`, sans migration), interrupteur dans l'espace organisateur à côté de « Afficher le parcours / le profil ». Autorisé : une icône de téléchargement apparaît sur `/courses/[slug]` (et l'onglet Parcours du Livret web), servie par `GET /api/race-catalog/[id]/gpx/download`. Interdit : pas d'icône, la route répond 404. Pas de réglage côté `/admin`.

**Conséquence.** Le réglage est lu en direct, sans republier le Livret. Le GPX brut n'est plus servi publiquement quand le téléchargement est interdit : `GET /api/race-catalog/[id]/gpx` répond 404, et le planificateur visiteur lit `GET /api/race-catalog/[id]/course` (distance, D+, profile et ravitos des waypoints calculés côté serveur, sans coordonnées). Les comptes passaient déjà par `POST /api/plans/from-catalog`, côté serveur. Reste exposé : les points échantillonnés de la carte publique, inhérents à l'affichage du tracé.

## 2026-12-21 — D+ / D- GPX calculé avec une hystérésis de 2 m

**Contexte.** Sur le Tiken Trail, le 56 km affichait 814 m de D+ alors que le profil du tracé en annonce près de 1 200. Le calcul ignorait tout écart de 1 m entre deux points ; or les GPX Openrunner donnent des altitudes entières, donc chaque montée faite de marches de 1 m disparaissait.

**Décision.** Quand un GPX existe, son D+ / D- prime sur la saisie (déjà le cas à l'import). Le calcul passe à une hystérésis de 2 m depuis la dernière altitude retenue, identique sur le web (`parseGpx`, totaux cumulés du profil) et le mobile.

**Conséquence.** Les valeurs stockées ne changent qu'au prochain import du GPX : il faut recharger le GPX des formats concernés (ou lancer un recalcul en lot). Le 56 km Tiken passe de 814 à 1 210 m.

## 2026-12-18 — Fiche détail (bottom sheet) à la place des dépliables dans les Livrets

**Contexte.** Les textes libres saisis par l'organisateur (description d'une animation, d'un service, consignes d'un ravito, parking et navettes) étaient coupés à deux lignes ou cachés dans des dépliables. La description d'un élément du programme n'était même pas publiée.

**Décision.** Sur mobile, toucher un élément de liste ouvre une fiche détail commune (`DetailSheet`) : l'info principale reste visible dans la liste, l'info secondaire et le texte libre vont dans la fiche. Elle remplace les dépliables des Ravitos et de l'Accès, et s'ajoute au Programme et aux Services, dans le Livret coureur comme dans le Livret supporter. Le web affiche la description entière sous l'animation, sans fiche. Le champ `description` du programme est optionnel dans le payload (version de schéma inchangée), sans migration ni changement des éditeurs organisateur.

**Conséquence.** Un élément sans info supplémentaire n'est pas cliquable (pas de fiche vide). Une fiche ne s'ouvre jamais depuis un écran lui-même en modal (iOS n'empile pas deux modals). Les événements analytics existants sont conservés et partent à chaque ouverture de fiche. Détail : [components.md](../07-design-system/components.md).

## 2026-12-17 — Popup unique de consentement e-mail (promos et bons plans)

**Contexte.** Peu d'utilisateurs iront chercher l'interrupteur dans les réglages : Faustin veut demander le consentement une fois, à la prochaine ouverture, avec un message engageant.

**Décision.** Une popup (dialogue web, feuille mobile) s'ouvre une seule fois, 4 s après le chargement, pour les comptes identifiés à qui la question n'a jamais été posée (`marketing_email_prompted_at` vide : comptes Google / Apple, comptes créés avant le consentement). Message : promos de nos marques partenaires, nouvelles courses, nouveautés. « Oui » et « Non merci » sont enregistrés, « Plus tard » la repousse à la prochaine session. Les inscrits par e-mail ont déjà vu la case et ne la voient pas.

**Conséquence.** Le texte de la popup a sa propre version dans le journal de preuve (`2026-12-17-prompt`). Changer ce texte impose de changer cette version.

## 2026-12-17 — Consentement opt-in pour les e-mails de nouveautés et partenariats

**Contexte.** Faustin veut pouvoir écrire aux utilisateurs (mises à jour, nouveaux partenariats). Aucun consentement n'était recueilli, et la synchronisation de session envoyait chaque compte identifié à Resend en « abonné » (`unsubscribed: false`), ce qui n'est pas conforme au RGPD.

**Décision.** Case à cocher facultative, décochée par défaut, à l'inscription e-mail (web et mobile) et interrupteur dans le profil (web `/profile`, mobile Profil > Réglages) pour donner ou retirer le consentement. Il est stocké sur `user_profiles` avec des dates posées par la base et un journal de preuve (`user_marketing_email_consent_events`). Resend suit ce consentement : sans consentement, contact désabonné ; seul un consentement explicite réabonne un contact.

**Conséquence.** Après la mise en production, lancer une fois la synchronisation Resend de `/admin/system/maintenance` pour désabonner les contacts envoyés sans consentement. Les inscrits Google / Apple partent sans consentement et peuvent l'activer dans leur profil. Un désabonnement fait depuis un lien Resend n'est pas encore reporté dans la base. Détail : [resend.md](../05-integrations/resend.md).

## 2026-12-17 — Replay des sessions mobile PostHog, sans changer de runtime

**Contexte.** PostHog n'enregistrait aucune session de l'app mobile : le replay était activé côté projet, mais le client Expo ne l'activait pas et le module natif de replay n'était pas installé.

**Décision.** Ajout de `posthog-react-native-session-replay` 1.6.0 (compatible avec `posthog-react-native` 4.45, sans montée de SDK) et activation du replay seulement si le module natif est présent dans le binaire. Saisies, images et cartes WebView masquées, date de naissance du profil masquée, logs console Android non capturés. Pas de montée de `runtimeVersion` : l'OTA continue d'atteindre les binaires 1.1.2 existants, où le replay reste éteint.

**Conséquence.** Les enregistrements commencent avec le prochain binaire EAS (iOS et Android). Toute donnée personnelle affichée en texte simple doit passer dans `PostHogMaskView`. Détail : [analytics.md](../05-integrations/analytics.md).

## 2026-12-17 — Espace organisateur : recherche « Aller à un paramètre » plutôt qu'un filtre

**Contexte.** Un paramètre organisateur se trouve à trois niveaux (onglet événement ou format, module, champ) : chercher la barrière horaire d'un format oblige à deviner deux niveaux, et les organisateurs se perdent.

**Décision.** Une recherche (bouton en haut de la navigation, Ctrl+K) liste les paramètres par nom et synonymes, format par format, et ouvre directement le bon onglet et le bon module avant de mettre le champ en évidence. Pas de filtre qui masque le reste de la page : il aurait fallu toucher tous les éditeurs, avec un risque sur l'autosave, et un champ isolé de son contexte (heure sans jour, ravito sans km) pousse à l'erreur.

**Conséquence.** Tout nouveau champ étiqueté devient trouvable s'il passe par les composants partagés (ancre `data-organizer-field`) et s'il est ajouté à `field-search-index.ts`. Les recherches sans résultat sont mesurées pour compléter les synonymes. Détail : [organizer-race-management.md](../03-business-rules/organizer-race-management.md).

## 2026-12-15 — Fiches courses citables par les IA et /llms.txt

**Contexte.** ChatGPT envoie déjà du trafic (utm_source=chatgpt.com dans PostHog). Sur une fiche course, les chiffres (barrière, temps, ravitos) n'étaient que des tuiles, des onglets et des accordéons : rien qu'une IA puisse citer comme une phrase de réponse.

**Décision.** Chaque fiche rend côté serveur un résumé chiffré sous le hero et un bloc « Questions fréquentes » (distance et D+, barrière horaire, temps pour finir, ravitos, date et départ), repris en JSON-LD `FAQPage`. Une question sans donnée n'est pas posée. `/llms.txt` décrit le site et ses pages clés.

**Conséquence.** Suivre dans PostHog les visites `utm_source` chatgpt.com / perplexity.ai et les impressions « barrière horaire » dans Search Console. Détail : [public-race-discovery.md](../03-business-rules/public-race-discovery.md).

## 2026-12-15 — Calculateur de glucides : calcul sur clic, et produits de marque dans le widget

**Contexte.** La première refonte affichait le résultat en direct avec une frise heure par heure. Faustin veut garder l'outil volontairement simple : rien tant qu'on n'a pas cliqué sur « Calculer », puis le résultat et la blague. Il veut aussi que les marques de nutrition aient une raison d'intégrer le widget.

**Décision.** Retour au calcul explicite, sans frise horaire. Le widget accepte une marque du catalogue (`data-marque`, produits au choix via `data-produits`) et traduit alors le résultat en gels, boisson et barres de cette marque, avec un lien d'achat par produit.

**Complément (même jour).** La comparaison avec les élites n'est plus affichée : seule la petite phrase drôle reste, et uniquement sur la page du site : le widget intégré n'en affiche aucune, pour rester sobre chez l'intégrateur. Les deux panneaux gardent la même hauteur.

**Conséquence.** Toute marque ayant des produits officiels au catalogue peut afficher ses produits ; les autres passent par le support. Les codes promo partenaires ne sont pas affichés dans le widget. Détail : [nutrition-algorithm.md](../03-business-rules/nutrition-algorithm.md).

## 2026-12-15 — Calculateur de glucides intégrable, avec lien obligatoire vers le site

**Contexte.** Google ignore 838 fiches faute d'autorité : il faut des liens entrants. Le calculateur de glucides est l'outil le plus facile à partager et à reprendre par des clubs, organisateurs et blogs.

**Décision.** Le calculateur affiche son résultat en direct (préréglages, frise horaire, équivalents) et le partage montre le résultat dans l'aperçu social. Il devient intégrable : le code à coller est un lien suivi vers `/calculateur-glucides-trail` plus un script qui monte l'iframe au-dessus de ce lien ; sans le lien, rien ne s'affiche. Seules les routes `/embed/*` peuvent être affichées dans un autre site.

**Conséquence.** Chaque site qui intègre le widget pointe vers pace-yourself.com depuis sa propre page. Le suivi des intégrations (paramètre `ref` de l'iframe) reste à exploiter. Détail : [web-app.md](../01-architecture/web-app.md).

## 2026-12-15 — Slugs lisibles pour les formats créés par l'import organisateur

**Contexte.** L'import assisté créait les formats avec un slug technique `organizer-import-<uuid>` : 23 fiches publiques avaient une URL illisible, sans nom de course ni année, alors que ces mots comptent pour Google.

**Décision.** Un trigger BEFORE INSERT sur `races` remplace ce slug par `evenement-format-annee` (suffixe `-2`, `-3` si déjà pris). Les fiches existantes sont renommées par migration ; l'ancien slug part dans `race_slug_redirects` et redirige en 308.

**Conséquence.** Plus aucune URL publique en `organizer-import-`. Les anciennes URL déjà vues par Google redirigent. Détail : [race-slug-redirects.md](../02-database/tables/race-slug-redirects.md).

## 2026-12-15 — Métadonnées des fiches courses calées sur les recherches réelles

**Contexte.** Search Console (28 jours au 15/12) : 156 clics pour 7 593 impressions, position moyenne 8,8. Les requêtes qui amènent des impressions sont « <course> parcours », « <course> 2026 » et « barrière horaire » ; le titre annonçait « temps & ravitos » même sans ravitos sur la page.

**Décision.** Le titre d'une fiche se termine par les seules sections affichées, « parcours » en tête (« · parcours, temps & ravitos », raccourci par la fin). La description cite « barrières horaires » quand la page montre une barrière, et ne promet plus de parcours ni de ravitos absents.

**Conséquence.** Effet à mesurer dans Search Console 4 à 6 semaines après déploiement (taux de clic sur les fiches /courses/). Détail : [public-race-discovery.md](../03-business-rules/public-race-discovery.md).

## 2026-12-13 — Polices de marque hébergées dans le dépôt, plus chargées depuis Google Fonts

**Contexte.** Le build web téléchargeait Bricolage Grotesque et JetBrains Mono depuis Google Fonts (`next/font/google`). Google renvoie parfois des URL de police sans extension, ce qui fait planter le chargeur de Next 14 : le build de `main` (8 décembre) et la preview de la PR #977 ont échoué ainsi.

**Décision.** Les deux familles sont dans `apps/web/fonts/` (woff2 variables, sous-ensemble latin, licences OFL) et chargées par `next/font/local` depuis `brand-fonts.ts`, qui déclare toutes les instances (plan, console admin, rendus).

**Conséquence.** Le build ne dépend plus du réseau pour les polices ; mêmes variables CSS, aucun changement visuel attendu. Une nouvelle police s'ajoute dans `brand-fonts.ts`, jamais par `next/font/google`. Détail : [web-app.md](../01-architecture/web-app.md).

## 2026-12-13 — Images produits : jamais de case vide, images hébergées dans notre bucket

**Contexte.** Sur `/settings` (« Liste nutrition »), 75 des 226 produits live n'ont pas d'image et 97 affichent une image chargée directement depuis le site de la marque (1defy.fr, baouw, Shopify, Meltonic, STAT) ; une image qui ne charge plus laissait une case vide, faute de repli.

**Décision.** Toute image produit du site passe par le composant `ProductImage` : l'image sur fond neutre, ou à défaut l'icône du type de produit sur sa teinte avec l'initiale de la marque. Les images externes des produits live sont rapatriées en WebP dans le bucket `product-images` par la route admin `POST /api/admin/products/import-images` (à blanc par défaut, par lots, URL d'origine remplacée seulement après un envoi réussi).

**Conséquence.** Plus de case vide, même sans image. Après chaque import de catalogue qui pointe vers un site de marque, relancer la route jusqu'à `remaining: 0`. Les produits sans image gardent le visuel de repli. Détail : [products.md](../02-database/tables/products.md), [components.md](../07-design-system/components.md).

## 2026-12-08 — Appli : la nutrition accessible sans plan, 3 courses récentes

**Contexte.** Dans l'appli, « Mes produits » n'était atteignable que par Profil > Mon plan (carte « Pour mon plan », pliée pour les invités) ou depuis un plan : un coureur sans plan ne trouvait pas sa nutrition. La liste « Consultées récemment » de Mes courses affichait 5 courses.

**Décision.** Une carte « Ma nutrition » sur le premier onglet de Profil (Infos perso), pour tous, ouvre l'écran Nutrition ; elle remplace l'entrée « Mes produits » de « Pour mon plan », qui garde l'entraînement libre. « Consultées récemment » affiche les 3 dernières courses (l'appareil en garde toujours 10).

**Conséquence.** Changement d'interface seulement, livrable par OTA. Détail : [mobile-app.md](../01-architecture/mobile-app.md).

## 2026-12-08 — Le site est construit par GitHub CI, plus par Vercel

**Contexte.** Le compte Vercel (Pro) a consommé environ 50 h de « build CPU minutes » sur le cycle de novembre. Un build web dure environ 3 min sur une machine Standard à 4 cœurs, et environ 2 déploiements sur 3 sont des previews (un build à chaque push de branche). La vérification des types de `next build` en prenait environ 110 s, alors que GitHub CI la fait déjà.

**Décision.** Vercel ne construit plus rien : `git.deploymentEnabled: false` pour toutes les branches. La preview de chaque PR est construite par le job `preview` de `web-ci.yml` (`vercel build`, puis `vercel deploy --prebuilt`), et la prod par le job `web` de `release.yml`, de la même façon. En plus, `next.config.mjs` saute la vérification des types quand `VERCEL=1`, la CI la faisant déjà.

**Conséquence.** Presque plus de minutes de build Vercel. La CI GitHub ne construit pas plus qu'avant, car le job de preview remplace son étape de build. Il faut le secret `VERCEL_TOKEN` dans l'environnement GitHub `Preview` ; sans lui, une PR n'a pas de preview et sa CI échoue. Les PR Dependabot et celles des forks n'ont pas de preview. Détail : [release-flow.md](../06-workflows/release-flow.md), [infrastructure.md](../01-architecture/infrastructure.md).

## 2026-12-08 — Estimation web : un parcours guidé en 4 étapes, une action par écran

**Contexte.** Sur `/race-planner`, le visiteur ne voyait pas clairement les étapes pour obtenir son estimation : page d'accueil chargée, formulaire et résultat sur le même écran, plan ouvert sans repère.

**Décision.** Un fil conducteur commun « Étape N sur 4 » (Ta course → Ton allure → Ton temps → Ton plan) sur chaque écran du visiteur, avec une seule action principale par écran et des animations sobres (entrée d'étape, calcul, temps qui défile, ravitos posés sur la trace), coupées si l'utilisateur réduit les animations. Les comptes connectés gardent leur parcours (course → plan directement).

**Conséquence.** Aucun changement de données, d'API ni d'événement analytics. Non faits : fil pour le parcours connecté (profil coureur) et pour l'import GPX. Détail : [web-app.md](../01-architecture/web-app.md) (« Guided estimate journey »).

## 2026-12-08 — Codes promo des marques partenaires dans le catalogue produits

**Contexte.** Des marques partenaires (1DEFY d'abord) donnent un code promo : le coureur a une réduction et Pace Yourself touche une part des achats faits avec le code. Le fondateur veut gérer ces codes depuis l'admin et les montrer dans l'appli et sur le web.

**Décision.** Une table `brand_promo_codes`, un code par marque (même orthographe que `products.brand`), lue seulement par le serveur ; l'admin les gère dans « Liens partenaires ». Un code actif et non expiré ajoute un petit « % » sur la photo des produits de la marque, rend le nom de la marque cliquable vers son site, et le code est proposé quand on sélectionne un produit (favori) ou ouvre sa fiche. Pas de comptage des clics : la marque attribue les ventes par le code.

**Conséquence.** Aucun module natif ajouté (pas de presse-papiers sur mobile : code sélectionnable), donc livrable par OTA. Pas encore dans les sélecteurs de produits du planificateur. Voir [brand_promo_codes](../02-database/tables/brand-promo-codes.md).

## 2026-12-08 — Poudres dosées au poids : une dose en grammes par produit et par plan

**Contexte.** Mise en œuvre de la décision « Poudres de nutrition calculées au poids » (plus bas, sans date). La base ne stockait que des valeurs par portion, sans le poids de cette portion.

**Décision.** Nouvelle colonne `products.serving_size_g` (poids de poudre d'une portion étiquette, facultative). Une boisson d'effort ou un électrolyte dont ce poids est connu peut être dosé au poids : le plan garde une dose en grammes par produit (`planner_values.powderDoses`), et chaque flasque compte les nutriments de l'étiquette multipliés par dose ÷ portion. Une flasque reste une unité entière (règle du report inchangée) et occupe toujours 500 ml. Dose bornée entre 0,25× et 3× la portion (garde-fou contre les fautes de frappe, à confirmer).

**Conséquence.** Une règle unique dans `packages/shared/src/plan-timeline/powder-dosing.ts`, appliquée à la liste de produits avant tout calcul (web : planificateur ; mobile : éditeur, récap, partage, mode course, état « prêt »). Réglage dans les cibles nutritionnelles, web et mobile. Les poudres du catalogue n'ont pas encore de `serving_size_g` : la fonction reste invisible tant qu'il n'est pas renseigné. Non faits : saisie du poids de portion dans les formulaires produit, dose affichée à côté de chaque ravito. Voir [nutrition-algorithm.md](../03-business-rules/nutrition-algorithm.md) § « Powder dosing by weight ».

## 2026-12-06 — « La course du lundi » planifiée chaque lundi, brouillon à relire par défaut

**Contexte.** La première version du reel se lançait à la main. Le fondateur veut la série « dans le planning avec les autres » : une course chaque lundi.

**Décision.** Un créneau par lundi (`lundi_reel_items`), calculé et exécuté comme les carrousels (cron horaire, texte puis voix et rendu, brouillon automatique). La course est celle de la semaine qui commence (France d'abord, événement au plus grand nombre de formats, format le plus long), à défaut une des cinq semaines suivantes ; jamais deux fois la même édition. Le catalogue n'a pas de signal fiable de notoriété : le choix automatique est donc une approximation, et l'admin peut changer la course d'un lundi (« Changer de course »). La série a son propre interrupteur de publication, éteint par défaut : même quand la publication automatique générale est allumée, le reel du lundi reste un brouillon, parce que ses mots sur le terrain viennent d'une recherche web. Le lundi est réservé à la série : les reels 3D l'évitent.

**Conséquence.** Une table et deux colonnes de réglages ; aucune colonne sur `video_render_jobs` ni `social_posts` : le texte stocké du reel porte `series: "lundi"`, que le planificateur des reels 3D lit pour ne plus compter ce reel comme celui de la course. Un texte qui garde un problème après sa révision (chiffre absent des données) fait échouer le créneau plutôt que de produire un brouillon douteux. Non fait : liste de courses « connues », publication Facebook. Détail : `docs/05-integrations/lundi-reel.md` (« Planning »).

## 2026-12-06 — Reel « La course du lundi » : en chapitres, sans GPX, lancé à la main

**Contexte.** Le fondateur veut une série de reels courts qui présente une course par semaine (où et quand, météo, dénivelé, terrain, temps), dans la DA des carrousels, avec animation et voix. Les reels de survol exigent un GPX, que très peu de courses à venir ont.

**Décision.** Un seul format, sans GPX, pour toute course datée avec une distance : accroche « dossard de la semaine » dont le nom défile, puis des chapitres très courts, un chiffre ou un mot en grand et une ligne d'appui au plus, le reste à la voix. Le bas de l'écran est une piste dont les poteaux de ravito sont les chapitres et le drapeau la fin ; ce n'est pas un profil. Les chiffres viennent du catalogue et du moteur d'estimation, jamais du web : la recherche web par l'API Claude ne fournit que des mots sur le terrain, relus par l'admin avec leurs sources. Un chapitre sans donnée est omis (pas de météo au-delà de 9 jours, ni dénivelé ni temps sans D+). Version 1 manuelle, depuis `/admin/content/course-du-lundi`, qui crée un brouillon Instagram.

**Conséquence.** Aucune migration ni changement du worker : le rendu passe par la file des reels 3D, la page de rendu choisit selon le type de la composition. Le rendu porte l'identifiant de la course : le reel de survol automatique de la même course est donc sauté pendant 180 jours, à séparer plus tard par une colonne dédiée. Non faits : publication Facebook, planification hebdomadaire, liste de courses « connues », tirage réel. Voir [« La course du lundi » Reel](../05-integrations/lundi-reel.md).

## 2026-12-04 — Langues : un registre unique, le français comme référence, l'admin reste en français

**Contexte.** Le fondateur veut proposer le produit à des organisateurs étrangers : choisir la langue, donc tout traduire, en anglais d'abord, et pouvoir ajouter d'autres langues simplement. Audit du 2026-12-04 : le parcours coureur est bilingue pour l'essentiel, le parcours organisateur est en français en dur (environ 1 250 textes), et le système était construit pour deux langues exactement (bascule FR/EN, liste `"fr" | "en"` recopiée, types de dictionnaire écrits à la main, aucune langue partielle possible).

**Décision.** Quatre arbitrages du fondateur : l'admin et les outils internes restent en français ; les pages publiques à référencer auront des URL anglaises sous `/en/...` (les espaces connectés gardent le choix de langue côté navigateur) ; les miles seront un réglage du compte, indépendant de la langue ; la langue de la facture est remise à plus tard. Côté technique, on garde les dictionnaires maison : la liste des langues vit dans `@trailplanner/shared` (`locales.ts`), `fr.ts` est la référence dont les types sont déduits, et une langue incomplète retombe sur l'anglais puis le français.

**Conséquence.** Le sélecteur web est une liste, plus une bascule ; aucun changement visible pour le français et l'anglais, aucune migration. L'objectif « ajouter une langue = une ligne dans le registre et un fichier de dictionnaire par application » n'est pas encore atteint : essai du 2026-12-04 avec une troisième langue dans le registre, le compilateur signale 27 endroits côté web (13 fichiers) et 94 côté mobile (17 fichiers) encore écrits pour deux langues, sans compter les choix `locale === "fr" ? … : …` qu'il ne voit pas, les deux contraintes en base (`push_devices.locale`, `plan_share_links.locale`) et la copie des textes push dans la fonction Supabase. Reste à faire, dans l'ordre recommandé : traduire le parcours organisateur, puis le reste côté coureur, les pages publiques en `/en/...`, la langue et l'unité sur le profil (e-mails, push, miles). Suivi chiffré : `node scripts/i18n-hardcoded-report.mjs`. Voir `docs/01-architecture/web-app.md` § Language foundation.

## 2026-12-04 — Catalogue : publier dès « nom + date + format », fiches minces en noindex

**Contexte.** Objectif du fondateur : afficher beaucoup de courses sur le web. 473 formats à venir restaient en brouillon caché (créés par la tâche « Catalogue courses » ou à la main) alors que 712 courses déjà visibles n'avaient pas de GPX. Les pages sans D+ promettaient pourtant « Parcours, ravitos et temps estimé » dans leur meta description.

**Décision.** Règle de publication : un format est publié sur le web dès qu'il a un nom, une date et une distance (la base exige aussi lieu et URL source). D+, GPX, ravitos et infos pratiques enrichissent la fiche mais ne bloquent plus la publication. Une fiche « mince » (ni D+, ni GPX, ni ravito) reste listée mais sa page course est `noindex,follow` et sort du sitemap ; la meta description ne promet que ce que la page affiche. Le 2026-12-04, 451 formats (121 événements) ont été publiés en base, hors fiches marquées « ne pas publier », annulées ou en doublon.

**Conséquence.** Aucune migration. Pour publier : rendre l'édition visible dans une requête séparée **avant** les formats, sinon le trigger `enforce_race_event_edition_visibility` les remasque. Sans D+, pas d'estimation de temps : la page l'annonce. La tâche « Catalogue courses Pace Yourself » publie désormais selon cette règle (voir `OPS.md`). Détail : [Public Race Discovery](../03-business-rules/public-race-discovery.md#catalogue-publication-minimum-and-thin-races-2026-12-04).

## 2026-12-02 — Web : le Livret coureur et le Livret supporter reprennent la structure de l'app

**Contexte.** Le fondateur constate que, sur le web, les deux livrets ne montrent pas les mêmes informations au même endroit que dans l'app (audit sur Trail TST) : la page course rangeait le matériel au fond d'un accordéon, résumait parkings et navettes à un compteur et ignorait SAS, podiums, produits des ravitos et services structurés ; le livret supporter web gardait un onglet « Séjour » vide et mêlait toutes les courses.

**Décision.** Quand un Livret coureur est publié, la page `/courses/[slug]` lit la même publication que l'app et l'affiche dans les cinq onglets de l'app, dans le même ordre et avec les mêmes libellés (Matériel, Dossard, Course, Accès, Services ; sous-onglets Tracé, SAS, Ravitos, Relais, Podiums). Le détail des parkings et navettes y est donc listé : cela remplace, pour un Livret publié, la règle du 2026-11-15 « résumés seulement sur les pages publiques ». Le numéro d'urgence et le message de dernière minute restent hors de la page indexable : ils sont lus après chargement depuis `/api/racebook-data`. Le livret supporter web reprend l'en-tête, les onglets et « une course à la fois » de l'app.

**Conséquence.** La page s'ouvre sur l'onglet Course (l'app s'ouvre sur Matériel) pour garder le tracé en premier pour un visiteur venu d'un moteur de recherche ; tout le contenu des onglets reste dans le HTML. Une course sans Livret publié garde l'ancienne mise en page. Non repris sur le web : coches du matériel, plan personnel, rappels, hors-ligne, et les emplacements sponsors / partenaires / couleurs de l'organisateur (à décider). Aucune donnée, API ni migration. Voir `docs/03-business-rules/public-race-discovery.md` § Web Livret coureur and Livret supporter aligned on the app.

## 2026-12-02 — Import assisté ouvert à tous les organisateurs, trois analyses par jour, tout sur Claude Opus 5.5

**Contexte.** L'import assisté (site web + PDF/images → formats et valeurs proposés) était réservé aux admins : extraction par expressions régulières, réconciliation par OpenAI gpt-4.1-mini, aucune lecture des scans. Le mainteneur a décidé le 2026-12-02 de l'ouvrir à tous les organisateurs de l'événement.

**Décision.** Tout organisateur de l'événement (les admins passent aussi) peut lancer l'import, dans la limite de 3 analyses par compte sur 24 h glissantes ; une analyse compte dès que ses sources ont été envoyées au modèle (y compris si rien d'exploitable n'en sort ou si l'organisateur annule pendant la lecture), pas quand la lecture elle-même échoue ; les admins sont exemptés. Tous les appels IA passent par Claude Opus 5.5 (`ANTHROPIC_API_KEY`) : une lecture par analyse sur toutes les sources, scans et images compris ; OpenAI n'est plus utilisé par l'application web.

**Conséquence.** `capability.assisted_import` ne conditionne plus rien (à retirer des arguments de vente Signature). Coût mesuré d'environ 0,10 à 0,25 € par analyse (12 à 52 s) sur des sites réels. Chaque valeur est ancrée par une citation textuelle, vérifiée dans la source ; les valeurs lues sur un scan sont signalées « à vérifier » et jamais présélectionnées. Un brouillon complété par l'import reste non publié. La page publique `/organisateurs` liste encore l'import sous Signature : à corriger séparément. Voir `docs/05-integrations/organizer-assisted-import.md` et `docs/02-database/tables/organizer-import-usage.md`.

## 2026-11-30 — Plan de course : heures de passage et météo dans Ravitos et Récap, terrain dans Allures

**Contexte.** Après le Livret coureur, le fondateur demande la même chose dans le plan : voir le type de terrain dans l'onglet Allures, et les temps de passage avec la météo dans l'onglet Ravitos comme dans le Récap.

**Décision.** Chaque carte ravito du plan affiche « Passage prévu 08:42 · +2h42 » (mêmes heures que le Récap, départ choisi dans le Récap sinon départ officiel ; durée seule si le départ est inconnu) et, pour un plan lié à une course avec prévision, le bandeau « ciel » animé. Le Récap passe au même bandeau. Chaque carte de segment de l'onglet Allures montre la bande de terrain sous son profil et les parts par classe.

**Conséquence.** Affichage seul : allures, nutrition, données et API inchangées. En aperçu d'un plan verrouillé, seule la carte de départ montre heure et météo ; le terrain, gratuit, reste visible. Le Livret supporter garde la ligne compacte. Voir `docs/01-architecture/mobile-app.md` § Course weather et § Course terrain.

## 2026-11-30 — Livret coureur : la météo en bandeau « ciel » des cartes, le terrain dans les tronçons

**Contexte.** Retour du fondateur sur la liste Ravitos : la météo n'était qu'une ligne en bas des cartes ravito, absente sans explication sur certaines cartes (passage hors prévision, par exemple les ravitos déjà passés le jour de la course), et le type de terrain, pourtant calculé, n'apparaissait pas entre deux ravitos.

**Décision.** La météo reste dans les cartes de passage (décision du 2026-11-25) mais devient un bandeau teinté en haut de la carte, selon le ciel de l'heure (pluie, neige, orage, chaleur, soleil, nuit, nuages), avec une légère animation d'ambiance (gouttes, flocons, halo du soleil, étoiles, éclair, vent) figée si « réduire les animations » est activé ; une carte sans prévision garde un bandeau discret « Hors prévision ». Chaque carte tronçon montre le terrain de son propre kilométrage (bande + parts par classe). Le statut (date de disponibilité) passe au-dessus de la liste, les attributions MET Norway et OpenStreetMap restent une fois en dessous.

**Conséquence.** Affichage seul : aucun calcul d'allure ou de nutrition, aucune donnée, API ni migration. Le Livret supporter et le récap du plan gardent la ligne compacte. Voir `docs/01-architecture/mobile-app.md` § Course weather et § Course terrain.

## 2026-11-30 — Planificateur web : un nouveau plan s'ouvre sur son résultat, nutrition déjà remplie

**Contexte.** Le fondateur, en prod : un nouveau plan doit montrer tout de suite les trois blocs (profil de course, allure, nutrition), une allure par défaut et une timeline avec un résultat, avant tout réglage. Seul l'aperçu visiteur remplissait les produits ; un plan créé depuis le catalogue ou par import GPX s'ouvrait sur le profil de course déplié, la timeline sous la ligne de flottaison et 0 g partout. L'import GPX gardait aussi le D+ par défaut (2 200 m), et un plan sans ravito s'ouvrait avec des ravitos inventés à 10–45 km.

**Décision.** Tout nouveau plan web (création depuis le catalogue avec un compte, GPX importé hors plan enregistré, aperçu visiteur) s'ouvre avec les trois blocs repliés sur leur résumé (allure du profil ou valeur par défaut) puis la timeline, remplie une fois avec le remplissage automatique existant (favoris d'abord). Jamais sur l'ouverture d'un plan existant, jamais par-dessus des produits ou un brouillon local. Pas d'enregistrement automatique : la barre d'enregistrement apparaît. Le D+ d'un import vient du profil GPX ; un plan sans ravito avec une distance garde seulement l'arrivée.

**Conséquence.** Aucune migration ni événement analytics. `POST /api/plans/from-catalog` ajoute `created: true` seulement quand il crée la ligne : choisir une course pour laquelle le coureur a déjà un plan rouvre ce plan sans le remplir. Sur un plan gratuit, le déclencheur `sanitize_runner_free_plan` retire toujours les produits à l'enregistrement : ils vivent dans le brouillon local jusqu'au déblocage. L'app mobile n'est pas concernée. Voir `docs/03-business-rules/nutrition-algorithm.md` et `docs/03-business-rules/plan-storage.md`.

## 2026-11-30 — Carrousels Instagram : France d'abord, une ligne par course, plus de graphique

**Contexte.** Revue des quatre premiers carrousels publiés automatiquement : « La semaine qui vient » annonçait 5 courses et n'en listait qu'une, deux fois (liste groupée par jour) ; un « by UTMB » à l'étranger passait en tête ; le plan chiffré affichait « D+ 0 M », une ligne « KM 10 → 10,1 · 0 g » et un graphique qui répétait le tableau ; le brief laissait un tiers de diapo vide.

**Décision.** Semaine : courses françaises d'abord, une ligne par course avec ses jours (jusqu'à 7), panneaux limités à 3 distances + « +N ». Plan chiffré : titre « {course} : combien manger ? », graphique retiré, tronçons de moins de 1 km ou à 0 g fusionnés, aucun panneau coupé entre deux diapos, et les formats avec du D+ et au moins 4 h d'objectif médian sont préférés (sans exclure les autres s'il n'y a rien de mieux). Brief : les ravitos sur une ligne départ → arrivée avec la distance entre eux. Deux ravitos à moins de 500 m comptent pour un seul, partout.

**Conséquence.** Aucune migration ni variable ; la forme des instantanés change (`WeekSnapshot`, `BriefSnapshot.stations`, `BandSign`), donc fusion hors d'un rendu en cours. Maquettes et captures sur le canvas « Carrousels Pace Yourself ». Voir [Automatic Instagram Carousels](../05-integrations/instagram-carousels.md).

## 2026-11-30 — Mes courses : cartes de plan calmes, actions secondaires dans « ⋯ »

**Contexte.** Même audit : chaque carte empilait un bracelet, trois boutons montre en colonne (supprimer en premier) et deux panneaux ; la suppression était la première action vue, et « En construction » se lisait comme « fonctionnalité en travaux ».

**Décision.** Une carte garde un seul panneau (« Livret coureur ») suivi de l'action du plan en bouton `outline` discret (ou cette action seule en panneau pleine largeur sans livret), et un « ⋯ » plat qui ouvre la feuille de gestion existante (Récap ou Mon plan, Partager, Renommer, puis Supprimer à part). Bracelet « À compléter » ; sous-titre « Sans course » accordé au nombre.

**Conséquence.** Aucune action perdue ni garde modifiée (mêmes handlers, mêmes libellés d'accessibilité, même confirmation de suppression) ; aucune donnée, API ni migration. Voir `docs/01-architecture/mobile-app.md` § Plan list hierarchy.

## 2026-11-30 — App mobile : chrome plus calme, la navigation se tait, le relief reste aux actions

**Contexte.** Audit de l'app Android en production par le fondateur : le bouton retour en planche crème (62×46 pt, seul sur une ligne d'outils de 56 pt) « prend beaucoup de place en haut de la page dans les livrets, et attire trop l'attention » ; les onglets inactifs en planches de bois nu, les panneaux et bracelets penchés chargent aussi l'écran.

**Décision.** Sur les en-têtes de marque, les contrôles de navigation deviennent discrets : rond de 44 pt translucide dans la couleur « on-primary » de l'en-tête (`IconAction` `quiet` / `quietBack`), retour = chevron + nom de l'événement. Livret coureur et Livret supporter : une seule ligne du haut (retour, liens, urgence) identique déplié et replié, plus de ligne de pied ; participation sur la ligne du départ, logo au bout du titre. En-tête Mon plan : même langage, bracelet d'accès au bout du titre. `TrailTabs` : seul l'onglet actif garde sa planche peinte. Panneaux, planches d'onglet, tickets et bracelets ne penchent plus (le dossard et le tampon gardent leur inclinaison).

**Conséquence.** Aucune donnée, API ni migration modifiée ; l'en-tête déplié du livret perd environ 72 pt avec urgence et participation. Les autres écrans gardent les montres et la lame de retour pour l'instant. Voir `docs/07-design-system/components.md` et `docs/01-architecture/mobile-app.md` § Racebook Identity Presentation.

## 2026-11-29 — Accueil mixte, page coureurs, récit animé au scroll

**Contexte.** L'audit des pages hero a montré des pages qui disent tout dès le premier écran, sans aucun mouvement au scroll ni signature trail, et une page d'accueil orientée coureur alors que le revenu vient des livrets vendus aux organisateurs.

**Décision.** L'accueil devient mixte : une promesse commune, puis deux portes, « Je suis coureur » vers la nouvelle page `/coureurs` et « Je suis organisateur » vers `/organisateurs`. Ces trois pages racontent le produit au scroll (scènes épinglées, téléphone fixe qui suit le texte, profil de course qui se dessine, compteurs) avec un kit maison sans dépendance (`apps/web/components/motion/`). La police système reste en place : Bricolage Grotesque et JetBrains Mono restent limitées au planificateur et à l'admin.

**Conséquence.** `/coureurs` est une nouvelle URL indexable, ajoutée au sitemap ; le « Comment ça marche » et la FAQ coureur y ont déménagé, la section « Démo : un plan 50K » de l'accueil est supprimée. Tout le contenu reste lisible sans JavaScript et avec les animations réduites. Aucun changement d'API, de schéma ni d'événement analytics. Voir `docs/01-architecture/web-app.md` § Landing scroll narrative.

## 2026-11-29 — Livrets : texte coureur sans source ni doute, GPX publié en cache borné

**Contexte.** L'audit UX de l'app : des livrets publiés affichaient du méta-commentaire de recherche (« identifié dans les sources consultées », « à reconfirmer pour 2026 », « annoncé par l'organisateur / Miles Republic ») et la démo Trail TST montrait « Tracé partiel : 13,9 km sur 18,4 km » et un retrait des dossards le « Dim. 26 sept. » pour une course du 29/11. Le texte venait des données de catalogue saisies à la main en septembre–octobre (migrations et SQL directs, forme `catalogSource` ; pour un événement, une saisie organisateur n'est pas exclue), pas du pipeline de recherche ; le tracé venait d'un `fetch` `force-cache` sans limite dans `/api/racebook-gpx` alors que l'objet Storage avait été remplacé sur place le 23/11.

**Décision.** Les champs affichés au coureur sont rédigés à la 2e personne, au présent, sans source ni doute ; la provenance reste dans les preuves. Le pipeline de recherche rejette ces formulations (`runner_text_meta`) et laisse le champ vide. Les livrets existants sont corrigés par le brouillon puis une republication, après relecture du mainteneur (propositions dans `tmp/app-ux-audit/livrets-rewrite.md`), jamais par un `UPDATE` des instantanés. La lecture Storage du GPX publié (`/api/racebook-gpx`, `/api/onboarding/race-profile`) est revalidée toutes les heures. Le rafraîchissement de la démo déplace aussi les créneaux de retrait des dossards.

**Conséquence.** Aucune migration. Une vérification équivalente au moment de la publication (`racebook-publication-checks.ts`) reste à faire. Voir [BeTrail Organizer Email Scraping](../05-integrations/betrail-organizer-email-scraping.md) et [Public Race Discovery](../03-business-rules/public-race-discovery.md#trail-tst-demo-and-catalogue-data-quality-2026-11-22).

## 2026-11-26 — Terrain du parcours depuis OpenStreetMap : affichage seul, hors chemin honnête, corrections organisateur

**Contexte.** Les coureurs veulent savoir où le parcours est sur route, piste, sentier ou technique. L’étude sur 11 GPX réels de production montre un bon appariement OSM (≥ 94 % sur 9 courses, deux 100 miles compris), mais 35 à 40 % de hors-chemin réel sur L’Estran et Pons (plage, champs) et des instances Overpass publiques qui expirent sur les ultras.

**Décision.** Terrain calculé côté serveur depuis OSM (Overpass) pour chaque GPX et stocké dans `race_course_terrain` : classes route / piste / sentier / technique / hors chemin ; `technique` = `sac_scale` ≥ T3, surface rocheuse (rock, scree…), `trail_visibility` mauvaise ou choix organisateur, jamais la pente GPX ; hors chemin = aucune voie cartographiée à moins de 30 m, jamais deviné. Les corrections de l’organisateur gagnent sur OSM. Calcul par une tâche pg_cron toutes les 10 min, reprenable morceau par morceau (bbox de 3,5 km, 240 s par passage). Attribution « © OpenStreetMap contributors » (ODbL). Affichage seul : aucun effet sur allure ni nutrition tant que ce n’est pas calibré sur plusieurs courses.

**Conséquence.** Migration `20261126090000_course_terrain.sql` au merge (table, déclencheur sur le GPX, rattrapage de toutes les courses avec GPX, tâche `course-terrain`). Routes `/api/race-terrain` (public) et `/api/organizer/races/[id]/terrain` (corrections : même droit que l’import GPX du format, pas lié à la section Ravitos). File d’attente : courses visibles des coureurs d’abord, puis les plus proches à venir, puis passées ou sans date, brouillons en dernier. Voir `docs/03-business-rules/course-terrain.md`.

## 2026-11-25 — Météo intégrée aux ravitos, à l'heure de passage

**Contexte.** La carte « Météo » ajoutée en bas du Livret coureur et du Livret supporter était lue comme un bloc de plus, séparé des temps de passage ; le propriétaire voulait la météo avec les horaires des coureurs.

**Décision.** Plus de carte météo séparée sur mobile : une ligne compacte dans chaque ravito (départ et arrivée compris) — à l'heure de passage du coureur s'il a un plan lié, sinon sur la fenêtre de passage probable du peloton — et dans chaque arrêt du Livret supporter (de la première arrivée attendue à la barrière horaire). Une seule mention « Données météo : MET Norway (CC BY 4.0) » et les messages d'état sous la liste. Toujours en affichage seul.

**Conséquence.** Un ravito sans point de prévision à moins de 2 km n'affiche rien. Détail dans `docs/01-architecture/mobile-app.md` § Course weather et `docs/05-integrations/met-norway-weather.md`.

## 2026-11-23 — Météo du parcours : MET Norway gratuit, affichage seul

**Contexte.** Les coureurs veulent la météo attendue au départ, aux ravitos et au sommet à l'heure de leur passage. Open-Meteo interdit l'usage commercial en gratuit (≈ 30 €/mois en payant).

**Décision.** Source MET Norway Locationforecast 2.0 (gratuite, usage commercial autorisé, CC BY 4.0 avec attribution et User-Agent identifiant), servie par `GET /api/race-weather` (contrat partagé `packages/shared/src/course-weather/`), mise en cache Next/CDN, sans migration ni stockage. Affichage seul : la météo ne modifie ni l'allure ni la nutrition tant que les seuils n'ont pas été calibrés sur plusieurs courses.

**Conséquence.** Prévision disponible à J−9 (`too_early` avant) ; hors Scandinavie, pas de rafales ni de probabilité de pluie. Voir `docs/05-integrations/met-norway-weather.md`.

## 2026-11-23 — Plus aucun cron Vercel, chaque tâche en échec dit quoi faire

**Contexte.** La console affichait des tâches en erreur sans piste d’action : deux tâches créées à la main dans Supabase (`trial-reminder-j0` / `trial-reminder-j3`, appel à `extensions.http_post` inexistant, essais arrêtés le 30/10) et les deux crons Vercel jamais appelés (réconciliation RevenueCat, enrichissement Trace de Trail).

**Décision.** Les deux tâches d’essai sont supprimées. RevenueCat (03:17 UTC) et Trace de Trail (03:47 UTC) passent sur pg_cron + pg_net via `public.configure_daily_web_cron` ; `vercel.json` ne déclare plus de crons. Chaque tâche en échec, en retard ou jamais lancée affiche un « Que faire ? » (remède propre à la tâche, sinon générique ; une tâche inconnue = créée à la main, à supprimer ou à versionner dans une migration).

**Conséquence.** Les deux tâches sont relançables depuis Maintenance. Une tâche ajoutée à la main dans Supabase reste visible mais signalée comme à régulariser.

## 2026-11-23 — Ventes coureurs : on enregistre le montant réel (App Store, Google Play, Stripe)

**Contexte.** Le registre admin « Ventes & facturation » n'affichait aucun prix pour les ventes Apple et Google : les tables coureurs ne stockaient pas de montant (écart « aucun montant stocké » de la console admin, sans raison métier), alors que RevenueCat envoie le prix payé, la devise, la part de taxe et la part reversée dans chaque webhook d'achat.

**Décision.** Chaque vente coureur garde son montant TTC réel en unités mineures et sa devise : achat à la course, abonnement annuel (dernière période prélevée, chaque renouvellement journalisé), soutien ; plus les taux RevenueCat pour un « net estimé » store (TTC × (1 − taxe) × reversement, affiché comme estimation). Le montant n'est jamais déduit d'un prix public ; Stripe enregistre `amount_total` / `invoice.paid`. Rattrapage depuis les payloads déjà journalisés.

**Conséquence.** Migration `20261123220100_record_runner_sale_amounts.sql` au merge ; les 5 achats à la course existants (9,99 EUR) récupèrent leur montant, les 6 abonnements et soutiens antérieurs restent « montant non suivi » jusqu'au prochain prélèvement. `invoice.paid` doit être ajouté à l'endpoint Stripe pour suivre les renouvellements Stripe. Montants purement informatifs, aucun effet sur les droits. Voir `docs/02-database/tables/runner-billing.md`.

## 2026-11-23 — Planificateur web : trois vues Ravitos / Allures / Chronologie alignées sur le mobile, bandeau de course, jauges position/fenêtre

**Contexte.** Le plan web n'avait qu'une frise unique et un « ticket d'arrivée » sombre ; les jauges en « bande cible » se lisaient mal (la zone cible ressemblait à la barre).

**Décision.** Trois vues comme le mobile (Ravitos, Allures, Chronologie) sous un bandeau de course persistant (« Plan prêt : N tronçons sur M dans la cible », temps, distance, glucides, eau, sodium, profil). Jauges : seule la quantité prévue est une barre pleine, la fenêtre cible est un contour pointillé, un repère marque la cible exacte. La chronologie du moteur partagé est recalée sur les tronçons web (`alignChronologyToSections`).

**Conséquence.** Aucune règle de calcul ni donnée modifiée. Aperçu gratuit : départ + 1er ravito, 1er tronçon, chronologie floutée dès le tronçon 2. Voir `docs/07-design-system/components.md` et `docs/03-business-rules/nutrition-algorithm.md`.

## 2026-11-23 — Chronologie : un seul moteur partagé web + mobile

**Contexte.** Le planificateur web doit afficher l'onglet « Chronologie » (quoi prendre et quand, section par section) déjà présent sur mobile, calculé dans `apps/mobile/lib/continuousNutrition.ts`. Une deuxième implémentation web aurait divergé.

**Décision.** Le calcul pur (contrats du formulaire de plan, normalisation des valeurs, résumé de section/allure, chronologie continue, compaction de l'eau) déménage dans `packages/shared/src/plan-timeline/`, exporté par `@trailplanner/shared`. Le web l'appelle via l'adaptateur `apps/web/lib/plan-chronology.ts` ; le mobile garde ses anciens chemins comme ré-exports relatifs (le pre-check mobile interdit d'importer le paquet par son nom, Metro surveille déjà la racine du dépôt).

**Conséquence.** Comportement mobile identique, figé par des snapshots (`apps/mobile/lib/continuousNutrition.test.ts`) ; toute modification du moteur part en OTA au merge. Le repli `buildSectionIntakeTimelineV2` reste mobile. Voir `docs/03-business-rules/nutrition-algorithm.md` et `docs/01-architecture/packages.md`.

## 2026-11-23 — Planificateur web : refonte visuelle carte de course

**Contexte.** Le plan web (frise, jauges, résumé) gardait un style générique (bordures vertes épaisses, émeraude/rose/ardoise bruts, icônes PNG) éloigné de la signature de l'app.

**Décision.** Concept « carte de course » : points sur un rail pointillé, bornes rondes (départ, ravito, arrivée), jauges en « bande cible » avec statut écrit, bandeau de section, « ticket d'arrivée », icônes signature, polices Bricolage Grotesque et JetBrains Mono limitées au plan. Deux corrections d'affichage : nombres formatés selon la langue (« 24,8 km ») et arrivée tracée en fin de parcours quand le dernier ravito en est éloigné.

**Conséquence.** Aucune logique, donnée ni migration modifiée ; les statuts restent calculés par `getPlanStatus` / `buildGaugeRanges`. `AidStationBadge` change aussi l'éditeur de ravitos organisateur. Voir `docs/07-design-system/components.md` (« Race plan (web) »).

## 2026-11-23 — Aperçu visiteur : « Débloquer » en action principale

**Contexte.** L'aperçu promet la suite du plan ; « Garder mon plan » capturait un compte mais ne vendait pas le déblocage.

**Décision.** Le CTA principal devient « Débloquer mon plan complet · <prix course> » (inscription étape 1/2, puis `/premium?planId=…` si le plan reste verrouillé) ; « ou garder l'aperçu gratuitement » reste un lien secondaire pour garder la capture de comptes à faible trafic. Mesure : `visitor plan unlock` contre `visitor plan save`.

**Conséquence.** Aucun changement de droits, de prix ni de migration. Voir `docs/03-business-rules/runner-monetization.md`.

## 2026-11-23 — Planificateur web : aperçu résultat d'abord, paywall course d'abord, landing

**Contexte.** L'audit de conversion du planificateur web : l'aperçu gratuit montrait d'abord les étapes de réglage, perdait les ravitos du catalogue et le D+ réel (valeur par défaut de 2200 m), proposait trois boutons d'enregistrement, et la modale premium vendait seulement l'abonnement avec un prix de repli faux (« 7,99 $/mois »). La démo Trail TST avait des GPX de 13 points (≈ 24 km pour la course de 42 km).

**Décision.** Le visiteur voit d'abord le résultat : frise du plan avec départ et 1er ravito déjà remplis (remplissage automatique une seule fois à l'ouverture), réglages repliés après, une seule action « Garder mon plan ». L'aperçu lit les ravitos et le D+ du catalogue. La modale premium met « Débloquer cette course » (prix course) en premier quand un plan est ouvert, l'annuel en second ; prix de repli « 9,99 € la course ou 29,99 €/an ». L'état vide devient une landing (`PlannerLanding`). GPX de démo régénérés (script) et envoyés en production le 23/11 avec le go du mainteneur : six lignes `races` mises à jour (voir [Public Race Discovery](../03-business-rules/public-race-discovery.md#trail-tst-demo-and-catalogue-data-quality-2026-11-22)). *Correction du 29/11 : l'entrée disait « attend le go » ; le Livret coureur servait encore l'ancien tracé à cause d'un cache, voir l'entrée du 29/11.*

**Conséquence.** Aucune migration ni changement de droits ; la route publique des ravitos du catalogue renvoie aussi `solid_available` et `assistance_allowed`. Les produits organisateurs restent réservés aux comptes. Les événements analytics checkout portent l'offre réellement choisie. Voir `docs/03-business-rules/runner-monetization.md` et `plan-storage.md`.

## 2026-11-23 — Fusion des deux événements Marathon du Mont-Blanc

**Contexte.** Le Marathon du Mont-Blanc existait en double en base : l’édition 2026 sous un événement (import catalogue de mars), l’édition 2027 sous un autre (import de novembre). La page événement permanente était donc coupée en deux URL suffixées.

**Décision.** Le fondateur confirme qu’il s’agit du même événement : fusion dans l’événement de l’édition 2027, sous le slug `marathon-du-mont-blanc`.

**Conséquence.** Migration `20261123200000` ; les deux anciennes URL redirigent en 301 vers `/courses/evenements/marathon-du-mont-blanc`. Les futurs doublons suivent la même procédure (voir `docs/02-database/tables/race-events.md`).

## 2026-11-23 — Aperçu gratuit du plan sur le web (invité et compte gratuit)

**Contexte.** Sur le planificateur web, un invité qui choisissait une course ne voyait rien se passer ; l’estimation finissait sur un mur de compte et le compte gratuit ne voyait qu’un aperçu figé. Rien ne donnait envie d’aller jusqu’à l’achat.

**Décision.** Parcours sans compte : course → estimation (allure ou temps sur 10 km plat) → « Voir mon plan de course », le vrai planificateur où le départ et le 1er ravito sont personnalisables, la suite floutée derrière une carte d’appel. Enregistrer demande un compte gratuit ; le compte gratuit garde la même expérience et débloque la course pour aller plus loin. Les réglages du 1er ravito restent sur l’appareil jusqu’à l’achat (aucun changement de base : le trigger `sanitize_runner_free_plan` est conservé).

**Conséquence.** La règle « aucun contrôle éditable dans l’aperçu gratuit » est remplacée sur le web par cet échantillon. L’App mobile garde son aperçu actuel. Les réglages d’un compte gratuit ne suivent pas d’un appareil à l’autre avant l’achat.

## 2026-11-23 — Site web en thème clair uniquement, bandeau app réduit

**Contexte.** L’audit des pages coureur du site a montré que le thème sombre reprenait l’ancienne palette (bleu nuit, émeraude) et ne ressemblait ni au thème clair ni à l’App ; le bandeau « télécharger l’app » recouvrait le bas des formulaires sur mobile.

**Décision.** Le site web n’a plus qu’un thème clair : plus de bascule, plus de variables `.dark`, préférence système et valeur enregistrée ignorées. Le bandeau devient une barre fine en bas d’écran (titre, bouton, croix), mêmes règles d’affichage et mêmes événements analytics.

**Conséquence.** Les ~900 classes `dark:` restantes sont inertes (`darkMode: "class"` conservé) et seront retirées page par page lors des lots d’harmonisation. Aucune nouvelle classe `dark:` ni couleur brute sur le web.

## 2026-11-23 — Journal des actions admin

**Contexte.** Aucune trace de qui avait modifié un rôle, accordé du Premium, envoyé un message, changé un pack ou publié un post ; seuls les champs `created_by` / `reviewed_by` de quelques tables gardaient un acteur, sans avant/après.

**Décision.** Table `admin_audit_log` (service role seulement, ajout seul, purge à 365 jours), alimentée en best-effort par un wrapper `withAdminAudit` que chaque route admin d’écriture exporte (une ligne par action réussie ou en échec serveur ; les refus 4xx, les aperçus, les générations IA et les lectures ne sont pas journalisés). Les valeurs avant/après sont assainies avant stockage : jamais de secret, de contenu de message, de fichier ni d’adresse e-mail complète. Lecture par `GET /api/admin/audit` et la page `/admin/system/audit` (filtres dans l’URL, fiche avec diff, export CSV) ; les actions importantes alimentent « Activité récente » de la vue d’ensemble.

**Conséquence.** Toute nouvelle route admin d’écriture doit passer par `withAdminAudit` et déclarer son action dans `AUDIT_ACTIONS` (un test l’impose). Un incident du journal ne fait jamais échouer une requête. L’état « avant » n’est enregistré que là où la route le connaît. La migration ne part qu’au merge, avec celle du lot 3.

## 2026-11-23 — Console admin : bilan des lots 0 à 7

**Contexte.** La console à barre latérale décidée le 2026-11-22 est livrée sur `dev/admin-console` (une PR) : coque et primitives, vue d’ensemble et file « À traiter », santé des systèmes, ventes et facturation, fiches coureur et organisateur, file de rendus unique, journal des actions.

**Décision.** Aucun changement de cap par rapport à l’ADR : les écarts restants (liste dans la section « Avancement » de l’ADR) sont des suites à planifier, pas des blocages. Deux migrations partent avec le merge : `20261123090000_admin_system_health.sql` (lot 3) et `20261123120000_admin_audit_log.sql` (lot 7), avec leurs scripts SQL de contrôle.

**Conséquence.** Détail et table des routes finale : [ADR console admin](../08-decisions/2026-11-22-admin-console.md).

## 2026-11-23 — Santé des systèmes : journal des e-mails, crons lus dans pg_cron

**Contexte.** Aucun écran ne disait si les tâches planifiées, les e-mails ou le webhook Stripe fonctionnaient ; aucun envoi d’e-mail ne laissait de trace.

**Décision.** La console lit `cron.job_run_details` et `net._http_response` par deux fonctions réservées au service role, et chaque e-mail transactionnel est journalisé dans `transactional_email_log` (catégorie, statut, code, destinataire masqué, jamais le contenu), en best-effort et purgé après 90 jours. Les paiements se lisent dans les journaux que le webhook écrit déjà, sans appel Stripe. Une tâche en échec ou en retard (dernier passage au-delà de 2 périodes), des e-mails ou un webhook en erreur deviennent un élément « Système » de la file « À traiter ».

**Conséquence.** pg_net ne garde ni l’URL ni la tâche d’une réponse : les erreurs HTTP sont affichées pour toutes les tâches ensemble. Les crons Vercel restent affichés « jamais appelés ». Une tâche pg_net peut être relancée depuis Maintenance (appel côté serveur avec `CRON_SECRET`).

## 2026-11-22 — Console admin à barre latérale, une URL par écran

**Contexte.** L’admin tenait en 3 pages et 16 onglets sans vue d’ensemble ni file de travail ; plusieurs onglets n’avaient pas d’URL.

**Décision.** Console à barre latérale (Pilotage, Clients, Catalogue, Contenus, Communication, Système), une route par écran sous `/admin/*`, recherche ⌘K et pastilles de mode simulation en haut ; les écrans existants sont montés sans réécriture et les anciennes URL redirigées. Livraison par lots 0 à 7 sur une seule PR.

**Conséquence.** Le header du site n’apparaît plus sur `/admin` (la console a sa propre coque) ; les primitives admin (`StatusBadge`, `Switch`, `Drawer`, `KpiTile`, `Toast`, `CommandPalette`…) sont dans `components/ui`. Détail : [ADR console admin](../08-decisions/2026-11-22-admin-console.md).
## 2026-11-22 — Pas d’offre « l’organisateur paie le plan de ses coureurs »
**Contexte.** L’audit du 2026-11-22 proposait une offre B2B2C où l’organisateur Signature offrirait le plan de course payant à ses coureurs.
**Décision.** Écartée par le fondateur. Le plan coureur reste vendu au coureur (9,99 € la course, 29,99 € par an) ; les offres organisateurs restent Essentiel / Complet / Signature.
**Conséquence.** Aucun code de déblocage organisateur ni droit coureur offert par édition. À ne pas reproposer sans nouveau contexte.
## 2026-11-22 — Pages événement permanentes, pages région et mois
**Contexte.** Chaque édition avait sa propre URL indexable (`…-2026`, puis `…-2027`) : l'autorité et les requêtes (« UTMB temps ») se dispersaient chaque année. Seules trois pages distance existaient, dont une de 1,35 Mo sans pagination.
**Décision.** Chaque événement reçoit un slug permanent sans année (`race_events.slug`, immuable, jamais égal à un slug d'édition) et une page hub `/courses/evenements/<slug-événement>`, seule page événement indexable : prochaine édition (formats, Livrets), historique des éditions. Toutes les pages d'édition restent accessibles (200) mais canonicalisent vers le hub ; aucune redirection. Le hub publie le `SportsEvent` de l'édition mise en avant, sans `EventSeries`. Pages région (codes INSEE) et mois (`/courses/mois/mai-2027`) rejoignent les pages distance : courses à venir uniquement, 5 minimum, pagination `/page/<n>`, `ItemList`.
**Conséquence.** Le sitemap liste les hubs au lieu des éditions, plus chaque page de sélection. Les URL de format gardent leur année (suite possible). Un événement ne peut pas changer de slug tant qu'aucune table de redirection d'événement n'existe. Détail : [Public Race Discovery](../03-business-rules/public-race-discovery.md#permanent-event-hubs-2026-11-22).
## 2026-11-22 — Rapport partenaires inclus dans Signature
**Contexte.** Les organisateurs Signature avaient des compteurs agrégés d'impressions et de clics par partenaire et des statistiques de lecture, mais rien à remettre à leurs sponsors après la course.
**Décision.** Signature inclut un « Rapport partenaires » téléchargeable (PDF et CSV) par édition, agrégé et anonyme : lecteurs du Livret coureur, impressions, clics et meilleurs placements. Même verrou que le module Sponsors (Signature ou cadeau `module.sponsors`) ; les lecteurs n'y figurent que si les statistiques sont incluses. Aucun nouveau prix, droit ou table.
**Conséquence.** Carte verrouillée sous l'éditeur Sponsors pour les offres inférieures (fenêtre d'offres existante) ; carte Signature de /organisateurs complétée. Détail : [Organizer Commercial Offers](../03-business-rules/organizer-commercial-offers.md#rapport-partenaires-2026-11-22).

## 2026-11-22 — Ouverture courte, tracé gris puis vert, sous-titres à 86 %

**Contexte.** Premiers retours sur l'ouverture « vue d'ensemble » : 5 s trop longues, tracé peu visible, point de progression disparu, sous-titres encore trop hauts.

**Décision.** Ouverture fixe de 3 s : la course est annoncée sur la vue d'ensemble (tracé entier en couleur opaque), puis la caméra plonge ; le tracé restant devient gris opaque et le tracé vert avance dessus. Sous-titres centrés à 86 %. La feuille CSS de Mapbox est chargée par le lecteur lui-même.

**Conséquence.** Le point de progression, les bulles de ravitos et les noms de lieux réapparaissent sur /survol et dans les rendus Cloud Run (ils sortaient du cadre faute de CSS). Détail : [ADR reels, point 20](../08-decisions/2026-11-19-reel-highlights-and-figures.md).

## 2026-11-22 — Toutes les vidéos s'ouvrent sur la vue d'ensemble du tracé

**Contexte.** En « Temps forts », la vidéo démarrait directement sur l'accroche (2,4 s sur la plus grosse montée), trop vite ; les sous-titres étaient jugés trop hauts et le tracé pixelisé ; les fonds de carte satellite de la vidéo de survol se ressemblaient trop.

**Décision.** Toute vidéo (éditeur, reels automatiques, survol) commence par une vue large de tout le tracé, au moins 5 s, puis zoome sur le départ ou le premier temps fort ; l'accroche devient une option explicite. Sous-titres centrés à 82 % de la hauteur. Tracé dessiné en 3D au-dessus du sol. Survol : quatre fonds tranchés (Pace Yourself, Satellite, Carte rando, Nocturne) et choix Temps forts / Parcours complet par l'organisateur.

**Conséquence.** Les deux lignes de sous-titres débordent un peu sous la légende Instagram et le recadrage 4:5 du fil. Détail : [ADR reels, point 20](../08-decisions/2026-11-19-reel-highlights-and-figures.md), [règles du survol](../03-business-rules/flyover-video-orders.md).

## 2026-11-22 — Vidéo de survol organisateurs, produit indépendant

**Contexte.** Les organisateurs demandent une vidéo 3D de leur parcours pour l'annoncer sur les réseaux ; le pipeline de reels automatiques (texte IA, voix, rendu Cloud Run) existe déjà côté admin.

**Décision.** Produit vendu sur `/survol`, hors catalogue et hors offres Essentiel / Complet / Signature : 29,99 € (publication sur le compte Instagram Pace Yourself en collaboration avec le compte de l'événement) ou 59,99 € (MP4 téléchargeable 30 jours), paiement Stripe, livraison sous 24 h. Il réutilise le pipeline reel (`writeReelWork`, `synthesizeReelClips`, `launchReelRender`) via une tâche pg_cron toutes les 10 minutes ; pas d'écran admin pour l'instant (suivi par requête SQL, e-mail en cas d'échec).

**Conséquence.** Nouvelle table `flyover_video_orders`, `video_render_jobs.race_id` nullable (+ `flyover_order_id`), `social_posts.collaborators`, deux Prix Stripe (`STRIPE_FLYOVER_COLLAB_PRICE_ID`, `STRIPE_FLYOVER_DOWNLOAD_PRICE_ID`) à créer, webhook routé sur `purchase_type = flyover_video`. Voir `docs/03-business-rules/flyover-video-orders.md`.

## 2026-11-22 — Démo Trail TST hors index, courses passées sans statut « programmé »

**Contexte.** L'audit catalogue du 22/11 : la démo Trail TST (cible des QR codes imprimés) apparaissait comme une vraie course (inscription vers un site factice, sitemap, suggestions), les formats passés publiaient `EventScheduled`, et la démo aurait été bloquée au 31/12 (l'année d'édition doit suivre la date de début).

**Décision.** La démo reste publique mais est marquée « Course de démonstration », sans lien d'inscription ni lien officiel ni `SportsEvent`, en `noindex,follow` et hors sitemap et suggestions ; elle est identifiée par son id fixe (`isDemoRaceEventId`), sans drapeau en base. Le rafraîchissement quotidien garde l'horizon « aujourd'hui » et met aussi à jour `edition_year`. Une course ou édition passée garde son `SportsEvent` factuel mais sans `eventStatus` ni `Offer` (schema.org n'a pas de statut « terminé »).

**Conséquence.** Aucune migration : l'audit des dates `races.race_date` en 2025 portait sur l'ancienne édition 2025 de la démo, pas sur l'édition courante. Les suggestions « distance similaire » n'affichent que des formats à venir ou non datés. Détail : [Public Race Discovery](../03-business-rules/public-race-discovery.md#trail-tst-demo-and-catalogue-data-quality-2026-11-22).

## 2026-11-22 — Nouvelle grille tarifaire

**Contexte.** La grille organisateurs 99 / 199 / 349 € HT sous-valorisait le livret coureur, et l'offre coureur était décrite de façon incohérente (achat unique seul, abonnement annuel).

**Décision.** Organisateurs : Essentiel 199 €, Complet 349 €, Signature 499 € HT par édition ; les montées en gamme facturent la différence (150 / 300 / 150 €). Coureurs : 9,99 € la course ou 29,99 € par an.

**Conséquence.** `ORGANIZER_TIER_PRICE_EUR` reste l'unique source des montants organisateurs (checkout, factures virement, dashboard, page /organisateurs). Six nouveaux Prix Stripe organisateurs et les variables Vercel associées doivent être en place au moment du merge ; les paiements et factures déjà émis gardent leur montant.

## 2026-11-21 — Tâches planifiées web via pg_cron, pas Vercel Cron

**Contexte.** Les crons déclarés dans `vercel.json` ne reçoivent aucun appel de Vercel en production (17–21/11) ; la démo Trail TST est restée figée au 18/11 alors que toutes les tâches pg_cron tournent.

**Décision.** `demo-race-refresh` passe sur pg_cron + pg_net (toutes les heures à :05, idempotent) et sort de `vercel.json`. Les nouvelles tâches planifiées web utilisent pg_cron.

**Conséquence.** La démo se recale dans la première heure de chaque jour. RevenueCat et Trace de Trail restent dans `vercel.json`, non exécutés tant que leur migration pg_cron n’est pas décidée.

## 2026-11-21 — Reels sans ravitos obligatoires

**Contexte.** Le choix des courses à mettre en reel exigeait au moins un ravito, ce qui bloquait les formats dont l'organisateur n'a pas encore saisi ses ravitos.

**Décision.** Un reel (automatique ou en un clic) demande seulement un format en ligne, solo, avec GPX, de 30 km ou plus et à venir. Les ravitos restent affichés quand ils existent.

**Conséquence.** Plus de formats éligibles aux reels ; l'onglet « GPX à traiter » ne signale plus les ravitos manquants pour un reel, seulement pour le carrousel « Le brief ». Détail : [ADR reels, point 19](../08-decisions/2026-11-19-reel-highlights-and-figures.md).

## 2026-11-20 — Centraliser le contexte IA dans docs/context/

**Contexte.** Le contexte projet était dispersé entre le repo, le projet claude.ai, les tâches planifiées et un Space ChatGPT de suivi.

**Décision.** `docs/context/` devient la source unique de contexte lue par toutes les surfaces IA. Le suivi des tâches vit dans la Claude Sheet « Pace Yourself — Suivi de projet ». Le suivi dans le Space ChatGPT est abandonné.

**Conséquence.** Chaque tâche commence par la lecture de `docs/context/README.md`. Aucun suivi de tâches dans le repo.

## 2026-11 — Arrêt de la prospection e-mail de masse

**Contexte.** Une campagne de prospection organisateurs tournait via un job Apps Script.

**Décision.** Le job de campagne Apps Script est désinstallé. Les relances se font au cas par cas, via une tâche planifiée qui crée uniquement des brouillons Gmail.

**Conséquence.** Aucun e-mail n'est envoyé automatiquement ; chaque relance est relue et envoyée à la main. Voir [OPS.md](OPS.md).

## 2026-09 — Grille tarifaire organisateurs et pilotes gratuits

**Contexte.** Besoin d'une offre B2B lisible pour le livret coureur.

**Décision.** Trois niveaux par édition : Essentiel 99 € HT / Complet 199 € / Signature 350 €, négociables. Pilotes gratuits pour obtenir des références.

**Conséquence.** Les droits sont portés par édition (`organizer_edition_entitlements`, tiers `essential` / `complete` / `signature`). Voir [DATA-MODEL.md](DATA-MODEL.md).

## TODO (date) — Monétisation coureurs : achat unique par nouveau plan

**Contexte.** Monétiser les coureurs sans pénaliser les utilisateurs existants.

**Décision.** Achat unique (~9,99 €) pour chaque nouveau plan ; les plans existants restent gratuits.

**Conséquence.** Déverrouillage par format/édition (`runner_plan_unlocks`) et grand-fathering des plans existants (`runner_launch_grandfathered_plans`). Migrations du 2026-10-30 au 2026-11-02.

## TODO (date) — Poudres de nutrition calculées au poids

**Contexte.** Les poudres sont dosées par portion fixe, ce qui empêche de sur- ou sous-doser.

**Décision.** Les poudres doivent être calculées au poids pour permettre le sur/sous-dosage.

**Conséquence.** Pas encore implémenté. Voir [docs/03-business-rules/nutrition-algorithm.md](../03-business-rules/nutrition-algorithm.md).
