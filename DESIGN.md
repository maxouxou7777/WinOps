# WinOps — Direction artistique & spécification Figma

> **Statut Figma (23/12/2026)** — Le serveur MCP Figma est connecté (compte `Maxime`, plan `Maxime's team`). Le fichier **[WinOps — Design System & Screens](https://www.figma.com/design/x3glhgrdi0vGYmoHkD7i8j)** a été créé pour accueillir les tokens et les six écrans. Le quota d'appels MCP du plan Starter a toutefois bloqué `use_figma` avant l'écriture sur le canevas : **le fichier est vide à ce stade**. Ce document et `design/tokens.json` constituent la source de vérité prête à importer dans Figma (procédure en fin de document). L'implémentation React/Tailwind applique strictement cette spécification.

---

## 1. Principes directeurs

WinOps est un **utilitaire desktop technique**, pas une landing page marketing. Le design s'inspire de Linear, Raycast, Windows Terminal et des outils Sysinternals modernisés.

1. **Densité maîtrisée** — l'information utile est visible sans scroll inutile ; hauteur de ligne 32–40 px, panneaux compacts, en-têtes de 40 px.
2. **Surface mate, bordures nettes** — aucun dégradé, aucun glassmorphism, aucune ombre portée décorative. La hiérarchie repose sur le fond (`#0C0D0F`), la surface (`#14161A`), les bordures 1 px (`#22252B`) et la typographie.
3. **La couleur est un signal, pas une décoration** — bleu `#3B82F6` pour la sélection, le focus et l'action primaire ; vert `#22C55E` pour OK / actif / safe ; rouge `#EF4444` pour destructif / erreur ; ambre `#F59E0B` pour l'avertissement / risque modéré. Le reste est neutre.
4. **Monospace pour la vérité technique** — clés registre, IDs winget, chemins, versions, hashes, commandes, logs et extraits JSON sont en JetBrains Mono.
5. **Zéro emoji** — uniquement des icônes `lucide-react` fines (stroke 1.75 px, tailles 12–16 px).
6. **Pas de cartes géantes vides** — chaque panneau contient des données denses ou un état vide explicite (icône + fait + action).
7. **Sécurité lisible** — Dry-Run, badges de risque, commandes exactes et rollback sont des éléments visuels de premier plan.

### Interdits explicites

- Dégradés néon violet/bleu, halos, `box-shadow` molles, `backdrop-filter` décoratif.
- Emojis dans l'UI, les titres, les toasts ou les badges.
- Coins très arrondis (`rounded-xl`+), boutons « pilule » omniprésents, padding aéré façon SaaS marketing.
- Textes génériques (« Boostez votre PC ! », « Superchargez… »), métriques inventées.
- Suppression ou modification silencieuse : toute action réelle est précédée d'une confirmation listant les commandes.

---

## 2. Tokens de design

Source machine : [`design/tokens.json`](design/tokens.json) (format Design Tokens Community Group, convertible via Tokens Studio).

### 2.1 Couleurs

| Token | Hex | Rôle | Usage |
| --- | --- | --- | --- |
| `color.bg` | `#0C0D0F` | Fond application | Fenêtre, sidebar, topbar, fond des pages |
| `color.surface` | `#14161A` | Surface | Panneaux, modales, toasts, lignes de tableau |
| `color.surfaceRaised` | `#181B20` | Surface élevée | Survol de lignes, item de navigation actif, segments actifs |
| `color.surfaceInset` | `#0F1114` | Surface encastrée | En-têtes de tableaux, champs, blocs de commandes, onglets inactifs |
| `color.console` | `#0A0B0D` | Console / code | Console winget, aperçu JSON, commandes, blocs `<pre>` |
| `color.border` | `#22252B` | Bordure 1 px | Toutes les séparations et bordures de panneaux |
| `color.borderStrong` | `#30343C` | Bordure forte | Survol, segments actifs, champs au survol |
| `color.text` | `#E6E8EC` | Texte principal | Titres, valeurs, libellés actifs |
| `color.textMuted` | `#8B929E` | Texte secondaire | Descriptions, aides, libellés de tableaux |
| `color.textFaint` | `#5E6673` | Métadonnées | Numéros de ligne, placeholders, hints discrets |
| `color.accent` | `#3B82F6` | Accent / actif | Indicateur de navigation, focus, switches, onglet actif, action primaire |
| `color.success` | `#22C55E` | OK / actif | Licence activée, risk `safe`, statut « Terminé », Admin |
| `color.warning` | `#F59E0B` | Avertissement | Risk `moderate`, redémarrage requis, mode démo |
| `color.danger` | `#EF4444` | Destructif / erreur | Risk `destructive`, échecs, actions destructives |
| `color.syntaxKey` | `#9DB4D6` | JSON — clés | Aperçu des policies |
| `color.syntaxString` | `#9CCFA9` | JSON — chaînes | Aperçu des policies |
| `color.syntaxLiteral` | `#D6B47A` | JSON — nombres/booléens | Aperçu des policies |

**Variantes fonctionnelles dérivées** (autorisées, dans la même famille) :

- Fond de bouton primaire : `#2563EB` (survol `#1D4FD7`, actif `#1E40AF`) pour garantir le contraste du texte blanc.
- Fond de bouton danger : `#DC2626` (survol `#B91C1C`).
- Teintes de texte sur fond sombre : vert lisible `#4ADE80` / `#86EFAC`, ambre `#FBBF24` / `#FCD34D`, rouge `#F87171` / `#FCA5A5`, bleu clair `#93C5FD`.
- Fonds translucides : `success/10`, `warning/[0.06]`, `danger/[0.07]`, `accent/[0.07]` — jamais de dégradé.

**Contraste** : texte principal sur `bg` ≈ 15:1 ; `textMuted` sur `surface` ≈ 5,7:1 ; ne pas utiliser `textFaint` pour du texte porteur d'information essentielle (métadonnées uniquement).

### 2.2 Typographie

| Rôle | Famille | Taille / interligne | Graisse | Cas d'usage |
| --- | --- | --- | --- | --- |
| Titre de page | Inter Variable | 20 / 26 px, tracking −0,015 em | 600 | `h1` de chaque écran |
| Titre de section / modale | Inter Variable | 14 / 20 px | 600 | Titre de dialogues |
| Titre de panneau | Inter Variable | 12,5 / 18 px | 500 | `PanelHeader` |
| Corps dense | Inter Variable | 13 / 19–20 px | 400–500 | Lignes, libellés de tweaks, formulaires |
| Petit texte | Inter Variable | 12 / 17–18 px | 400 | Descriptions, aides |
| Micro-texte | Inter Variable | 11 / 15–16 px | 400–500 | Métadonnées, hints, badges (10,5 px) |
| Label technique | Inter Variable | 10–10,5 px, uppercase, tracking 0,08–0,13 em | 500 | En-têtes de tableaux, titres de groupes de navigation |
| Mono standard | JetBrains Mono Variable | 11–11,5 / 17–18 px | 400 | Clés registre, IDs winget, commandes, logs |
| Mono valeur | JetBrains Mono Variable | 11,5–12 / 18 px | 400–500 | Build, hash, clés partielles, versions |
| Code JSON | JetBrains Mono Variable | 11,5 / 18 px | 400 | Aperçu des policies avec numéros de ligne |

- Les polices sont **embarquées** via `@fontsource-variable/inter` et `@fontsource-variable/jetbrains-mono` (aucune requête réseau au runtime).
- Fallbacks : `Inter, "Segoe UI", sans-serif` ; `"JetBrains Mono", "Cascadia Mono", Consolas, monospace`.
- Caractéristiques OpenType activées sur le corps : `"cv02", "cv03", "cv04", "cv11"`.

### 2.3 Espacement, rayons, bordures

| Token | Valeur | Usage |
| --- | --- | --- |
| Espace 1 / 2 / 3 / 4 / 5 / 6 / 8 | 4 / 8 / 12 / 16 / 20 / 24 / 32 px | Grille de 4 px ; padding de panneau 12–16 px ; gap de grille 16 px ; padding de page 24 px |
| `radius.sm` | 3 px | Badges, tags, segments |
| `radius.md` (défaut) | 4 px | Boutons, champs, panneaux, modales, toasts |
| `radius.lg` | 6 px | Icône de marque, grandes surfaces si besoin |
| Bordure | 1 px | Partout ; jamais de bordure 2 px sauf indicateur d'onglet actif (2 px en bas) et liseré gauche des toasts (2 px) |

### 2.4 Layout

| Token | Valeur | Détail |
| --- | --- | --- |
| Sidebar | 224 px fixe | Bordure droite 1 px, fond `bg`, ne défile pas (navigation scrollable si besoin) |
| Topbar | 46 px de haut | Bordure basse 1 px, fond `bg` |
| Marque (sidebar/topbar) | 46 px de haut | Alignée avec la topbar |
| Padding de page | 24 px (horizontal et vertical) | Les pages défilent dans leur propre conteneur (`overflow-y-auto`) |
| Contrôles | 28 px (sm) / 32 px (md) | Boutons, champs, switches dans une ligne de 28 px |
| Lignes de tableau | 36–40 px | Catalogue winget : 2 lignes de texte par ligne, padding vertical 7 px |
| Fenêtre | 1380 × 880 par défaut | Min 1120 × 720, redimensionnable, centrée, thème sombre |
| Grille de contenu | 12 colonnes, gap 16 px | Audit 7/5 ; Installer 8/4 ; Browsers 5/7 ; Comptes 7/5 ; Tweaks 7/5 |
| Scrollbars | 10 px, pouce `#2A2E36`, piste transparente | Fine, discrète, coins arrondis |

### 2.5 Effets & mouvement

- **Aucune ombre** (les modales sont séparées par un voile `bg-black/70`, sans flou).
- Transitions de couleur/fond : `120 ms` linéaire par défaut ; rotation du chevron 120 ms ; pas d'animations d'entrée.
- `animate-spin` réservé aux indicateurs de chargement ; `animate-pulse` réservé aux squelettes de chargement.
- Focus clavier : anneau 1 px `accent` avec offset 1–2 px sur le fond, jamais de halo épais.
- Désactivé : opacité 40 %, curseur interdit, aucun changement de couleur.

---

## 3. Bibliothèque de composants

| Composant | Fichier | Spécification |
| --- | --- | --- |
| **Button** | `src/components/ui.tsx` | Variantes `primary` (bleu), `secondary` (surface + bordure), `ghost`, `subtle`, `danger` (rouge), `danger-outline`. Tailles `sm` (28 px) / `md` (32 px). Icône 13–14 px à gauche, spinner de chargement remplace l'icône. |
| **IconButton** | idem | 28/32 px carré, icône 14–15 px, `aria-label` + `title` obligatoires. |
| **Badge** | idem | 20 px de haut, bordure + fond teinté, texte 10,5 px uppercase, point optionnel, mode mono. Tons : neutral, success, warning, danger, accent, muted. |
| **RiskBadge** | idem | `RiskBadge` = Badge avec ton et libellé : `SAFE` (vert), `MODÉRÉ` (ambre), `DESTRUCTIF` (rouge), point + mono. Toujours présent sur les tweaks, entrées de rollback et packages Appx. |
| **Panel / PanelHeader** | idem | Panneau `surface` + bordure `border` + rayon 4 px. En-tête 40 px : icône 14 px, titre 12,5 px medium, méta 11 px muted, actions à droite. |
| **Switch** | idem | Piste 32 × 18 px, pouce 12 px ; actif = bordure `accent/60`, fond `accent/25`, pouce `accent` translaté de 14 px. Utilisé pour Dry-Run, options de policies, extensions. |
| **Checkbox / CheckboxIndicator** | idem | Carré 16 px, rayon 3 px ; coché = fond `accent` + coche blanche ; indéterminé = tiret blanc (en-tête de catalogue). |
| **Input** | idem | 32 px, fond `inset`, bordure `border`, focus `accent/70` + ring 1 px `accent/25`. Erreur : texte rouge 11 px sous le champ. |
| **Segmented** | idem | Conteneur `inset` bordé, segments 24/28 px, actif `raised` + bordure forte. Utilisé pour les filtres de risque et les catégories. |
| **ProgressBar** | idem | 6 px de haut, piste `#22252B`, remplissage accent / success / warning / danger. |
| **Skeleton / EmptyState / Spinner** | idem | Squelettes sans animation élaborée ; états vides centrés avec icône 20 px, titre 13 px, description 12 px max 360 px, action éventuelle. |
| **Sidebar** | `src/components/Sidebar.tsx` | Marque + version, 3 groupes (`POSTE`, `DÉPLOIEMENT`, `SYSTÈME`), item actif : fond `#171B22`, barre gauche 2 px `accent`, icône `accent`. Pied : hôte, droits, OS, badge mode démo. |
| **Topbar** | `src/components/Topbar.tsx` | Fil `HÔTE / Titre`, bouton `Relancer en Admin` si Standard, badge `Admin`/`Standard`, toggle `Dry-Run`, menu `Export Report` (HTML / Markdown). |
| **ConfirmDialog** | `src/components/Dialogs.tsx` | Modale 660 px max : titre + icône (bleu ou rouge), description, liste de détails, bloc « Commandes prévues » (console, max 224 px, scroll), option point de restauration, champ de saisie `CONFIRMER` si destructif, rappel « Dry-Run désactivé », boutons Annuler / Confirmer. Se ferme immédiatement au clic ; l'opération longue continue (logs/toasts). |
| **ResultDialog** | idem | Modale 740 px max : badge `DRY-RUN · AUCUNE MODIFICATION` / `OPÉRATION TERMINÉE` / `ÉCHEC`, message, résultat du point de restauration, détails, « Commandes exactes », chemin de fichier généré. |
| **Toasts** | idem | Empilés en bas à droite (370 px), bordure gauche 2 px colorée, icône 15 px, titre 12 px, message 11,5 px, chemin mono 10,5 px, fermeture, auto-dismiss 5,5 s (9 s pour les erreurs). |
| **JsonPreview** | `src/components/JsonPreview.tsx` | Numéros de ligne 10 px (`#454C57`), coloration syntaxique sobre, défilement horizontal, texte sélectionnable. |
| **PageHeader** | `src/components/PageHeader.tsx` | Titre 20 px + sous-titre 12 px max 760 px + actions à droite. |

### Anatomie d'une ligne de tweak

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│ [SAFE]  EXPLORATEUR  [Admin]                         [ ▶ Appliquer ]        │
│ Afficher les extensions de fichiers                                         │
│ Rend visibles les extensions (.exe, .pdf, .docx…) dans l'Explorateur…        │
│ ⌄ Détails apply / revert · 1 valeur(s)                                      │
├─ (déplié) ──────────────────────────────────────────────────────────────────┤
│ ⓘ note éventuelle                                                           │
│ ● APPLY    reg.exe add "HKCU\…\Advanced" /v "HideFileExt" /t REG_DWORD …    │
│ ● REVERT   reg.exe add "HKCU\…\Advanced" /v "HideFileExt" /t REG_DWORD …    │
└──────────────────────────────────────────────────────────────────────────────┘
```

- Badge de risque en premier ; catégorie en micro-texte ; cadenas « Admin » si `requiresAdmin`.
- Bouton à droite : `Appliquer` (ou `Aperçu` en Dry-Run), `Admin requis` verrouillé si Standard hors Dry-Run, ou chip verte `✓ Appliqué` (non cliquable).
- Un tweak destructif affiche sa note d'avertissement en rouge clair directement dans la ligne.

---

## 4. Structure des écrans principaux

Tous les écrans partagent : **Sidebar 224 px** + **Topbar 46 px** + zone de contenu avec padding 24 px. Les maquettes Figma doivent être créées en **1380 × 880** (desktop) sur fond `#0C0D0F`.

### 4.1 Audit — `Audit du poste`

1. **PageHeader** : titre « Audit du poste », sous-titre « Inventaire matériel, système et licences — lecture seule… », bouton `Actualiser`.
2. **Bandeau de synthèse** (une seule boîte bordée, 5 cellules égales séparées par des filets 1 px) :
   - `POSTE` : hôte + « Windows 11 Pro · build 26200.7462 »
   - `PROCESSEUR` : « 8 cœurs · 16 threads » + nom CPU tronqué
   - `MÉMOIRE` : « 32 Go » + « 6000 MT/s DDR5 · 2 module(s) »
   - `STOCKAGE` : « 1,6 To libres » + « sur 2,75 To · 58 % libre »
   - `LICENCE WINDOWS` : statut coloré + « Retail · clé •••••-8F4K2 »
3. **Grille 12 colonnes** :
   - **Matériel (7 col.)** : lignes icône 28 px + libellé micro + valeur : Processeur, Mémoire (modules en mono), Cartes graphiques, puis tableau Disques (colonnes Lecteur 40 px / Volume flexible / Libre 82 px / Total 82 px / Occupation 128 px avec barre + % utilisé + système de fichiers).
   - **Système & mise à jour (5 col.)** : 8 paires libellé/valeur (Édition, Version, Build mono, Architecture, Hôte mono, Démarré depuis, Installé le, Modèle) + bloc Windows Update (icône d'état 16 px, statut, service/démarrage mono, dernier correctif, badge « Redémarrage requis »).
4. **Licences (pleine largeur)** : deux colonnes séparées par un filet vertical.
   - Windows : icône clé, nom, badge statut, encart Canal / Clé partielle mono / `LicenseStatus = n`, nom du produit SPP en mono discret.
   - Office : icône bouclier, badge, tags produits Click-to-Run mono, version · plateforme, cartes de licences SPP (nom, badge, canal, clé partielle) ou message explicite pour Microsoft 365.
5. **Pied discret** : date du dernier audit à gauche, « Lecture seule · aucune donnée envoyée » en mono à droite.
6. **États** : squelette (bandeau + 2 panneaux) pendant le premier chargement ; état vide avec bouton « Relancer l'audit » en cas d'échec ; bandeau d'avertissement ambre si un rafraîchissement échoue alors que des données existent.

### 4.2 Raccourcis — `Raccourcis système`

1. **PageHeader** : titre + sous-titre expliquant que seul `DragFullWindows` modifie le système.
2. **Panneau DragFullWindows** (pleine largeur, ~84 px) : icône 36 px, titre + badge `Activé`/`Désactivé`, description, chemins mono (`HKCU\Control Panel\Desktop`, `DragFullWindows = "1"`), rappel `APPLY = 1` / `REVERT = 0`, bouton à droite `Revenir (0)` (si activé) ou `Appliquer (1)` (si désactivé, variante primaire).
3. **Groupes de raccourcis** (titre de groupe micro uppercase, grille 2 colonnes, cartes 64–88 px) :
   - `AFFICHAGE & ALIMENTATION` : Performances visuelles (avec note sur l'option « Afficher le contenu des fenêtres pendant le déplacement »), Options d'alimentation.
   - `MATÉRIEL & RÉSEAU` : Connexions réseau, Son, Gestion des disques.
   - `SYSTÈME & COMPTES` : Programmes et fonctionnalités, Services, Gestionnaire des tâches, Utilisateurs et groupes locaux, Comptes d'utilisateurs (netplwiz), Planificateur de tâches, Éditeur de registre.
   - Chaque carte : icône 28 px dans un carré bordé, titre 13 px, description 12 px, note éventuelle avec puce accent, commande cible en mono 11 px, icône `ExternalLink` 13 px à droite.
4. **Pied de page** : note sur `cmd.exe /C start` et l'absence de suivi des actions effectuées dans les applets.

### 4.3 Installer — `Installer des applications`

1. **PageHeader** : titre + bouton `Exporter JSON` (désactivé si sélection vide).
2. **Colonne gauche (8 col., hauteur figée)** :
   - **Catalogue** (panneau flexible) : barre de recherche 32 px avec icône, compteur `n / 40` mono, filtres par catégorie en chips (Tous 40, Navigateurs 6, Développement 10, Utilitaires 12, Média 6, Bureautique 6). En-tête de tableau 32 px sur `inset` : case à cocher « tout sélectionner (résultats affichés) », Application (nom + point vert si recommandé + description), Éditeur, ID winget mono, Catégorie. Lignes 48–50 px, sélection = fond `accent/[0.07]` + case bleue.
   - **Console winget** (panneau fixe 192 px) : en-tête 32 px (icône Terminal, titre, badge d'état `Prêt` / `En cours` / `Terminé` / `Échec`, bouton `Effacer`), corps `#0A0B0D` en JetBrains Mono 11,5 px : horodatage `HH:mm:ss` discret, préfixe (`$` aperçu, `›` statut, `!` erreur, `#` en-tête), sortie réelle colorée (stdout gris clair, stderr rouge, statut bleu). Placeholder : commande type `winget install …`.
3. **Colonne droite (4 col., 2 panneaux)** :
   - **Profils** : 3 cartes (Clean Base 7 apps, Office Pro 12 apps, Gaming & Sim 10 apps) : nom, badge nombre d'apps, description, chemin mono `config/profiles/<id>.json`, bouton `Charger` (ou `Recharger` si actif, bordure accent).
   - **Sélection** (panneau flexible) : en-tête avec compteur mono et action `Vider`, liste compacte des apps sélectionnées (nom + ID mono, retrait au survol), bouton primaire pleine largeur `Installer la sélection` (ou `Aperçu Dry-Run`), texte d'aide sur le mode silencieux.

### 4.4 Navigateurs — `Navigateurs & policies`

1. **PageHeader** : titre + sous-titre « Policies officielles… Aucun profil utilisateur n'est copié. »
2. **Barre d'action et de sauvegarde** (pleine largeur, ~72 px) : icône d'historique 28 px, titre d'état (`Aucune sauvegarde active` / `Sauvegarde disponible pour Revert` / `Lecture de la sauvegarde…`), description (date de sauvegarde, nombre de valeurs, mode Dry-Run ou policies officielles), message ambre « Admin requis… » si Standard hors Dry-Run, puis boutons à droite `Revert` (outline rouge, désactivé sans sauvegarde) et `Appliquer les policies` (primaire, ou `Aperçu Dry-Run`).
3. **Grille 12 colonnes** :
   - **Colonne réglages (5 col.)** : panneaux empilés :
     - `Cibles` (4 / 4) : 4 lignes à cocher (Mozilla Firefox + `distribution\policies.json`, Google Chrome + clé, Brave + clé, Microsoft Edge + clé).
     - `Confidentialité & suggestions` : deux lignes avec titre, description technique et Switch (Télémétrie & études ; Suggestions & contenus sponsorisés).
     - `Extensions forcées` (2 / 2) : uBlock Origin, Bitwarden — badge `Force install` / `Inactive`, description, IDs Firefox et Chromium en mono, Switch.
   - **Colonne aperçu (7 col., hauteur 620 px max, min 460 px)** : en-tête 40 px avec titre + onglets `Firefox · policies.json` / `Chromium · registre` (actif = `raised` + bordure forte) + spinner discret ; barre de chemin 32 px (chemin complet mono à gauche, `JSON · n lignes` à droite) ; `JsonPreview` sur fond console ; pied 36 px avec icône Info et résumé (`Cibles : … · Extensions : … · Télémétrie désactivée · Suggestions désactivées`).
4. **États** : « Aucune cible sélectionnée » si aucune cible ; « Aperçu indisponible » en cas d'erreur de validation ; squelettes implicites au premier chargement (spinner).

### 4.5 Comptes & licences — `Comptes & licences`

1. **PageHeader** : titre, sous-titre, bouton `Actualiser`.
2. **Grille 12 colonnes** :
   - **Colonne gauche (7 col.)** :
     - **Comptes locaux** : en-tête avec compteur ; tableau 4 colonnes (Compte : avatar initiales 28 px + nom + nom complet/description ; Statut : badge Actif/Désactivé avec point ; Groupe : badge Admin bleu ou Standard neutre ; Dernière ouverture en mono). Lignes 48 px.
     - **Créer un compte local** (`New-LocalUser`) : formulaire en 2 rangées de 2 champs (Nom d'utilisateur / Nom complet optionnel ; Mot de passe / Confirmation), aide et erreurs sous les champs ; sélecteur de rôle en 2 cartes radio (Standard / Administrateur avec SID `S-1-5-32-544`) ; encart d'erreur rouge ; pied avec note de sécurité et bouton `Créer le compte` (ou `Aperçu Dry-Run`, ou verrouillé « Admin requis »).
   - **Colonne droite (5 col.)** :
     - **Licences détectées** (`SPP · Office`) : bloc Windows (icône moniteur 32 px, badge Activé, encart Canal / Clé partielle / `LicenseStatus = n`, nom du produit SPP) ; séparateur ; bloc Microsoft Office (icône bouclier, badge, tags produits et version, cartes de licences SPP).
     - **Contexte du poste** : lignes Hôte, Utilisateur courant, Droits (badge), Mode (Dry-Run actif / Exécution réelle), Version WinOps, puis bloc « Dossier de données » en mono.

### 4.6 Tweaks & debloat — `Tweaks & debloat`

1. **PageHeader** : titre + sous-titre + bouton `Actualiser`.
2. **Bandeau de synthèse** (4 cellules) : `TWEAKS REGISTRE` 14, `SAFE` 7 (vert), `MODÉRÉS` 6 (ambre), `DESTRUCTIF` 1 (rouge), chacune avec un hint court.
3. **Grille 12 colonnes** :
   - **Panneau principal (7 col.)** : onglets soulignés `Tweaks registre 14` / `Debloat Appx 20`.
     - *Onglet Tweaks* : barre de filtres par risque (Tous 14, Safe 7, Modérés 6, Destructif 1) + compteur `n / 14` ; liste de lignes de tweak (voir anatomie ci-dessus).
     - *Onglet Debloat* : bandeau ambre « Allowlist explicite… aucun wildcard… non réversible automatiquement » ; barre d'actions `Recommandés (n)` / `Vider` ; lignes de packages (case à cocher, label, RiskBadge, badge Recommandé, description, `packageFamily` mono) ; pied avec compteur de sélection et bouton `Retirer la sélection (n)` (rouge hors Dry-Run, `Aperçu Dry-Run` en Dry-Run).
   - **Journal de rollback (5 col., sticky)** : panneau max `calc(100vh − 110 px)` ; en-tête avec compteur « n actifs · n restaurables » ; liste des entrées les plus récentes en premier : badge de risque, type (`Tweak` / `Raccourci` / `Appx`), badge `Appliqué` / `Restauré` / `Non réversible`, libellé, horodatage mono (+ date de restauration), encart mono des changements `Nom  ancienne → nouvelle`, note si active, bouton `Restaurer` pour les entrées réversibles actives ; état vide explicite ; pied avec chemin du fichier et bouton `Tout restaurer (n)`.
4. **Note de bas de page** : rappel sur `revert` déclaratif vs état exact capturé.

---

## 5. Ordre de superposition

1. Fond de page (`bg`).
2. Panneaux et tableaux (`surface`, `inset`, `console`).
3. Topbar / menus déroulants (`z-40`).
4. Modales (`z-50`) avec voile `black/70`.
5. Toasts (`z-[70]`).

---

## 6. Accessibilité & clavier

- Tous les contrôles sont des `<button>` ou des éléments avec `role` (`switch`, `checkbox`, `tab`, `radio`, `dialog`, `menuitem`) et attributs `aria-*` (`aria-checked`, `aria-selected`, `aria-expanded`, `aria-modal`, `aria-current`, `aria-label`).
- Navigation clavier : Tab/Shift+Tab, Espace/Entrée sur les lignes de catalogue et packages Appx, Échap ferme les modales et le menu d'export, clic extérieur ferme modales et menu.
- Focus visible : anneau 1 px accent, offset 1–2 px, sur tous les fonds.
- Cibles tactiles ≥ 28 px ; textes jamais inférieurs à 10 px (micro-labels uniquement).
- Le texte des commandes, logs et JSON est sélectionnable (`user-select: text`), le reste de l'UI reste stable.

---

## 7. Importer dans Figma

Le fichier cible existe : [WinOps — Design System & Screens](https://www.figma.com/design/x3glhgrdi0vGYmoHkD7i8j) (créé le 23/12/2026, vide suite au quota MCP Starter).

### Option A — Via le plugin Tokens Studio (rapide)

1. Ouvrir le fichier Figma, installer **Tokens Studio for Figma** (gratuit) ou tout plugin compatible W3C Design Tokens.
2. Importer `design/tokens.json` : les collections `color`, `typography`, `space`, `radius`, `layout`, `border` sont créées.
3. Appliquer les tokens aux variables Figma (modes : sombre uniquement), puis créer les styles de texte `Inter/…` et `JetBrains Mono/…` selon le tableau § 2.2.

### Option B — Variables Figma manuelles

1. Créer une collection `WinOps / Thème sombre` avec les 14 couleurs du § 2.1, portées explicites (FRAME_FILL/SHAPE_FILL pour les fonds, TEXT_FILL pour les textes, STROKE_COLOR pour les bordures).
2. Créer les styles de texte : `Titre/Page 20`, `Titre/Section 14`, `Titre/Panneau 12.5`, `Corps/13`, `Petit/12`, `Micro/11`, `Label/10.5`, `Mono/11`, `Mono/12`, `Code/11.5`.
3. Aucun style d'effet (pas d'ombre, pas de blur).

### Pages et cadres à créer

| Page Figma | Contenu |
| --- | --- |
| `00 · Foundations` | Palette (pastilles + noms + hex), échelle typographique, espacements 4/8/12/16/24, rayons, états de boutons, badges, switches, cases, champs, tableau, toast. |
| `01 · Audit` | Frame 1380 × 880 nommée `Audit / Desktop` reprenant § 4.1. |
| `02 · Raccourcis` | Frame `Raccourcis / Desktop` (§ 4.2). |
| `03 · Installer` | Frame `Installer / Desktop` (§ 4.3), avec un état « sélection vide » et un état « installation en cours ». |
| `04 · Navigateurs` | Frame `Navigateurs / Desktop` (§ 4.4), onglet Firefox actif. |
| `05 · Comptes` | Frame `Comptes & licences / Desktop` (§ 4.5). |
| `06 · Tweaks` | Frame `Tweaks / Desktop` (§ 4.6), onglet Tweaks + une variante onglet Debloat. |
| `07 · Overlays` | `ConfirmDialog` (avec et sans saisie `CONFIRMER`), `ResultDialog` Dry-Run, toasts, boîte de sélection d'export. |

### Composants à créer (bibliothèque)

- `Button` (variantes Primary / Secondary / Ghost / Subtle / Danger / Danger outline × tailles Sm / Md × états Default / Hover / Focus / Disabled / Loading).
- `NavItem` (Default / Hover / Active).
- `Badge` (Neutral / Success / Warning / Danger / Accent) + `RiskBadge` (Safe / Modéré / Destructif).
- `Field` (Default / Focus / Error / Disabled), `Switch` (On / Off / Disabled), `Checkbox` (Off / On / Indeterminate / Disabled).
- `PanelHeader`, `SummaryCell`, `TableRow`, `ProfileCard`, `TweakRow` (collapsed / expanded / applied / locked), `RollbackEntry` (active reversible / restored / non-reversible), `PolicyPane`, `Console`.
- `Toast` (Info / Success / Warning / Error), `Modal/Confirm`, `Modal/Result`.

### Vérifications avant passation

- [ ] Fenêtre 1380 × 880, sidebar 224 px, topbar 46 px, padding 24 px.
- [ ] Aucun dégradé, aucune ombre, aucun emoji, aucun texte marketing.
- [ ] Toutes les valeurs techniques en JetBrains Mono.
- [ ] Badges de risque et boutons Dry-Run visibles sur les écrans concernés.
- [ ] Contrastes texte principal / secondaire conformes (§ 2.1).
- [ ] Une fois le quota MCP Figma disponible (ou le fichier édité manuellement), publier les variables et composants dans la bibliothèque de l'équipe.

---

## 8. Correspondance design → code

| Token / composant | Implémentation |
| --- | --- |
| Couleurs | `tailwind.config.js → theme.extend.colors` |
| Typographie | `tailwind.config.js → theme.extend.fontSize / fontFamily`, polices dans `src/main.tsx` |
| Rayons | `tailwind.config.js → theme.extend.borderRadius` |
| Styles globaux, scrollbars, sélection | `src/index.css` |
| Composants | `src/components/ui.tsx`, `Dialogs.tsx`, `JsonPreview.tsx`, `Sidebar.tsx`, `Topbar.tsx`, `PageHeader.tsx` |
| Écrans | `src/pages/Audit.tsx`, `Shortcuts.tsx`, `Installer.tsx`, `Browsers.tsx`, `UsersLicenses.tsx`, `Tweaks.tsx` |
| Captures de référence | `docs/screenshots/*.png` (backend démo) |
