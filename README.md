# WinOps

[![Latest Release](https://img.shields.io/github/v/release/maxouxou7777/WinOps?color=%230567ff&label=Latest%20Release&style=for-the-badge&logo=github)](https://github.com/maxouxou7777/WinOps/releases/latest)
[![Downloads](https://img.shields.io/github/downloads/maxouxou7777/WinOps/total?label=Total%20Downloads&style=for-the-badge&logo=github)](https://github.com/maxouxou7777/WinOps/releases)
![Platform](https://img.shields.io/badge/platform-Windows%2010%20%2F%2011-3B82F6?style=for-the-badge)
![License](https://img.shields.io/badge/license-MIT-22C55E?style=for-the-badge)

All-in-one desktop utility for Windows 10/11: hardware and license audit, system shortcuts, app installation via `winget`, browser policies, local accounts and registry tweaks with **Dry-Run**, **restore point** and **rollback**.

Tauri v2 · Rust · React · TypeScript · Tailwind CSS

![WinOps — System audit (demo mode)](docs/screenshots/audit.png)

---

## Quick Start

> **Administrator rights required** for HKLM / Program Files actions. The launcher verifies the Release SHA-256, then requests UAC elevation.

Open PowerShell or Terminal, then run:

```powershell
irm https://raw.githubusercontent.com/maxouxou7777/WinOps/main/scripts/bootstrap.ps1 | iex
```

To pin a specific version:

```powershell
$env:WINOPS_VERSION = "v0.1.1"
irm https://raw.githubusercontent.com/maxouxou7777/WinOps/main/scripts/bootstrap.ps1 | iex
```

`bootstrap.ps1` downloads `winops-windows-x64.exe` and `SHA256SUMS.txt` from the latest Release, verifies the SHA-256 and **blocks execution on any mismatch**. If SmartScreen warns (unsigned binary), verify the hash, then click **More info → Run anyway**.

---

## Features

| Tab | Purpose |
| --- | --- |
| **Audit** | CPU, RAM, GPU + driver, disks, Windows Update, Windows/Office licenses, HTML or Markdown export |
| **Shortcuts** | Advanced Windows applets + `DragFullWindows` toggle with Apply/Revert |
| **Installer** | `winget` catalog (40 apps), JSON profiles, selection export, real-time logs |
| **Browsers** | Firefox `policies.json` and Chromium (Chrome, Brave, Edge) policies, uBlock Origin / Bitwarden extensions, JSON preview, Revert |
| **Users & licenses** | Local accounts, standard/admin creation, Windows and Office licenses |
| **Tweaks & debloat** | 14 risk-rated tweaks, explicit Appx allowlist, automatic rollback log |

**Language:** English by default; switch to French (or back) at any time with the `EN / FR` segmented control in the top bar. The choice is persisted across restarts.

---

## Profiles & configuration

| Profile | Description |
| --- | --- |
| `clean-base` | Healthy baseline: Firefox, Thunderbird, 7-Zip, PowerToys, Bitwarden, VLC, LibreOffice |
| `office-pro` | Office workstation: browsers, Office suites, PDF, video meetings, notes, capture, system tools |
| `gaming-sim` | Gaming/simulation: Discord, Steam, Epic Games, OBS, Spotify, media and utilities |

Everything is declarative in [`config/`](config): the catalog [`apps.json`](config/apps.json), tweaks and Appx allowlist [`tweaks.json`](config/tweaks.json), extensions [`browsers.json`](config/browsers.json), and profiles [`profiles/`](config/profiles). Config files are canonical English, with optional French fields (`labelFr`, `descriptionFr`, `nameFr`, `categoryFr`, `noteFr`) used when the interface is in French. The backend and scripts embed these files: rebuild after editing.

---

## Security

- **Global Dry-Run**: previews the exact commands without writing anything.
- **Confirmation** before every real action, with an optional system restore point (`Checkpoint-Computer`); type the literal keyword `CONFIRMER` for destructive actions.
- **Registry rollback**: the original state is written to `rollback-log.json` before each tweak; exact restore, including the absence of a value.
- **Browser policies**: automatic backup before writing (`browser-policy-backup.json`) and a Revert button.
- **Appx**: removal restricted to the allowlist, logged but not automatically reversible.

---

## Build & Develop

```powershell
npm install
npm run tauri dev      # desktop app (real Rust backend)
npm run dev            # UI in the browser (simulated demo mode)
npm run build          # tsc --noEmit + vite build
cargo test --manifest-path src-tauri/Cargo.toml
npx tauri build --no-bundle   # src-tauri/target/release/winops.exe
```

The [`.github/workflows/release.yml`](.github/workflows/release.yml) workflow builds the Windows x64 binary, generates `SHA256SUMS.txt` and publishes the Release on a `v*` tag.

---

## Resources

- [Art direction & Figma specification](DESIGN.md)
- [Standalone PowerShell scripts](scripts/modules)
- [Declarative configuration](config)
- [Release workflow](.github/workflows/release.yml)
- [Report an issue](https://github.com/maxouxou7777/WinOps/issues)

---

## License

[MIT](LICENSE) © 2026 WinOps contributors.
