# WinOps

[![Latest Release](https://img.shields.io/github/v/release/maxouxou7777/WinOps?color=%230567ff&label=Latest%20Release&style=for-the-badge&logo=github)](https://github.com/maxouxou7777/WinOps/releases/latest)
[![Downloads](https://img.shields.io/github/downloads/maxouxou7777/WinOps/total?label=Total%20Downloads&style=for-the-badge&logo=github)](https://github.com/maxouxou7777/WinOps/releases)
![Platform](https://img.shields.io/badge/platform-Windows%2010%20%2F%2011-3B82F6?style=for-the-badge)
![License](https://img.shields.io/badge/license-MIT-22C55E?style=for-the-badge)

Utilitaire desktop tout-en-un pour Windows 10/11 : audit matériel et licences, raccourcis système, installation d'applications via `winget`, policies navigateurs, comptes locaux et tweaks registre avec **Dry-Run**, **point de restauration** et **rollback**.

Tauri v2 · Rust · React · TypeScript · Tailwind CSS

![WinOps — Audit du poste (mode démo)](docs/screenshots/audit.png)

---

## Quick Start

> **Droits administrateur requis** pour les actions HKLM / Program Files. Le lanceur vérifie le SHA-256 de la Release puis demande l'élévation UAC.

Ouvrez PowerShell ou Terminal, puis lancez :

```powershell
irm https://raw.githubusercontent.com/maxouxou7777/WinOps/main/scripts/bootstrap.ps1 | iex
```

Pour épingler une version :

```powershell
$env:WINOPS_VERSION = "v0.1.0"
irm https://raw.githubusercontent.com/maxouxou7777/WinOps/main/scripts/bootstrap.ps1 | iex
```

`bootstrap.ps1` télécharge `winops-windows-x64.exe` et `SHA256SUMS.txt` depuis la dernière Release, vérifie le SHA-256 et **bloque l'exécution en cas de mismatch**. En cas d'alerte SmartScreen (binaire non signé), vérifiez le hash puis cliquez sur **Informations complémentaires → Exécuter quand même**.

---

## Fonctionnalités

| Onglet | Rôle |
| --- | --- |
| **Audit** | CPU, RAM, GPU + driver, disques, Windows Update, licences Windows/Office, export HTML ou Markdown |
| **Raccourcis** | Applets Windows avancées + toggle `DragFullWindows` avec Apply/Revert |
| **Installer** | Catalogue `winget` (40 apps), profils JSON, export de sélection, logs temps réel |
| **Navigateurs** | Policies Firefox `policies.json` et Chromium (Chrome, Brave, Edge), extensions uBlock Origin / Bitwarden, aperçu JSON, Revert |
| **Comptes & licences** | Comptes locaux, création standard/admin, licences Windows et Office |
| **Tweaks & debloat** | 14 tweaks classés par risque, allowlist Appx explicite, journal de rollback automatique |

---

## Profils & configuration

| Profil | Description |
| --- | --- |
| `clean-base` | Socle sain : Firefox, Thunderbird, 7-Zip, PowerToys, Bitwarden, VLC, LibreOffice |
| `office-pro` | Poste bureautique : navigateurs, suites Office, PDF, visio, notes, capture, outils système |
| `gaming-sim` | Gaming/simulation : Discord, Steam, Epic Games, OBS, Spotify, médias et utilitaires |

Tout est déclaratif dans [`config/`](config) : catalogue [`apps.json`](config/apps.json), tweaks et allowlist Appx [`tweaks.json`](config/tweaks.json), extensions [`browsers.json`](config/browsers.json), profils [`profiles/`](config/profiles). Le backend et les scripts embarquent ces fichiers : reconstruisez après modification.

---

## Sécurité

- **Dry-Run** global : aperçu des commandes exactes sans aucune écriture.
- **Confirmation** avant chaque action réelle, avec point de restauration système optionnel (`Checkpoint-Computer`) ; saisie de `CONFIRMER` pour les actions destructives.
- **Rollback registre** : l'état d'origine est écrit dans `rollback-log.json` avant chaque tweak ; restauration exacte, y compris l'absence de valeur.
- **Policies navigateurs** : sauvegarde automatique avant écriture (`browser-policy-backup.json`) et bouton Revert.
- **Appx** : suppression limitée à l'allowlist, journalisée mais non réversible automatiquement.

---

## Build & Develop

```powershell
npm install
npm run tauri dev      # application desktop (backend Rust réel)
npm run dev            # UI dans le navigateur (mode démo simulé)
npm run build          # tsc --noEmit + vite build
cargo test --manifest-path src-tauri/Cargo.toml
npx tauri build --no-bundle   # src-tauri/target/release/winops.exe
```

Le workflow [`.github/workflows/release.yml`](.github/workflows/release.yml) construit le binaire Windows x64, génère `SHA256SUMS.txt` et publie la Release sur un tag `v*`.

---

## Resources

- [Direction artistique & spécification Figma](DESIGN.md)
- [Scripts PowerShell autonomes](scripts/modules)
- [Configuration déclarative](config)
- [Workflow de release](.github/workflows/release.yml)
- [Signaler un problème](https://github.com/maxouxou7777/WinOps/issues)

---

## Licence

[MIT](LICENSE) © 2026 WinOps contributors.
