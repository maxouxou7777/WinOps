# WinOps

![Version](https://img.shields.io/badge/version-0.1.0-3B82F6?style=flat-square)
![Tauri](https://img.shields.io/badge/Tauri-2.x-14161A?style=flat-square&logo=tauri)
![Rust](https://img.shields.io/badge/Rust-2021-B7410E?style=flat-square&logo=rust)
![React](https://img.shields.io/badge/React-18-3B82F6?style=flat-square&logo=react)
![License](https://img.shields.io/badge/license-MIT-22C55E?style=flat-square)

**Utilitaire tout-en-un Windows 10/11** : audit matériel et licences, accès rapides aux applets système, installation d'applications par profils `winget`, policies navigateurs, comptes locaux et tweaks registre avec **Dry-Run**, **point de restauration optionnel** et **rollback**.

Application desktop portable (Tauri v2 + Rust + React/TypeScript/Tailwind), sans installeur obligatoire, utilisable en local ou via un launcher PowerShell distant :

```powershell
irm https://raw.githubusercontent.com/<USER>/winops/main/scripts/bootstrap.ps1 | iex
```

> Remplacez `<USER>` par votre compte GitHub (ou définissez `$env:WINOPS_REPO = 'compte/winops'` avant la commande). Le script `bootstrap.ps1` télécharge la dernière Release, **vérifie impérativement le SHA-256** de l'exécutable, refuse de l'exécuter en cas de différence, puis le lance avec élévation UAC.

---

## Sommaire

- [Aperçu](#aperçu)
- [Fonctionnalités](#fonctionnalités)
- [Démarrage rapide](#démarrage-rapide)
- [SmartScreen et exécutable non signé](#smartscreen-et-exécutable-non-signé)
- [Sécurité, Dry-Run et rollback](#sécurité-dry-run-et-rollback)
- [Profils JSON](#profils-json)
- [Configuration déclarative](#configuration-déclarative)
- [Scripts PowerShell autonomes](#scripts-powershell-autonomes)
- [Développement](#développement)
- [Release GitHub](#release-github)
- [Architecture du dépôt](#architecture-du-dépôt)
- [Limites connues v0.1](#limites-connues-v01)
- [Design](#design)
- [Licence](#licence)

---

## Aperçu

WinOps est pensé comme un outil d'atelier : dense, lisible, sombre et mate, sans emojis ni effets décoratifs. Toutes les valeurs techniques (clés registre, IDs `winget`, versions, hashes, commandes, logs) sont affichées en police monospace. Les captures ci-dessous sont prises en **mode démo** (backend simulé dans le navigateur, sans effet sur le système).

| Audit du poste | Raccourcis système |
| --- | --- |
| ![Audit](docs/screenshots/audit.png) | ![Raccourcis](docs/screenshots/shortcuts.png) |

| Installer (winget) | Navigateurs & policies |
| --- | --- |
| ![Installer](docs/screenshots/installer-running.png) | ![Navigateurs](docs/screenshots/browsers.png) |

| Comptes & licences | Tweaks & debloat |
| --- | --- |
| ![Comptes et licences](docs/screenshots/users-licenses.png) | ![Tweaks](docs/screenshots/tweaks.png) |

| Dry-Run (aperçu exact) | Confirmation avant exécution réelle |
| --- | --- |
| ![Dry-Run](docs/screenshots/dry-run.png) | ![Confirmation](docs/screenshots/confirm.png) |

---

## Fonctionnalités

### Audit du poste — `src/pages/Audit.tsx`

- **Matériel** : CPU (cœurs, threads, fréquence max), RAM (total, vitesse, type, modules), GPU + version/date du driver, disques logiques (libre, total, occupation, système de fichiers).
- **Système** : édition, version, build complet (UBR), architecture, nom d'hôte, uptime, date d'installation, modèle, état Windows Update (service, démarrage, dernier correctif, redémarrage en attente, policy `NoAutoUpdate`).
- **Licences** : Windows via `SoftwareLicensingProduct` (statut, canal Retail/OEM/Volume, clé partielle), détection Office Click-to-Run + licences SPP.
- **Export** : rapport **HTML autonome** (imprimable) ou **Markdown** depuis le bouton `Export Report` de la barre supérieure. Les fichiers sont écrits dans `Documents\WinOps\Reports\`.
- Audit en lecture seule, lancé automatiquement à l'ouverture de l'application.

### Raccourcis système — `src/pages/Shortcuts.tsx`

- Applets natives : Performances visuelles (`SystemPropertiesPerformance.exe`), Options d'alimentation (`powercfg.cpl`), Réseau (`ncpa.cpl`), Son (`mmsys.cpl`), Gestion des disques (`diskmgmt.msc`), Programmes (`appwiz.cpl`), Services (`services.msc`), Gestionnaire des tâches (`taskmgr.exe`), Utilisateurs locaux (`lusrmgr.msc`), Comptes (`netplwiz.exe`), Planificateur de tâches (`taskschd.msc`), Éditeur de registre (`regedit.exe`).
- Note directe sur l'option *« Afficher le contenu des fenêtres pendant le déplacement »* et **toggle `DragFullWindows`** (`HKCU\Control Panel\Desktop`) avec boutons `Appliquer (1)` / `Revenir (0)`, Dry-Run, confirmation et rollback.

### Installer — `src/pages/Installer.tsx`

- Catalogue `winget` déclaratif de 40 applications, catégories `Browsers`, `Dev`, `Utils`, `Media`, `Office`, recherche plein texte, filtre par catégorie, sélection multiple.
- Profils prêts à l'emploi : `clean-base`, `office-pro`, `gaming-sim`.
- Export de la sélection en JSON dans `Documents\WinOps\Exports\`.
- Console monospace en temps réel : chaque commande exécutée est
  `winget install --id <Package.Id> --exact --silent --accept-package-agreements --accept-source-agreements --disable-interactivity`, suivie de la sortie `stdout`/`stderr` package par package.
- Un échec n'interrompt pas les packages suivants ; le bilan final indique installés / déjà présents / échecs.

### Navigateurs & policies — `src/pages/Browsers.tsx`

- Génération et application des **policies officielles** :
  - **Firefox** : `C:\Program Files\Mozilla Firefox\distribution\policies.json` (`DisableTelemetry`, `DisableFirefoxStudies`, `DisablePocket`, `SearchSuggestEnabled`, `UserMessaging`, `FirefoxHome`, `ExtensionSettings`).
  - **Chromium** (Chrome, Brave, Edge) : clés `HKLM\SOFTWARE\Policies\...` (`MetricsReportingEnabled`, `UrlKeyedAnonymizedDataCollectionEnabled`, `SearchSuggestEnabled`, `ExtensionInstallForcelist`).
- Extensions forcées depuis les stores officiels : **uBlock Origin** et **Bitwarden** (IDs et URL déclarés dans `config/browsers.json`).
- Aperçu JSON coloré avec numéros de ligne et onglets Firefox / Chromium avant écriture.
- **Aucun profil utilisateur n'est copié.** Sauvegarde automatique de l'état existant (`browser-policy-backup.json`) avant écriture, bouton **Revert** pour restaurer fichier et clés.
- La navigation sécurisée des navigateurs n'est pas désactivée.

### Comptes & licences — `src/pages/UsersLicenses.tsx`

- Liste des comptes locaux (`Get-LocalUser`), statut actif/désactivé, appartenance au groupe Administrateurs (SID `S-1-5-32-544`), dernière ouverture de session.
- Formulaire de création de compte local (`New-LocalUser`) : nom d'utilisateur, nom complet optionnel, mot de passe (8 caractères minimum), rôle Standard ou Administrateur. Le mot de passe est transmis par la variable d'environnement `WINOPS_NEW_USER_PASSWORD`, jamais en argument de commande. Si l'ajout au groupe Administrateurs échoue, le compte créé est supprimé.
- Résumé des licences Windows et Office, contexte du poste (hôte, utilisateur, droits, mode, dossier de données).

### Tweaks & debloat — `src/pages/Tweaks.tsx`

- 14 tweaks registre classés par risque (`safe`, `moderate`, `destructive`) avec commandes `apply` et `revert` visibles, indicateur « Appliqué » lu dans le registre, note et prérequis Admin.
- **Debloat Appx sur allowlist explicite** : 20 packages listés dans `config/tweaks.json`. Aucune suppression générique ou aveugle ; un package hors allowlist est refusé côté backend et côté script.
- **Rollback automatique** : avant chaque tweak (et chaque changement `DragFullWindows`), les valeurs d'origine sont capturées puis écrites dans `rollback-log.json` **avant** toute modification. Le rollback restaure l'état exact, y compris l'absence de valeur. Les suppressions Appx sont journalisées mais marquées non réversibles automatiquement.

---

## Démarrage rapide

### Option A — Release GitHub (recommandé)

1. Téléchargez depuis la dernière Release :
   - `winops-windows-x64.exe`
   - `SHA256SUMS.txt`
2. Vérifiez le hash avant exécution :

```powershell
(Get-FileHash .\winops-windows-x64.exe -Algorithm SHA256).Hash.ToLower()
Get-Content .\SHA256SUMS.txt
```

3. Lancez `winops-windows-x64.exe`. Pour les actions HKLM / Program Files, cliquez sur **Relancer en Admin** dans la barre supérieure (ou clic droit → *Exécuter en tant qu'administrateur*).

### Option B — One-liner distant

```powershell
# Compte GitHub qui héberge le dépôt (ou modifiez $Repo dans scripts/bootstrap.ps1)
$env:WINOPS_REPO = 'votre-compte/winops'
irm https://raw.githubusercontent.com/<USER>/winops/main/scripts/bootstrap.ps1 | iex
```

Pour épingler une version :

```powershell
$env:WINOPS_REPO = 'votre-compte/winops'
$env:WINOPS_VERSION = 'v0.1.0'   # ou 'v0.1.0' via -Version
irm https://raw.githubusercontent.com/<USER>/winops/main/scripts/bootstrap.ps1 | iex
```

Le launcher `scripts/bootstrap.ps1` :

1. résout la Release (`/releases/latest` via l'API GitHub, repli sur `/releases/latest/download/` en cas d'API indisponible ou de limite de débit) ;
2. télécharge `winops-windows-x64.exe` et `SHA256SUMS.txt` dans `%LOCALAPPDATA%\Programs\WinOps` sous forme de fichiers `.download` ;
3. lit l'empreinte SHA-256 correspondant à `winops-windows-x64.exe` et calcule celle du binaire téléchargé ;
4. **bloque et supprime le binaire en cas de mismatch** — aucune exécution n'a lieu avant la vérification ;
5. remplace le binaire installé, revérifie le hash final, retire la marque de zone (`Unblock-File`) puis lance WinOps avec `Start-Process -Verb RunAs` (invite UAC).

Paramètres disponibles quand le script est enregistré localement :

```powershell
.\scripts\bootstrap.ps1 -Repo "compte/winops" -Version "v0.1.0" -InstallDir "D:\Tools\WinOps" -NoLaunch
```

---

## SmartScreen et exécutable non signé

WinOps v0.1.0 est distribué **sans signature de code Authenticode** (un certificat EV est requis pour éviter l'avertissement). Au premier lancement, Windows peut afficher :

> « Windows a protégé votre ordinateur » — *SmartScreen a empêché le démarrage d'une application non reconnue.*

Pour continuer après avoir **vérifié le SHA-256** :

1. cliquez sur **Informations complémentaires** ;
2. vérifiez l'éditeur / le nom du fichier ;
3. cliquez sur **Exécuter quand même**.

Le launcher `bootstrap.ps1` vérifie déjà le hash avant de lancer le binaire et retire la marque de zone uniquement après cette vérification. Ne désactivez jamais SmartScreen globalement et n'exécutez jamais un binaire dont le hash ne correspond pas à `SHA256SUMS.txt`.

---

## Sécurité, Dry-Run et rollback

| Mécanisme | Comportement |
| --- | --- |
| **Badge Admin / Standard** | Détection des droits élevés au démarrage (jeton Windows). Si Standard, un bouton **Relancer en Admin** apparaît dans la topbar. |
| **Dry-Run** | Toggle global dans la topbar. Toutes les actions de modification (tweaks, DragFullWindows, winget, policies, debloat Appx, création de compte, relance Admin) appellent le backend en mode aperçu et affichent les **commandes exactes** dans une boîte de résultat, sans écriture. |
| **Confirmation** | Hors Dry-Run, une boîte de confirmation rappelle l'action, les commandes prévues, et propose un **point de restauration système optionnel** (`Checkpoint-Computer`) lorsque l'action le justifie et que le processus est Admin. |
| **Point de restauration** | S'il est demandé et échoue (Protection du système désactivée, limite Windows d'un point par 24 h, etc.), l'opération est **annulée** et le message d'erreur est affiché. |
| **Risque destructif** | Les tweaks `destructive`, le retrait Appx et le Revert de policies demandent une confirmation supplémentaire (saisie de `CONFIRMER` pour les tweaks destructifs et le debloat). |
| **Rollback registre** | `rollback-log.json` est écrit avant l'application. Chaque entrée contient hive, clé, nom, existence, type, valeur d'origine, valeur appliquée et octets bruts. Le rollback restaure l'état exact. |
| **Sauvegarde policies** | `browser-policy-backup.json` conserve le contenu d'origine de `policies.json` et les valeurs de registre avant la première application. Le Revert restaure puis supprime la sauvegarde. |
| **Allowlist Appx** | Le backend valide chaque famille de packages contre `config/tweaks.json → appxAllowlist` avant d'appeler `debloat.ps1`, qui refait la vérification avec la même liste. |
| **Restauration Appx** | Non automatique : l'entrée reste dans le journal avec la mention « non réversible » et une consigne de réinstallation (Microsoft Store, winget, package offline). |
| **Bootstrap** | Vérification SHA-256 obligatoire avant toute exécution ; mismatch = échec + suppression du téléchargement. |

Emplacements des fichiers de données (backend Tauri, identifiant `app.winops.desktop`) :

- `%APPDATA%\app.winops.desktop\rollback-log.json`
- `%APPDATA%\app.winops.desktop\browser-policy-backup.json`
- `%APPDATA%\app.winops.desktop\scripts\` (copies embarquées de `audit.ps1` et `debloat.ps1`)
- `Documents\WinOps\Reports\` et `Documents\WinOps\Exports\`

Les scripts et le catalogue sont **embarqués dans le binaire** via `include_str!` ; modifier `config/` nécessite de reconstruire l'application.

---

## Profils JSON

Les profils sont des fichiers déclaratifs dans `config/profiles/`, chargés dans l'onglet **Installer** et appliqués à la sélection courante.

| Profil | Fichier | Applications | Usage |
| --- | --- | --- | --- |
| **Clean Base** | `config/profiles/clean-base.json` | 7 | Socle sain pour un poste neuf : Firefox, Thunderbird, 7-Zip, PowerToys, Bitwarden, VLC, LibreOffice. |
| **Office Pro** | `config/profiles/office-pro.json` | 12 | Poste bureautique : navigateurs, suites bureautiques, PDF, visio, notes, capture, archive, mots de passe, VLC. |
| **Gaming & Sim** | `config/profiles/gaming-sim.json` | 10 | Poste gaming/simulation : Discord, Steam, Epic Games, OBS, Spotify, VLC, 7-Zip, ShareX, PowerToys, Firefox. |

Format d'un profil :

```json
{
  "id": "clean-base",
  "name": "Clean Base",
  "description": "Socle sain pour un poste neuf…",
  "apps": ["Mozilla.Firefox", "7zip.7zip", "Microsoft.PowerToys"]
}
```

- `apps` contient des **IDs winget** présents dans `config/apps.json`. Le backend refuse tout ID hors catalogue et vérifie la cohérence des profils au démarrage.
- Pour ajouter un profil en v0.1 : créez `config/profiles/mon-profil.json`, ajoutez son `include_str!` et son entrée dans `load_config()` (`src-tauri/src/lib.rs`), puis reconstruisez.
- Le bouton **Exporter JSON** écrit la sélection courante dans `Documents\WinOps\Exports\<profil-ou-selection>.json` :

```json
{
  "schemaVersion": 1,
  "name": "office-pro",
  "exportedAt": "2026-12-23T10:15:00+01:00",
  "apps": ["Mozilla.Firefox", "Google.Chrome"]
}
```

---

## Configuration déclarative

### `config/apps.json`

Catalogue winget : `categories` (id, label, description) et `apps` (`id` = ID winget, `name`, `publisher`, `category`, `description`, `tags`, `recommended`). L'application est validée par les tests Rust (IDs uniques, apps des profils existantes).

### `config/tweaks.json`

- `tweaks[]` : `id`, `label`, `description`, `category`, `risk` (`safe` | `moderate` | `destructive`), `requiresAdmin`, `apply[]`, `revert[]`, `note`.
- Chaque opération registre : `hive` (`HKCU` ou `HKLM`), `key`, `name`, `type` (`REG_DWORD`, `REG_SZ`, `REG_EXPAND_SZ`, `REG_MULTI_SZ`, `REG_BINARY`), `value`.
- `appxAllowlist[]` : `packageFamily`, `label`, `description`, `risk`, `recommended`. C'est l'unique source des packages que le debloat peut retirer.

> `revert` documente les valeurs par défaut et sert de référence. Le rollback réel utilise l'état d'origine capturé dans `rollback-log.json` (plus sûr si la valeur n'existait pas ou avait été personnalisée).

### `config/browsers.json`

Définit les extensions forcées : `id`, `name`, `description`, `firefox { id, url }`, `chromium { id, updateUrl }`. Les policies générées sont construites à partir de cette liste et des options de l'écran Navigateurs.

---

## Scripts PowerShell autonomes

Compatible Windows PowerShell 5.1 (fichiers UTF-8 avec BOM). Les scripts sont aussi utilisés par le backend (copies embarquées).

```powershell
# Audit complet (JSON sur stdout)
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\modules\audit.ps1 -Mode audit

# Licences uniquement
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\modules\audit.ps1 -Mode licenses

# Debloat Appx sur allowlist (DryRun obligatoire pour un aperçu)
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\modules\debloat.ps1 `
  -PackageFamilies "Microsoft.BingNews_8wekyb3d8bbwe,Microsoft.ZuneVideo_8wekyb3d8bbwe" -DryRun

# Policies navigateurs : aperçu, application (Admin), revert
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\modules\browser_policies.ps1 -Action preview
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\modules\browser_policies.ps1 -Action apply -Targets "firefox,chrome,edge"
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\modules\browser_policies.ps1 -Action revert
```

- `debloat.ps1` charge l'allowlist depuis `config/tweaks.json` s'il n'y a pas de `-AllowedList` explicite ; sans allowlist disponible, il **échoue fermé** (refuse les packages).
- `browser_policies.ps1` utilise par défaut la sauvegarde `%LOCALAPPDATA%\WinOps\browser-policy-backup.json` (paramètre `-BackupPath`) ; l'application desktop utilise son propre dossier de données. `-KeepTelemetry` et `-KeepSuggestions` permettent de conserver ces options.
- `bootstrap.ps1` est le launcher de release décrit plus haut.

---

## Développement

### Prérequis

- Windows 10/11 x64
- Node.js ≥ 20 et npm
- Rust stable ≥ 1.77.2 (`rustup`)
- Outils de build Visual Studio (C++ Desktop) pour MSVC
- WebView2 Runtime (présent sur Windows 11 et Windows 10 récent ; sinon `tauri.conf.json` demande le bootstrapper WebView2)

### Commandes

```powershell
npm install            # dépendances frontend
npm run dev            # Vite sur http://127.0.0.1:1420 — bascule automatique en mode démo (mock)
npm run tauri dev      # application desktop complète avec backend Rust réel
npm run build          # tsc --noEmit + vite build
npm run tauri build -- --no-bundle   # binaire portable src-tauri/target/release/winops.exe
cd src-tauri; cargo test              # tests Rust (dont smoke test Windows lecture seule)
```

- **Mode démo** : quand le frontend tourne hors Tauri (navigateur), `src/lib/api.ts` bascule sur `src/lib/mock.ts` : audit, comptes, journal de rollback, policies et installations `winget` sont simulés et persistés dans `localStorage`. Un badge « Mode démo » l'indique clairement.
- **Backend Rust** : `src-tauri/src/lib.rs` expose les commandes Tauri, `models.rs` définit les contrats sérialisés camelCase, et chaque module (`audit`, `report`, `tweaks`, `winget`, `browsers`, `users`, `registry`, `platform`) implémente les opérations réelles.
- **Dry-Run** : le backend ne se contente pas de désactiver les boutons ; chaque commande de modification reçoit `dryRun` et retourne les commandes sans écrire.

---

## Release GitHub

Le workflow `.github/workflows/release.yml` se déclenche sur un tag `v*` ou manuellement (`workflow_dispatch` avec un tag). Il :

1. installe Node 22 et Rust stable, met en cache Cargo ;
2. exécute `npm ci`, `npm run build`, puis `npx tauri build --no-bundle` ;
3. copie `src-tauri/target/release/winops.exe` en `release-assets/winops-windows-x64.exe` ;
4. calcule le SHA-256 et écrit `release-assets/SHA256SUMS.txt` au format `<hash  winops-windows-x64.exe>` ;
5. publie la Release GitHub avec les deux fichiers (et un artefact de build).

Créer une release :

```powershell
git tag v0.1.0
git push origin v0.1.0
```

Le one-liner `bootstrap.ps1` pointe par défaut sur `YOUR_GITHUB_USER/winops` ; remplacez-le dans le script ou définissez `$env:WINOPS_REPO`.

---

## Architecture du dépôt

```text
winops/
├── .github/workflows/release.yml     # Build Windows x64 + SHA256SUMS + Release
├── config/
│   ├── apps.json                     # Catalogue winget (40 apps, 5 catégories)
│   ├── tweaks.json                   # 14 tweaks + allowlist Appx (20 packages)
│   ├── browsers.json                 # Extensions forcées Firefox / Chromium
│   └── profiles/{clean-base,office-pro,gaming-sim}.json
├── design/
│   ├── tokens.json                   # Tokens W3C (couleurs, typo, espacements, layout)
│   └── icon.svg                      # Source du logo / icône
├── docs/screenshots/                 # Captures réelles (mode démo)
├── scripts/
│   ├── bootstrap.ps1                 # Launcher distant : Release + SHA-256 + UAC
│   └── modules/{audit,debloat,browser_policies}.ps1
├── src-tauri/
│   ├── Cargo.toml, tauri.conf.json, build.rs, capabilities/default.json, icons/
│   └── src/
│       ├── lib.rs                    # Commandes Tauri, config embarquée, setup
│       ├── models.rs                 # Structures sérialisées
│       ├── platform.rs               # PowerShell, admin, scripts, point de restauration
│       ├── registry.rs               # Lecture/écriture/rollback registre Windows
│       ├── audit.rs, report.rs       # Audit, licences, rapports HTML/Markdown
│       ├── tweaks.rs                 # Tweaks, DragFullWindows, rollback, Appx, raccourcis
│       ├── winget.rs                 # Installations + événements temps réel
│       ├── browsers.rs               # Policies Firefox/Chromium + backup/revert
│       └── users.rs                  # Comptes locaux
├── src/
│   ├── App.tsx, main.tsx, index.css
│   ├── components/                   # Sidebar, Topbar, Dialogs, JsonPreview, ui
│   ├── pages/                        # Audit, Shortcuts, Installer, Browsers, UsersLicenses, Tweaks
│   ├── lib/                          # api, mock, types, format, navigation
│   └── state/app-context.tsx         # État global, toasts, confirmation, audit
├── DESIGN.md                         # Direction artistique, tokens, structure des écrans
├── README.md
├── LICENSE
├── package.json, vite.config.ts, tailwind.config.js, tsconfig.json
```

---

## Limites connues v0.1

- **Signature de code absente** : SmartScreen peut avertir au premier lancement (voir section dédiée).
- **Point de restauration** : dépend de la Protection du système activée et de la limite Windows d'un point toutes les 24 h ; en cas d'échec, l'action est annulée proprement.
- **Office** : la détection SPP ne voit pas les licences Microsoft 365 liées à un compte ; l'écran l'indique explicitement.
- **Appx** : le retrait n'est pas réversible automatiquement ; la réinstallation passe par le Store, winget ou un package offline.
- **winget** : les codes de sortie et la disponibilité des IDs dépendent de la version de `winget` et des sources configurées sur le poste ; un package déjà installé est compté comme « déjà présent ».
- **Policies Chromium** : certaines policies peuvent être ignorées par des versions anciennes ou des builds modifiés ; les clés sont posées sous `HKLM\SOFTWARE\Policies`.
- **Deux modes de sauvegarde policies** : l'application desktop et le script autonome `browser_policies.ps1` utilisent chacun leur fichier de sauvegarde (dossiers différents) ; ne les mélangez pas sur un même poste sans Revert préalable.
- **Figma** : le fichier de design a été créé, mais le quota MCP du plan Starter a bloqué l'écriture des écrans ; `DESIGN.md` et `design/tokens.json` fournissent la spécification complète et importable (voir `DESIGN.md`).

---

## Design

La direction artistique complète (palette, typographie, grille, composants, structure des six écrans, consignes d'import Figma) est documentée dans [`DESIGN.md`](DESIGN.md). Les tokens machine sont dans [`design/tokens.json`](design/tokens.json).

---

## Licence

[MIT](LICENSE) © 2026 WinOps contributors.
