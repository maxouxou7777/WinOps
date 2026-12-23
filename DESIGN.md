# WinOps — Art Direction & Figma Specification

> **Figma status (2026-12-23)** — The Figma MCP server is connected (account `Maxime`, plan `Maxime's team`). The file **[WinOps — Design System & Screens](https://www.figma.com/design/x3glhgrdi0vGYmoHkD7i8j)** was created to host the tokens and the six screens. The Starter plan's MCP call quota, however, blocked `use_figma` before writing to the canvas: **the file is empty at this stage**. This document and `design/tokens.json` are the source of truth ready to import into Figma (procedure at the end of the document). The React/Tailwind implementation strictly follows this specification.

> **Language** — The interface ships in **English by default**, with a persistent **English / French** language selector (`EN / FR`, Globe icon, segmented control) in the top bar next to Dry-Run. All UI copy is bilingual via per-file `COPY` dictionaries (`en` / `fr`); the backend and PowerShell scripts are localized through the active language (`set_language` Tauri command, Rust `tr` helper, `-Language` parameter for audit and debloat). Config JSON files are canonical English with optional `*Fr` fields (`labelFr`, `descriptionFr`, `nameFr`, `categoryFr`, `noteFr`).

---

## 1. Guiding Principles

WinOps is a **technical desktop utility**, not a marketing landing page. Its design draws on Linear, Raycast, Windows Terminal and modernized Sysinternals tools.

1. **Controlled density** — useful information is visible without pointless scrolling; 32–40 px row height, compact panels, 40 px headers.
2. **Matte surfaces, crisp borders** — no gradients, no glassmorphism, no decorative drop shadows. Hierarchy relies on the background (`#0C0D0F`), the surface (`#14161A`), 1 px borders (`#22252B`) and typography.
3. **Color is a signal, not decoration** — blue `#3B82F6` for selection, focus and primary action; green `#22C55E` for OK / active / safe; red `#EF4444` for destructive / error; amber `#F59E0B` for warning / moderate risk. Everything else is neutral.
4. **Monospace for technical truth** — registry keys, winget IDs, paths, versions, hashes, commands, logs and JSON snippets use JetBrains Mono.
5. **Zero emoji** — only thin `lucide-react` icons (1.75 px stroke, 12–16 px sizes).
6. **No giant empty cards** — every panel holds dense data or an explicit empty state (icon + fact + action).
7. **Readable safety** — Dry-Run, risk badges, exact commands and rollback are foreground visual elements.

### Explicit prohibitions

- Neon purple/blue gradients, glows, soft `box-shadow`, decorative `backdrop-filter`.
- Emojis in the UI, titles, toasts or badges.
- Heavily rounded corners (`rounded-xl`+), ubiquitous "pill" buttons, airy SaaS-marketing padding.
- Generic copy ("Boost your PC!", "Supercharge…"), invented metrics.
- Silent deletion or modification: every real action is preceded by a confirmation listing the commands.

---

## 2. Design Tokens

Machine source: [`design/tokens.json`](design/tokens.json) (Design Tokens Community Group format, convertible via Tokens Studio).

### 2.1 Colors

| Token | Hex | Role | Usage |
| --- | --- | --- | --- |
| `color.bg` | `#0C0D0F` | App background | Window, sidebar, top bar, page background |
| `color.surface` | `#14161A` | Surface | Panels, modals, toasts, table rows |
| `color.surfaceRaised` | `#181B20` | Raised surface | Row hover, active navigation item, active segments |
| `color.surfaceInset` | `#0F1114` | Inset surface | Table headers, fields, command blocks, inactive tabs |
| `color.console` | `#0A0B0D` | Console / code | winget console, JSON preview, commands, `<pre>` blocks |
| `color.border` | `#22252B` | 1 px border | All separators and panel borders |
| `color.borderStrong` | `#30343C` | Strong border | Hover, active segments, hovered fields |
| `color.text` | `#E6E8EC` | Primary text | Titles, values, active labels |
| `color.textMuted` | `#8B929E` | Secondary text | Descriptions, hints, table labels |
| `color.textFaint` | `#5E6673` | Metadata | Line numbers, placeholders, discreet hints |
| `color.accent` | `#3B82F6` | Accent / active | Navigation indicator, focus, switches, active tab, primary action |
| `color.success` | `#22C55E` | OK / active | Activated license, `safe` risk, "Done" status, Admin |
| `color.warning` | `#F59E0B` | Warning | `moderate` risk, restart required, demo mode |
| `color.danger` | `#EF4444` | Destructive / error | `destructive` risk, failures, destructive actions |
| `color.syntaxKey` | `#9DB4D6` | JSON — keys | Policy preview |
| `color.syntaxString` | `#9CCFA9` | JSON — strings | Policy preview |
| `color.syntaxLiteral` | `#D6B47A` | JSON — numbers/booleans | Policy preview |

**Derived functional variants** (allowed, same family):

- Primary button background: `#2563EB` (hover `#1D4FD7`, active `#1E40AF`) to guarantee white-text contrast.
- Danger button background: `#DC2626` (hover `#B91C1C`).
- Text tints on dark backgrounds: readable green `#4ADE80` / `#86EFAC`, amber `#FBBF24` / `#FCD34D`, red `#F87171` / `#FCA5A5`, light blue `#93C5FD`.
- Translucent backgrounds: `success/10`, `warning/[0.06]`, `danger/[0.07]`, `accent/[0.07]` — never a gradient.

**Contrast**: primary text on `bg` ≈ 15:1; `textMuted` on `surface` ≈ 5.7:1; do not use `textFaint` for text carrying essential information (metadata only).

### 2.2 Typography

| Role | Family | Size / line height | Weight | Use case |
| --- | --- | --- | --- | --- |
| Page title | Inter Variable | 20 / 26 px, tracking −0.015 em | 600 | `h1` of each screen |
| Section / modal title | Inter Variable | 14 / 20 px | 600 | Dialog titles |
| Panel title | Inter Variable | 12.5 / 18 px | 500 | `PanelHeader` |
| Dense body | Inter Variable | 13 / 19–20 px | 400–500 | Rows, tweak labels, forms |
| Small text | Inter Variable | 12 / 17–18 px | 400 | Descriptions, hints |
| Micro text | Inter Variable | 11 / 15–16 px | 400–500 | Metadata, hints, badges (10.5 px) |
| Technical label | Inter Variable | 10–10.5 px, uppercase, tracking 0.08–0.13 em | 500 | Table headers, navigation group titles |
| Standard mono | JetBrains Mono Variable | 11–11.5 / 17–18 px | 400 | Registry keys, winget IDs, commands, logs |
| Value mono | JetBrains Mono Variable | 11.5–12 / 18 px | 400–500 | Build, hash, partial keys, versions |
| JSON code | JetBrains Mono Variable | 11.5 / 18 px | 400 | Policy preview with line numbers |

- Fonts are **embedded** via `@fontsource-variable/inter` and `@fontsource-variable/jetbrains-mono` (no network request at runtime).
- Fallbacks: `Inter, "Segoe UI", sans-serif`; `"JetBrains Mono", "Cascadia Mono", Consolas, monospace`.
- OpenType features enabled on the body: `"cv02", "cv03", "cv04", "cv11"`.

### 2.3 Spacing, radii, borders

| Token | Value | Usage |
| --- | --- | --- |
| Space 1 / 2 / 3 / 4 / 5 / 6 / 8 | 4 / 8 / 12 / 16 / 20 / 24 / 32 px | 4 px grid; panel padding 12–16 px; grid gap 16 px; page padding 24 px |
| `radius.sm` | 3 px | Badges, tags, segments |
| `radius.md` (default) | 4 px | Buttons, fields, panels, modals, toasts |
| `radius.lg` | 6 px | Brand mark icon, large surfaces if needed |
| Border | 1 px | Everywhere; never a 2 px border except the active tab indicator (2 px at the bottom) and the left edge of toasts (2 px) |

### 2.4 Layout

| Token | Value | Detail |
| --- | --- | --- |
| Sidebar | Fixed 224 px | 1 px right border, `bg` background, does not scroll (navigation scrolls if needed) |
| Top bar | 46 px tall | 1 px bottom border, `bg` background |
| Brand (sidebar/top bar) | 46 px tall | Aligned with the top bar |
| Page padding | 24 px (horizontal and vertical) | Pages scroll inside their own container (`overflow-y-auto`) |
| Controls | 28 px (sm) / 32 px (md) | Buttons, fields, switches in a 28 px row |
| Table rows | 36–40 px | winget catalog: 2 lines of text per row, 7 px vertical padding |
| Window | 1380 × 880 default | Min 1120 × 720, resizable, centered, dark theme |
| Content grid | 12 columns, 16 px gap | Audit 7/5; Installer 8/4; Browsers 5/7; Users 7/5; Tweaks 7/5 |
| Scrollbars | 10 px, thumb `#2A2E36`, transparent track | Thin, discreet, rounded corners |

### 2.5 Effects & motion

- **No shadows** (modals are separated by a `bg-black/70` veil, with no blur).
- Color/background transitions: `120 ms` linear by default; chevron rotation 120 ms; no entrance animations.
- `animate-spin` reserved for loading indicators; `animate-pulse` reserved for loading skeletons.
- Keyboard focus: 1 px `accent` ring with 1–2 px offset against the background, never a thick halo.
- Disabled: 40% opacity, forbidden cursor, no color change.

---

## 3. Component Library

| Component | File | Specification |
| --- | --- | --- |
| **Button** | `src/components/ui.tsx` | Variants `primary` (blue), `secondary` (surface + border), `ghost`, `subtle`, `danger` (red), `danger-outline`. Sizes `sm` (28 px) / `md` (32 px). 13–14 px icon on the left, loading spinner replaces the icon. |
| **IconButton** | same | 28/32 px square, 14–15 px icon, `aria-label` + `title` mandatory. |
| **Badge** | same | 20 px tall, border + tinted background, 10.5 px uppercase text, optional dot, mono mode. Tones: neutral, success, warning, danger, accent, muted. |
| **RiskBadge** | same | `RiskBadge` = Badge with tone and label: `SAFE` (green), `MODERATE` (amber), `DESTRUCTIVE` (red), dot + mono. Always present on tweaks, rollback entries and Appx packages. |
| **Panel / PanelHeader** | same | `surface` panel + `border` border + 4 px radius. 40 px header: 14 px icon, 12.5 px medium title, 11 px muted meta, actions on the right. |
| **Switch** | same | 32 × 18 px track, 12 px thumb; on = `accent/60` border, `accent/25` background, `accent` thumb translated by 14 px. Used for Dry-Run, policy options, extensions. |
| **Checkbox / CheckboxIndicator** | same | 16 px square, 3 px radius; checked = `accent` fill + white check; indeterminate = white dash (catalog header). |
| **Input** | same | 32 px, `inset` background, `border` border, focus `accent/70` + 1 px `accent/25` ring. Error: 11 px red text under the field. |
| **Segmented** | same | Bordered `inset` container, 24/28 px segments, active `raised` + strong border. Used for risk filters and categories. |
| **ProgressBar** | same | 6 px tall, `#22252B` track, accent / success / warning / danger fill. |
| **Skeleton / EmptyState / Spinner** | same | Skeletons without elaborate animation; empty states centered with a 20 px icon, 13 px title, 12 px description max 360 px, optional action. |
| **Sidebar** | `src/components/Sidebar.tsx` | Brand + version, 3 groups (`WORKSTATION`, `DEPLOYMENT`, `SYSTEM`), active item: `#171B22` background, 2 px left `accent` bar, `accent` icon. Footer: host, privileges, OS, demo-mode badge. |
| **Topbar** | `src/components/Topbar.tsx` | Breadcrumb `HOST / Title`, `Relaunch as Admin` button when Standard, `Admin`/`Standard` badge, `Dry-Run` toggle, **`EN / FR` language selector** (Globe icon + segmented control, English default, persisted choice), `Export Report` menu (HTML / Markdown). |
| **ConfirmDialog** | `src/components/Dialogs.tsx` | Modal 660 px max: title + icon (blue or red), description, details list, "Planned commands" block (console, max 224 px, scroll), restore point option, literal-keyword input (`CONFIRMER`) if destructive, "Dry-Run disabled" reminder, Cancel / Confirm buttons. Closes immediately on click; the long operation continues (logs/toasts). |
| **ResultDialog** | same | Modal 740 px max: badge `DRY-RUN · NO CHANGES` / `OPERATION COMPLETED` / `FAILED`, message, restore point result, details, "Exact commands", generated file path. |
| **Toasts** | same | Stacked bottom-right (370 px), 2 px colored left border, 15 px icon, 12 px title, 11.5 px message, 10.5 px mono path, close button, auto-dismiss 5.5 s (9 s for errors). |
| **JsonPreview** | `src/components/JsonPreview.tsx` | 10 px line numbers (`#454C57`), sober syntax highlighting, horizontal scrolling, selectable text. |
| **PageHeader** | `src/components/PageHeader.tsx` | 20 px title + 12 px subtitle max 760 px + actions on the right. |

### Tweak row anatomy

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│ [SAFE]  FILE EXPLORER  [Admin]                         [ ▶ Apply ]           │
│ Show file extensions                                                         │
│ Makes extensions (.exe, .pdf, .docx…) visible in File Explorer…              │
│ ⌄ Details apply / revert · 1 value                                           │
├─ (expanded) ─────────────────────────────────────────────────────────────────┤
│ ⓘ optional note                                                              │
│ ● APPLY    reg.exe add "HKCU\…\Advanced" /v "HideFileExt" /t REG_DWORD …     │
│ ● REVERT   reg.exe add "HKCU\…\Advanced" /v "HideFileExt" /t REG_DWORD …     │
└──────────────────────────────────────────────────────────────────────────────┘
```

- Risk badge first; category in micro text; "Admin" padlock if `requiresAdmin`.
- Button on the right: `Apply` (or `Preview` in Dry-Run), `Admin required` locked when Standard outside Dry-Run, or green `✓ Applied` chip (not clickable).
- A destructive tweak shows its warning note in light red directly in the row.

---

## 4. Main Screen Structures

All screens share: **224 px Sidebar** + **46 px Top bar** + content area with 24 px padding. Figma frames must be created at **1380 × 880** (desktop) on a `#0C0D0F` background. All screen copy is bilingual: the labels below use the English UI strings (default language).

### 4.1 Audit — `System audit`

1. **PageHeader**: title "System audit", subtitle "Hardware, system and licenses inventory — read-only…", `Refresh` button.
2. **Summary strip** (a single bordered box, 5 equal cells separated by 1 px rules):
   - `WORKSTATION`: host + "Windows 11 Pro · build 26200.7462"
   - `PROCESSOR`: "8 cores · 16 threads" + truncated CPU name
   - `MEMORY`: "32 GB" + "6000 MT/s DDR5 · 2 module(s)"
   - `STORAGE`: "1.6 TB free" + "of 2.75 TB · 58% free"
   - `WINDOWS LICENSE`: colored status + "Retail · key •••••-8F4K2"
3. **12-column grid**:
   - **Hardware (7 col.)**: rows with 28 px icon + micro label + value: Processor, Memory (modules in mono), Graphics cards, then the Disks table (columns Drive 40 px / Volume flexible / Free 82 px / Total 82 px / Usage 128 px with bar + % used + filesystem).
   - **System & update (5 col.)**: 8 label/value pairs (Edition, Version, Build mono, Architecture, Host mono, Uptime, Installed on, Model) + Windows Update block (16 px state icon, status, service/startup mono, last patch, "Restart required" badge).
4. **Licenses (full width)**: two columns separated by a vertical rule.
   - Windows: key icon, name, status badge, Channel / Partial key mono / `LicenseStatus = n` box, SPP product name in discreet mono.
   - Office: shield icon, badge, Click-to-Run product tags mono, version · platform, SPP license cards (name, badge, channel, partial key) or an explicit message for Microsoft 365.
5. **Discreet footer**: date of the last audit on the left, "Read-only · no data sent" in mono on the right.
6. **States**: skeleton (strip + 2 panels) during first load; empty state with a "Rerun audit" button on failure; amber warning banner if a refresh fails while data already exists.

### 4.2 Shortcuts — `System shortcuts`

1. **PageHeader**: title + subtitle explaining that only `DragFullWindows` modifies the system.
2. **DragFullWindows panel** (full width, ~84 px): 36 px icon, title + `Enabled`/`Disabled` badge, description, mono paths (`HKCU\Control Panel\Desktop`, `DragFullWindows = "1"`), reminder `APPLY = 1` / `REVERT = 0`, button on the right `Revert (0)` (if enabled) or `Apply (1)` (if disabled, primary variant).
3. **Shortcut groups** (micro uppercase group title, 2-column grid, 64–88 px cards):
   - `DISPLAY & POWER`: Visual performance (with a note on the "Show window contents while dragging" option), Power options.
   - `HARDWARE & NETWORK`: Network connections, Sound, Disk management.
   - `SYSTEM & ACCOUNTS`: Programs and features, Services, Task Manager, Local users and groups, User accounts (netplwiz), Task Scheduler, Registry Editor.
   - Each card: 28 px icon inside a bordered square, 13 px title, 12 px description, optional note with an accent bullet, target command in 11 px mono, `ExternalLink` icon 13 px on the right.
4. **Page footer**: note about `cmd.exe /C start` and the lack of tracking for actions performed inside the applets.

### 4.3 Installer — `Install applications`

1. **PageHeader**: title + `Export JSON` button (disabled when the selection is empty).
2. **Left column (8 col., fixed height)**:
   - **Catalog** (flexible panel): 32 px search bar with icon, mono counter `n / 40`, category filter chips (All 40, Browsers 6, Development 10, Utilities 12, Media 6, Office 6). 32 px table header on `inset`: "select all (visible results)" checkbox, Application (name + green dot if recommended + description), Publisher, winget ID mono, Category. 48–50 px rows, selection = `accent/[0.07]` background + blue checkbox.
   - **winget console** (fixed 192 px panel): 32 px header (Terminal icon, title, status badge `Ready` / `Running` / `Done` / `Failed`, `Clear` button), `#0A0B0D` body in JetBrains Mono 11.5 px: discreet `HH:mm:ss` timestamp, prefix (`$` preview, `›` status, `!` error, `#` header), real output colored (stdout light gray, stderr red, status blue). Placeholder: sample `winget install …` command.
3. **Right column (4 col., 2 panels)**:
   - **Profiles**: 3 cards (Clean Base 7 apps, Office Pro 12 apps, Gaming & Sim 10 apps): name, app-count badge, description, mono path `config/profiles/<id>.json`, `Load` button (or `Reload` if active, accent border).
   - **Selection** (flexible panel): header with mono counter and `Clear` action, compact list of selected apps (name + mono ID, removed on hover), full-width primary button `Install selection` (or `Dry-Run preview`), helper text about silent mode.

### 4.4 Browsers — `Browsers & policies`

1. **PageHeader**: title + subtitle "Official policies… No user profile is copied."
2. **Action and backup bar** (full width, ~72 px): 28 px history icon, status title (`No active backup` / `Backup available for Revert` / `Reading backup…`), description (backup date, number of values, Dry-Run mode or official policies), amber message "Admin required…" if Standard outside Dry-Run, then buttons on the right: `Revert` (red outline, disabled without a backup) and `Apply policies` (primary, or `Dry-Run preview`).
3. **12-column grid**:
   - **Settings column (5 col.)**: stacked panels:
     - `Targets` (4 / 4): 4 checkbox rows (Mozilla Firefox + `distribution\policies.json`, Google Chrome + key, Brave + key, Microsoft Edge + key).
     - `Privacy & suggestions`: two rows with title, technical description and Switch (Telemetry & studies; Suggestions & sponsored content).
     - `Forced extensions` (2 / 2): uBlock Origin, Bitwarden — `Force install` / `Inactive` badge, description, Firefox and Chromium IDs in mono, Switch.
   - **Preview column (7 col., max height 620 px, min 460 px)**: 40 px header with title + tabs `Firefox · policies.json` / `Chromium · registry` (active = `raised` + strong border) + discreet spinner; 32 px path bar (full path in mono on the left, `JSON · n lines` on the right); `JsonPreview` on the console background; 36 px footer with Info icon and summary (`Targets: … · Extensions: … · Telemetry disabled · Suggestions disabled`).
4. **States**: "No target selected" when no target is checked; "Preview unavailable" on validation error; implicit skeletons on first load (spinner).

### 4.5 Accounts & licenses — `Accounts & licenses`

1. **PageHeader**: title, subtitle, `Refresh` button.
2. **12-column grid**:
   - **Left column (7 col.)**:
     - **Local accounts**: header with counter; 4-column table (Account: 28 px initials avatar + name + full name/description; Status: `Active`/`Disabled` badge with dot; Group: blue `Admin` badge or neutral `Standard`; Last logon in mono). 48 px rows.
     - **Create a local account** (`New-LocalUser`): form in 2 rows of 2 fields (Username / optional Full name; Password / Confirmation), hints and errors under the fields; role selector in 2 radio cards (Standard / Administrator with SID `S-1-5-32-544`); red error box; footer with security note and `Create account` button (or `Dry-Run preview`, or locked "Admin required").
   - **Right column (5 col.)**:
     - **Detected licenses** (`SPP · Office`): Windows block (32 px monitor icon, Activated badge, Channel / Partial key / `LicenseStatus = n` box, SPP product name); separator; Microsoft Office block (shield icon, badge, product tags and version, SPP license cards).
     - **Workstation context**: lines for Host, Current user, Privileges (badge), Mode (Dry-Run active / Real execution), WinOps version, then a "Data folder" block in mono.

### 4.6 Tweaks & debloat — `Tweaks & debloat`

1. **PageHeader**: title + subtitle + `Refresh` button.
2. **Summary strip** (4 cells): `REGISTRY TWEAKS` 14, `SAFE` 7 (green), `MODERATE` 6 (amber), `DESTRUCTIVE` 1 (red), each with a short hint.
3. **12-column grid**:
   - **Main panel (7 col.)**: underlined tabs `Registry tweaks 14` / `Appx debloat 20`.
     - *Tweaks tab*: risk filter bar (All 14, Safe 7, Moderate 6, Destructive 1) + `n / 14` counter; list of tweak rows (see anatomy above).
     - *Debloat tab*: amber banner "Explicit allowlist… no wildcard… not automatically reversible"; action bar `Recommended (n)` / `Clear`; package rows (checkbox, label, RiskBadge, Recommended badge, description, `packageFamily` mono); footer with selection counter and `Remove selection (n)` button (red outside Dry-Run, `Dry-Run preview` in Dry-Run).
   - **Rollback log (5 col., sticky)**: panel max `calc(100vh − 110 px)`; header with counter "n active · n restorable"; entries listed most recent first: risk badge, type (`Tweak` / `Shortcut` / `Appx`), `Applied` / `Restored` / `Not reversible` badge, label, mono timestamp (+ restore date), mono box of changes `Name  old → new`, note if active, `Restore` button for active reversible entries; explicit empty state; footer with file path and `Restore all (n)` button.
4. **Footnote**: reminder about declarative `revert` versus captured exact state.

---

## 5. Layering Order

1. Page background (`bg`).
2. Panels and tables (`surface`, `inset`, `console`).
3. Top bar / dropdown menus (`z-40`).
4. Modals (`z-50`) with a `black/70` veil.
5. Toasts (`z-[70]`).

---

## 6. Accessibility & Keyboard

- All controls are `<button>` elements or elements with a `role` (`switch`, `checkbox`, `tab`, `radio`, `dialog`, `menuitem`) and `aria-*` attributes (`aria-checked`, `aria-selected`, `aria-expanded`, `aria-modal`, `aria-current`, `aria-label`).
- Keyboard navigation: Tab/Shift+Tab, Space/Enter on catalog rows and Appx packages, Escape closes modals and the export menu, outside click closes modals and the menu.
- Visible focus: 1 px accent ring, 1–2 px offset, on all backgrounds.
- Touch targets ≥ 28 px; text never smaller than 10 px (micro-labels only).
- Command, log and JSON text is selectable (`user-select: text`); the rest of the UI stays stable.

---

## 7. Importing into Figma

The target file exists: [WinOps — Design System & Screens](https://www.figma.com/design/x3glhgrdi0vGYmoHkD7i8j) (created 2026-12-23, empty due to the Starter MCP quota).

### Option A — Via the Tokens Studio plugin (fast)

1. Open the Figma file, install **Tokens Studio for Figma** (free) or any W3C Design Tokens-compatible plugin.
2. Import `design/tokens.json`: the `color`, `typography`, `space`, `radius`, `layout`, `border` collections are created.
3. Map the tokens to Figma variables (modes: dark only), then create the `Inter/…` and `JetBrains Mono/…` text styles according to the § 2.2 table.

### Option B — Manual Figma variables

1. Create a `WinOps / Dark theme` collection with the 14 colors from § 2.1, with explicit scopes (FRAME_FILL/SHAPE_FILL for backgrounds, TEXT_FILL for text, STROKE_COLOR for borders).
2. Create the text styles: `Title/Page 20`, `Title/Section 14`, `Title/Panel 12.5`, `Body/13`, `Small/12`, `Micro/11`, `Label/10.5`, `Mono/11`, `Mono/12`, `Code/11.5`.
3. No effect styles (no shadow, no blur).

### Pages and frames to create

| Figma page | Content |
| --- | --- |
| `00 · Foundations` | Palette (swatches + names + hex), type scale, 4/8/12/16/24 spacing, radii, button states, badges, switches, checkboxes, fields, table, toast. Also document the top-bar `EN / FR` language control states (EN active by default / FR active). |
| `01 · Audit` | 1380 × 880 frame named `Audit / Desktop` following § 4.1. |
| `02 · Shortcuts` | Frame `Shortcuts / Desktop` (§ 4.2). |
| `03 · Installer` | Frame `Installer / Desktop` (§ 4.3), with an "empty selection" state and an "installation running" state. |
| `04 · Browsers` | Frame `Browsers / Desktop` (§ 4.4), Firefox tab active. |
| `05 · Users` | Frame `Accounts & licenses / Desktop` (§ 4.5). |
| `06 · Tweaks` | Frame `Tweaks / Desktop` (§ 4.6), Tweaks tab + a Debloat tab variant. |
| `07 · Overlays` | `ConfirmDialog` (with and without the `CONFIRMER` input), Dry-Run `ResultDialog`, toasts, export selection menu. |

### Components to create (library)

- `Button` (Primary / Secondary / Ghost / Subtle / Danger / Danger outline variants × Sm / Md sizes × Default / Hover / Focus / Disabled / Loading states).
- `NavItem` (Default / Hover / Active).
- `Badge` (Neutral / Success / Warning / Danger / Accent) + `RiskBadge` (Safe / Moderate / Destructive).
- `Field` (Default / Focus / Error / Disabled), `Switch` (On / Off / Disabled), `Checkbox` (Off / On / Indeterminate / Disabled).
- `PanelHeader`, `SummaryCell`, `TableRow`, `ProfileCard`, `TweakRow` (collapsed / expanded / applied / locked), `RollbackEntry` (active reversible / restored / non-reversible), `PolicyPane`, `Console`, `LanguageSegmented` (EN active default / FR active).
- `Toast` (Info / Success / Warning / Error), `Modal/Confirm`, `Modal/Result`.

### Handoff checks

- [ ] 1380 × 880 window, 224 px sidebar, 46 px top bar, 24 px padding.
- [ ] No gradient, no shadow, no emoji, no marketing copy.
- [ ] All technical values in JetBrains Mono.
- [ ] Risk badges and Dry-Run buttons visible on the relevant screens.
- [ ] Primary / secondary text contrast compliant (§ 2.1).
- [ ] English default copy used on all frames, with the `EN / FR` selector shown in the top bar (next to Dry-Run).
- [ ] Once the Figma MCP quota is available (or the file is edited manually), publish the variables and components to the team library.

---

## 8. Design → Code Mapping

| Token / component | Implementation |
| --- | --- |
| Colors | `tailwind.config.js → theme.extend.colors` |
| Typography | `tailwind.config.js → theme.extend.fontSize / fontFamily`, fonts in `src/main.tsx` |
| Radii | `tailwind.config.js → theme.extend.borderRadius` |
| Global styles, scrollbars, selection | `src/index.css` |
| Components | `src/components/ui.tsx`, `Dialogs.tsx`, `JsonPreview.tsx`, `Sidebar.tsx`, `Topbar.tsx`, `PageHeader.tsx` |
| Screens | `src/pages/Audit.tsx`, `Shortcuts.tsx`, `Installer.tsx`, `Browsers.tsx`, `UsersLicenses.tsx`, `Tweaks.tsx` |
| Reference screenshots | `docs/screenshots/*.png` (demo backend) |

### Localization mapping

| Concern | Implementation |
| --- | --- |
| UI language state & persistence | `src/lib/i18n.ts` (`Language`, `DEFAULT_LANGUAGE = "en"`, `loadStoredLanguage` / `storeLanguage`) |
| UI copy | Per-file `COPY` dictionaries (`en` / `fr`) in `src/components/*` and `src/pages/*`, e.g. `Topbar.tsx` (`EN / FR` selector labels, `languageLabel`), `Sidebar.tsx`, `Dialogs.tsx`, each page |
| Navigation & page titles | `src/lib/navigation.ts` (`LocalizedText` `{ en, fr }`, `pageTitle(id, language)`) |
| Config JSON | Canonical English fields with optional French `*Fr` fields (`labelFr`, `descriptionFr`, `nameFr`, `categoryFr`, `noteFr`); `src/lib/i18n.ts` `loc(english, french, language)` falls back to English |
| Backend messages | `set_language` Tauri command (`src-tauri/src/lib.rs` → `platform::set_language`) and Rust `tr(english, french)` helper in `src-tauri/src/platform.rs` |
| PowerShell scripts | `-Language` parameter for audit and debloat scripts (`scripts/modules`) so generated output and labels follow the active language |
