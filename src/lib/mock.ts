import appsJson from "../../config/apps.json";
import tweaksJson from "../../config/tweaks.json";
import browsersJson from "../../config/browsers.json";
import cleanBaseJson from "../../config/profiles/clean-base.json";
import officeProJson from "../../config/profiles/office-pro.json";
import gamingSimJson from "../../config/profiles/gaming-sim.json";
import type { Backend } from "./api";
import { dateLocale, loc, type Language } from "./i18n";
import type {
  AppInfo,
  AppxEntry,
  AuditReport,
  BrowserPolicyPreview,
  BrowserPolicyRequest,
  BrowserPolicyState,
  ConfigBundle,
  CreateUserRequest,
  DragState,
  ExportFormat,
  LicensesInfo,
  LocalUser,
  OperationResult,
  PolicyPane,
  RegistryBackup,
  RegistryChange,
  RestorePointOutcome,
  Risk,
  RollbackEntry,
  RollbackLog,
  Tweak,
  TweakState,
  WingetLogEvent,
} from "./types";
import { debloatCommands, formatBytes, maskProfileName, registryCommand, riskLabel, wingetInstallCommand } from "./format";

const CONFIG = {
  apps: appsJson,
  profiles: [cleanBaseJson, officeProJson, gamingSimJson],
  tweaks: tweaksJson,
  browsers: browsersJson,
} as unknown as ConfigBundle;

const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

function tr(language: Language, en: string, fr: string): string {
  return language === "fr" ? fr : en;
}

const STORAGE = {
  rollback: "winops.demo.rollback.v1",
  applied: "winops.demo.applied.v1",
  users: "winops.demo.users.v1",
  policy: "winops.demo.policy.v1",
  drag: "winops.demo.drag.v1",
};

function loadStored<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return clone(fallback);
    return JSON.parse(raw) as T;
  } catch {
    return clone(fallback);
  }
}

function store<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Local storage unavailable: demo mode remains functional in memory.
  }
}

const sleep = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));
const nowIso = () => new Date().toISOString();
const hoursAgo = (hours: number) => new Date(Date.now() - hours * 3600_000).toISOString();

const MOCK_AUDIT: AuditReport = {
  generatedAt: new Date().toISOString(),
  hardware: {
    cpu: {
      name: "AMD Ryzen 7 7800X3D 8-Core Processor",
      manufacturer: "AuthenticAMD",
      cores: 8,
      threads: 16,
      maxClockMhz: 4200,
    },
    ram: {
      totalBytes: 32 * 1024 ** 3,
      speedMhz: 6000,
      memoryType: "DDR5",
      moduleCount: 2,
      modules: [
        {
          capacityBytes: 16 * 1024 ** 3,
          speedMhz: 6000,
          manufacturer: "Corsair",
          partNumber: "CMK32GX5M2B6000Z30",
          memoryType: "DDR5",
        },
        {
          capacityBytes: 16 * 1024 ** 3,
          speedMhz: 6000,
          manufacturer: "Corsair",
          partNumber: "CMK32GX5M2B6000Z30",
          memoryType: "DDR5",
        },
      ],
    },
    gpus: [
      {
        name: "NVIDIA GeForce RTX 4070 SUPER",
        driverVersion: "591.44",
        driverDate: "2026-11-18",
        vramBytes: 12 * 1024 ** 3,
      },
    ],
  },
  disks: [
    {
      deviceId: "C:",
      volumeName: "Windows",
      fileSystem: "NTFS",
      sizeBytes: 954 * 1024 ** 3,
      freeBytes: 512 * 1024 ** 3,
    },
    {
      deviceId: "D:",
      volumeName: "Données",
      fileSystem: "NTFS",
      sizeBytes: 1863 * 1024 ** 3,
      freeBytes: 1124 * 1024 ** 3,
    },
  ],
  system: {
    windowsProductName: "Windows 11 Pro",
    windowsVersion: "25H2",
    buildNumber: "26200.7462",
    architecture: "64-bit",
    hostname: "POSTE-ATELIER-07",
    username: "Maxime",
    uptimeSeconds: 286920,
    installDate: "2025-10-14",
    manufacturer: "ASUS",
    model: "ROG STRIX B650E-F GAMING WIFI",
    update: {
      status: "Windows Update service running",
      tone: "ok",
      serviceState: "Running",
      startType: "Automatic",
      autoUpdateDisabled: false,
      pendingReboot: false,
      lastHotfixId: "KB5072033",
      lastHotfixDate: "2026-12-10",
    },
  },
  licenses: {
    windows: {
      status: "Activated",
      statusCode: 1,
      isActive: true,
      channel: "Retail",
      partialKey: "8F4K2",
      productName: "Windows(R) Operating System, RETAIL channel",
      description: "Windows 11 Pro",
    },
    office: {
      installed: true,
      status: "licensed",
      summary: "Office license active",
      productNames: ["ProPlus2021Volume"],
      version: "16.0.18227.20162",
      platform: "x64",
      licenses: [
        {
          name: "Office 16, Office16ProPlus2021Volume edition",
          description: "VOLUME_MAK channel",
          status: "Activated",
          partialKey: "B4D2X",
          channel: "Volume",
        },
      ],
    },
  },
};

const MOCK_USERS: LocalUser[] = [
  {
    username: "Maxime",
    fullName: "Maxime N.",
    enabled: true,
    isAdmin: true,
    description: "Primary administrator account",
    lastLogon: hoursAgo(0.2),
  },
  {
    username: "Atelier",
    fullName: "Workshop account",
    enabled: true,
    isAdmin: false,
    description: "Standard workshop account",
    lastLogon: hoursAgo(27),
  },
  {
    username: "Administrateur",
    fullName: "",
    enabled: false,
    isAdmin: true,
    description: "Built-in administrator account",
    lastLogon: null,
  },
  {
    username: "Invité",
    fullName: "",
    enabled: false,
    isAdmin: false,
    description: "Built-in guest account",
    lastLogon: null,
  },
];

function buildSeedBackups(tweakId: string, applied: boolean): RegistryBackup[] {
  const tweak = CONFIG.tweaks.tweaks.find((item) => item.id === tweakId);
  if (!tweak) return [];
  return tweak.apply.map((change, index) => {
    const revert = tweak.revert.find((item) => item.key === change.key && item.name === change.name);
    const fallback = tweak.revert[index] ?? revert;
    return {
      hive: change.hive,
      key: change.key,
      name: change.name,
      existed: Boolean(revert ?? fallback),
      valueType: change.type,
      originalValue: (revert ?? fallback)?.value ?? null,
      appliedValue: applied ? change.value : (revert ?? fallback)?.value ?? null,
    };
  });
}

interface DemoPolicyState {
  hasBackup: boolean;
  createdAt?: string | null;
  firefoxPath?: string | null;
  firefoxExisted?: boolean | null;
  registryEntries: number;
}

const FIREFOX_PATH = "C:\\Program Files\\Mozilla Firefox\\distribution\\policies.json";
const CHROMIUM_KEYS: Record<string, { label: string; key: string }> = {
  chrome: { label: "Google Chrome", key: "SOFTWARE\\Policies\\Google\\Chrome" },
  brave: { label: "Brave", key: "SOFTWARE\\Policies\\BraveSoftware\\Brave" },
  edge: { label: "Microsoft Edge", key: "SOFTWARE\\Policies\\Microsoft\\Edge" },
};

function regAdd(hive: string, key: string, name: string, type: string, value: string): string {
  return `reg.exe add "${hive}\\${key}" /v "${name}" /t ${type} /d "${value}" /f`;
}

function buildFirefoxPolicies(request: BrowserPolicyRequest): string {
  const extensions = CONFIG.browsers.extensions.filter((ext) => request.extensions.includes(ext.id));
  const policies: Record<string, unknown> = {};
  if (request.disableTelemetry) {
    policies.DisableTelemetry = true;
    policies.DisableFirefoxStudies = true;
    policies.DisablePocket = true;
  }
  if (request.disableSuggestions) {
    policies.SearchSuggestEnabled = false;
    policies.UserMessaging = {
      ExtensionRecommendations: false,
      FeatureRecommendations: false,
      UrlbarInterventions: false,
      SkipOnboarding: true,
      MoreFromMozilla: false,
      WhatsNew: false,
      Locked: true,
    };
    policies.FirefoxHome = {
      Search: true,
      TopSites: true,
      SponsoredTopSites: false,
      Pocket: false,
      SponsoredPocket: false,
      Highlights: false,
      Locked: true,
    };
  }
  if (extensions.length > 0) {
    const settings: Record<string, unknown> = {};
    for (const ext of extensions) {
      settings[ext.firefox.id] = { installation_mode: "force_installed", install_url: ext.firefox.url };
    }
    policies.ExtensionSettings = settings;
  }
  return JSON.stringify({ policies }, null, 2);
}

function chromiumValueList(request: BrowserPolicyRequest): Array<{ name: string; type: string; json: unknown; raw: string }> {
  const extensions = CONFIG.browsers.extensions.filter((ext) => request.extensions.includes(ext.id));
  const values: Array<{ name: string; type: string; json: unknown; raw: string }> = [];
  if (request.disableTelemetry) {
    values.push({ name: "MetricsReportingEnabled", type: "REG_DWORD", json: 0, raw: "0" });
    values.push({ name: "UrlKeyedAnonymizedDataCollectionEnabled", type: "REG_DWORD", json: 0, raw: "0" });
  }
  if (request.disableSuggestions) {
    values.push({ name: "SearchSuggestEnabled", type: "REG_DWORD", json: 0, raw: "0" });
  }
  if (extensions.length > 0) {
    const list = extensions.map((ext) => `${ext.chromium.id};${ext.chromium.updateUrl}`);
    values.push({
      name: "ExtensionInstallForcelist",
      type: "REG_MULTI_SZ",
      json: list,
      raw: list.join("\\0"),
    });
  }
  return values;
}

const SHORTCUTS: Record<string, { en: string; fr: string; target: string }> = {
  performance: { en: "Visual performance", fr: "Performances visuelles", target: "SystemPropertiesPerformance.exe" },
  power: { en: "Power options", fr: "Options d'alimentation", target: "powercfg.cpl" },
  network: { en: "Network connections", fr: "Connexions réseau", target: "ncpa.cpl" },
  sound: { en: "Sound", fr: "Son", target: "mmsys.cpl" },
  diskmgmt: { en: "Disk management", fr: "Gestion des disques", target: "diskmgmt.msc" },
  appwiz: { en: "Programs and features", fr: "Programmes et fonctionnalités", target: "appwiz.cpl" },
  services: { en: "Services", fr: "Services", target: "services.msc" },
  taskmgr: { en: "Task manager", fr: "Gestionnaire des tâches", target: "taskmgr.exe" },
  lusrmgr: { en: "Local users and groups", fr: "Utilisateurs et groupes locaux", target: "lusrmgr.msc" },
  netplwiz: { en: "User accounts (netplwiz)", fr: "Comptes d'utilisateurs (netplwiz)", target: "netplwiz.exe" },
  regedit: { en: "Registry editor", fr: "Éditeur de registre", target: "regedit.exe" },
  taskschd: { en: "Task scheduler", fr: "Planificateur de tâches", target: "taskschd.msc" },
};

function downloadText(filename: string, content: string, mime: string): void {
  try {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  } catch {
    // Download unavailable (test environment): the result remains displayed.
  }
}

function buildDemoMarkdown(report: AuditReport, language: Language): string {
  const t = (en: string, fr: string) => tr(language, en, fr);
  const hw = report.hardware;
  const sys = report.system;
  const lic = report.licenses;
  const free = report.disks.reduce((sum, disk) => sum + disk.freeBytes, 0);
  const total = report.disks.reduce((sum, disk) => sum + disk.sizeBytes, 0);
  const lines = [
    t(`# WinOps audit report — Workstation ${sys.hostname}`, `# Rapport d'audit WinOps — Poste ${sys.hostname}`),
    "",
    `- **${t("Generated on", "Généré le")}**: ${new Date(report.generatedAt).toLocaleString(dateLocale(language))}`,
    `- **${t("System", "Système")}**: ${sys.windowsProductName} ${sys.windowsVersion} (build ${sys.buildNumber})`,
    `- **${t("Architecture", "Architecture")}**: ${sys.architecture}`,
    "",
    `## ${t("Summary", "Synthèse")}`,
    "",
    `| ${t("Item", "Élément")} | ${t("Value", "Valeur")} |`,
    "| --- | --- |",
    `| ${t("Processor", "Processeur")} | ${hw.cpu.name} (${hw.cpu.cores} ${t("cores", "cœurs")} / ${hw.cpu.threads} threads) |`,
    `| ${t("Memory", "Mémoire")} | ${formatBytes(hw.ram.totalBytes)} · ${hw.ram.speedMhz} MT/s ${hw.ram.memoryType} |`,
    `| ${t("Storage", "Stockage")} | ${formatBytes(free)} ${t("free of", "libres sur")} ${formatBytes(total)} |`,
    `| ${t("Windows license", "Licence Windows")} | ${lic.windows.status} · ${lic.windows.channel} · ${t("partial key", "clé partielle")} \`${lic.windows.partialKey}\` |`,
    `| Office | ${lic.office.summary} |`,
    "",
    `## ${t("Disks", "Disques")}`,
    "",
    `| ${t("Drive", "Lecteur")} | Volume | ${t("Free", "Libre")} | Total |`,
    "| --- | --- | ---: | ---: |",
    ...report.disks.map(
      (disk) => `| \`${disk.deviceId}\` | ${disk.volumeName || "—"} | ${formatBytes(disk.freeBytes)} | ${formatBytes(disk.sizeBytes)} |`,
    ),
    "",
    `## ${t("System", "Système")}`,
    "",
    `- **${t("Host", "Hôte")}**: ${sys.hostname}`,
    `- **${t("Model", "Modèle")}**: ${sys.manufacturer} ${sys.model}`,
    `- **Windows Update**: ${sys.update.status}`,
    `- **${t("Latest hotfix", "Dernier correctif")}**: ${sys.update.lastHotfixId || "—"}`,
    "",
    t("_Demo report generated locally by WinOps._", "_Rapport de démonstration généré localement par WinOps._"),
    "",
  ];
  return lines.join("\n");
}

function buildDemoHtml(report: AuditReport, language: Language): string {
  const t = (en: string, fr: string) => tr(language, en, fr);
  const escape = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const sys = report.system;
  const hw = report.hardware;
  const lic = report.licenses;
  return `<!doctype html><html lang="${language}"><head><meta charset="utf-8"><title>${t("WinOps report", "Rapport WinOps")} — ${escape(sys.hostname)}</title><style>body{margin:40px auto;max-width:900px;font:14px/1.5 "Segoe UI",Arial,sans-serif;color:#14161A}h1{font-size:24px;margin:0 0 4px}h2{font-size:12px;text-transform:uppercase;letter-spacing:.08em;border-bottom:1px solid #D9DDE3;padding-bottom:6px;margin-top:28px}table{border-collapse:collapse;width:100%;border:1px solid #D9DDE3}td,th{border-bottom:1px solid #E6E9ED;padding:8px 10px;text-align:left}th{background:#F6F7F9;font-size:11px;text-transform:uppercase;color:#5E6673}.muted{color:#5E6673}.ok{color:#15803D;font-weight:600}</style></head><body><h1>${t("WinOps audit report", "Rapport d'audit WinOps")} — ${escape(sys.hostname)}</h1><p class="muted">${escape(sys.windowsProductName)} ${escape(sys.windowsVersion)} · build ${escape(sys.buildNumber)} · ${new Date(report.generatedAt).toLocaleString(dateLocale(language))}</p><h2>${t("Hardware", "Matériel")}</h2><table><tr><th>${t("Item", "Élément")}</th><th>${t("Detail", "Détail")}</th></tr><tr><td>${t("Processor", "Processeur")}</td><td>${escape(hw.cpu.name)} — ${hw.cpu.cores} ${t("cores", "cœurs")} / ${hw.cpu.threads} threads</td></tr><tr><td>${t("Memory", "Mémoire")}</td><td>${formatBytes(hw.ram.totalBytes)} · ${hw.ram.speedMhz} MT/s ${escape(hw.ram.memoryType)}</td></tr>${hw.gpus.map((gpu) => `<tr><td>${t("Graphics card", "Carte graphique")}</td><td>${escape(gpu.name)} — driver ${escape(gpu.driverVersion)}</td></tr>`).join("")}</table><h2>${t("Disks", "Disques")}</h2><table><tr><th>${t("Drive", "Lecteur")}</th><th>Volume</th><th>${t("Free", "Libre")}</th><th>Total</th></tr>${report.disks.map((disk) => `<tr><td>${escape(disk.deviceId)}</td><td>${escape(disk.volumeName || "—")}</td><td>${formatBytes(disk.freeBytes)}</td><td>${formatBytes(disk.sizeBytes)}</td></tr>`).join("")}</table><h2>${t("Licenses", "Licences")}</h2><table><tr><th>${t("Product", "Produit")}</th><th>${t("Status", "Statut")}</th><th>${t("Detail", "Détail")}</th></tr><tr><td>Windows</td><td class="${lic.windows.isActive ? "ok" : ""}">${escape(lic.windows.status)}</td><td>${escape(lic.windows.channel)} · ${t("partial key", "clé partielle")} ${escape(lic.windows.partialKey || "—")}</td></tr><tr><td>Office</td><td>${escape(lic.office.summary)}</td><td>${escape(lic.office.productNames.join(", ") || "—")}</td></tr></table><p class="muted">${t("Demo report generated locally by WinOps.", "Rapport de démonstration généré localement par WinOps.")}</p></body></html>`;
}

class MockBackend implements Backend {
  readonly mode = "demo" as const;
  private language: Language = "en";

  async setLanguage(language: Language): Promise<Language> {
    this.language = language === "fr" ? "fr" : "en";
    return this.language;
  }

  private L(en: string, fr: string): string {
    return this.language === "fr" ? fr : en;
  }

  private seedRollback(): RollbackLog {
    const extension = CONFIG.tweaks.tweaks.find((t) => t.id === "show-file-extensions");
    const gameBar = CONFIG.tweaks.tweaks.find((t) => t.id === "disable-game-bar");
    const news = CONFIG.tweaks.appxAllowlist.find((a) => a.packageFamily === "Microsoft.BingNews_8wekyb3d8bbwe");
    const entries: RollbackEntry[] = [];
    if (extension) {
      entries.push({
        id: "seed-show-file-extensions",
        timestamp: hoursAgo(2.1),
        kind: "tweak",
        target: extension.id,
        label: loc(extension.label, extension.labelFr, this.language),
        risk: extension.risk,
        reverted: false,
        reversible: true,
        changes: buildSeedBackups(extension.id, true),
        note: loc(extension.note, extension.noteFr, this.language) || null,
      });
    }
    if (gameBar) {
      entries.push({
        id: "seed-disable-game-bar",
        timestamp: hoursAgo(1.4),
        kind: "tweak",
        target: gameBar.id,
        label: loc(gameBar.label, gameBar.labelFr, this.language),
        risk: gameBar.risk,
        reverted: false,
        reversible: true,
        changes: buildSeedBackups(gameBar.id, true),
        note: loc(gameBar.note, gameBar.noteFr, this.language) || null,
      });
    }
    entries.push({
      id: "seed-appx-bingnews",
      timestamp: hoursAgo(0.7),
      kind: "appx",
      target: news?.packageFamily ?? "Microsoft.BingNews_8wekyb3d8bbwe",
      label: `Appx · ${news ? loc(news.label, news.labelFr, this.language) : "Microsoft News"}`,
      risk: news?.risk ?? "safe",
      reverted: false,
      reversible: false,
      changes: [],
      note: this.L(
        "Appx removal is not automatically reversible. Reinstall from the Microsoft Store, winget or an offline package.",
        "Suppression Appx non réversible automatiquement. Réinstallation via Microsoft Store, winget ou package offline.",
      ),
    });
    return { version: 1, entries };
  }

  private rollbackLog(): RollbackLog {
    return loadStored<RollbackLog>(STORAGE.rollback, this.seedRollback());
  }

  private saveRollback(log: RollbackLog): void {
    store(STORAGE.rollback, log);
  }

  private appliedSet(): string[] {
    return loadStored<string[]>(STORAGE.applied, ["show-file-extensions", "disable-game-bar"]);
  }

  private saveApplied(applied: string[]): void {
    store(STORAGE.applied, applied);
  }

  private users(): LocalUser[] {
    return loadStored<LocalUser[]>(STORAGE.users, MOCK_USERS);
  }

  private saveUsers(users: LocalUser[]): void {
    store(STORAGE.users, users);
  }

  private localizeUser(user: LocalUser): LocalUser {
    const known: Array<[string, string]> = [
      ["Primary administrator account", "Compte administrateur principal"],
      ["Standard workshop account", "Compte standard pour les interventions"],
      ["Built-in administrator account", "Compte administrateur intégré"],
      ["Built-in guest account", "Compte invité intégré"],
      ["Local account created by WinOps", "Compte local créé par WinOps"],
    ];
    const found = known.find(([en, fr]) => user.description === en || user.description === fr);
    if (found) user.description = this.L(found[0], found[1]);
    if (user.username === "Atelier" && (user.fullName === "Workshop account" || user.fullName === "Compte atelier")) {
      user.fullName = this.L("Workshop account", "Compte atelier");
    }
    return user;
  }

  private policyState(): DemoPolicyState {
    return loadStored<DemoPolicyState>(STORAGE.policy, { hasBackup: false, registryEntries: 0 });
  }

  private dragState(): DragState {
    const enabled = loadStored<boolean>(STORAGE.drag, true);
    return { enabled, value: enabled ? "1" : "0", keyPath: "HKCU\\Control Panel\\Desktop\\DragFullWindows" };
  }

  private demoRestorePoint(requested: boolean): RestorePointOutcome | null {
    if (!requested) return null;
    return {
      requested: true,
      created: true,
      message: this.L(
        "Restore point created: “WinOps - demo” (simulation).",
        "Point de restauration créé : « WinOps - démonstration » (simulation).",
      ),
    };
  }

  private localizeAudit(report: AuditReport): AuditReport {
    const localized = clone(report);
    localized.licenses.windows.status = this.L("Activated", "Activé");
    localized.licenses.office.summary = this.L("Office license active", "Licence Office active");
    for (const license of localized.licenses.office.licenses) {
      license.status = this.L("Activated", "Activé");
    }
    localized.system.update.status = this.L("Windows Update service running", "Service Windows Update actif");
    localized.system.architecture = this.L("64-bit", "64 bits");
    return localized;
  }

  async getAppInfo(): Promise<AppInfo> {
    return {
      version: "0.1.0",
      isAdmin: true,
      isWindows: true,
      hostname: MOCK_AUDIT.system.hostname,
      username: "Maxime",
      dataDir: "C:\\Users\\Maxime\\AppData\\Roaming\\app.winops.desktop",
      rollbackLogPath: "C:\\Users\\Maxime\\AppData\\Roaming\\app.winops.desktop\\rollback-log.json",
    };
  }

  async getConfig(): Promise<ConfigBundle> {
    return clone(CONFIG);
  }

  async runAudit(): Promise<AuditReport> {
    const report = this.localizeAudit(MOCK_AUDIT);
    report.generatedAt = nowIso();
    return report;
  }

  async exportReport(format: ExportFormat, report: AuditReport): Promise<OperationResult> {
    const stamp = nowIso().replace(/\D/g, "").slice(0, 14);
    const ext = format === "html" ? "html" : "md";
    const prefix = this.L("winops-report", "winops-rapport");
    const filename = `${prefix}-${maskProfileName(report.system.hostname)}-${stamp}.${ext}`;
    const content = format === "html" ? buildDemoHtml(report, this.language) : buildDemoMarkdown(report, this.language);
    downloadText(filename, content, format === "html" ? "text/html" : "text/markdown");
    return {
      ok: true,
      title: this.L("Report exported", "Rapport exporté"),
      message: this.L(
        `Report ${format === "html" ? "HTML" : "Markdown"} generated for workstation ${report.system.hostname} (demo).`,
        `Rapport ${format === "html" ? "HTML" : "Markdown"} généré pour le poste ${report.system.hostname} (démo).`,
      ),
      dryRun: false,
      commands: [],
      details: [this.L("Browser download triggered in demo mode.", "Téléchargement navigateur déclenché en mode démo.")],
      path: `C:\\Users\\Maxime\\Documents\\WinOps\\Reports\\${filename}`,
    };
  }

  async relaunchAsAdmin(dryRun: boolean): Promise<OperationResult> {
    const command = "Start-Process -FilePath 'C:\\Program Files\\WinOps\\winops.exe' -Verb RunAs";
    if (dryRun) {
      return {
        ok: true,
        title: this.L("Preview — relaunch as administrator", "Aperçu — relance en administrateur"),
        message: this.L(
          "WinOps would be relaunched via ShellExecute with the \"runas\" verb (demo).",
          "WinOps serait relancé via ShellExecute avec le verbe « runas » (démonstration).",
        ),
        dryRun: true,
        commands: [command],
        details: [],
      };
    }
    return {
      ok: true,
      title: this.L("Already administrator", "Déjà administrateur"),
      message: this.L(
        "WinOps is already running with elevated privileges (demo).",
        "WinOps s'exécute déjà avec des droits élevés (démonstration).",
      ),
      dryRun: false,
      commands: [command],
      details: [],
    };
  }

  async launchShortcut(id: string): Promise<OperationResult> {
    const shortcut = SHORTCUTS[id];
    if (!shortcut) {
      return {
        ok: false,
        title: this.L("Unknown shortcut", "Raccourci inconnu"),
        message: this.L(`Unknown identifier: ${id}`, `Identifiant inconnu : ${id}`),
        dryRun: false,
        commands: [],
        details: [],
      };
    }
    const label = this.L(shortcut.en, shortcut.fr);
    return {
      ok: true,
      title: this.L("Shortcut launched", "Raccourci lancé"),
      message: this.L(
        `Opening ${label} (${shortcut.target}) — simulation in demo mode.`,
        `Ouverture de ${label} (${shortcut.target}) — simulation en mode démo.`,
      ),
      dryRun: false,
      commands: [`cmd.exe /C start "" "${shortcut.target}"`],
      details: [],
    };
  }

  async getDragFullWindows(): Promise<DragState> {
    return this.dragState();
  }

  async setDragFullWindows(enabled: boolean, dryRun: boolean, createRestorePoint: boolean): Promise<OperationResult> {
    const target = enabled ? "1" : "0";
    const change: RegistryChange = {
      hive: "HKCU",
      key: "Control Panel\\Desktop",
      name: "DragFullWindows",
      type: "REG_SZ",
      value: target,
    };
    const commands = [registryCommand(change), "rundll32.exe user32.dll,UpdatePerUserSystemParameters"];
    if (dryRun) {
      return {
        ok: true,
        title: this.L("Preview — DragFullWindows", "Aperçu — DragFullWindows"),
        message: this.L(
          `DragFullWindows would be set to "${target}" (${enabled ? "window contents shown while dragging" : "outline drag only"}).`,
          `DragFullWindows serait défini à « ${target} » (${enabled ? "contenu affiché pendant le déplacement" : "déplacement en contour simple"}).`,
        ),
        dryRun: true,
        commands,
        details: [],
      };
    }
    const current = this.dragState();
    if (current.value === target) {
      return {
        ok: true,
        title: this.L("DragFullWindows unchanged", "DragFullWindows inchangé"),
        message: this.L(
          `DragFullWindows is already set to "${target}".`,
          `DragFullWindows vaut déjà « ${target} ».`,
        ),
        dryRun: false,
        commands,
        details: [],
      };
    }
    const log = this.rollbackLog();
    log.entries.push({
      id: `drag-${Date.now()}`,
      timestamp: nowIso(),
      kind: "shortcut",
      target: "drag-full-windows",
      label: this.L(
        "Window contents while dragging (DragFullWindows)",
        "Contenu des fenêtres pendant le déplacement (DragFullWindows)",
      ),
      risk: "safe",
      reverted: false,
      reversible: true,
      changes: [
        {
          hive: "HKCU",
          key: "Control Panel\\Desktop",
          name: "DragFullWindows",
          existed: true,
          valueType: "REG_SZ",
          originalValue: current.value,
          appliedValue: target,
        },
      ],
    });
    this.saveRollback(log);
    store(STORAGE.drag, enabled);
    return {
      ok: true,
      title: this.L("DragFullWindows updated", "DragFullWindows mis à jour"),
      message: this.L(
        `Window contents while dragging: ${enabled ? "enabled" : "disabled"} (${target}). Original state saved (demo).`,
        `Contenu des fenêtres pendant le déplacement : ${enabled ? "activé" : "désactivé"} (${target}). L'état d'origine est sauvegardé (démo).`,
      ),
      dryRun: false,
      commands,
      details: [],
      restorePoint: this.demoRestorePoint(createRestorePoint),
    };
  }

  async runWinget(
    packages: string[],
    dryRun: boolean,
    createRestorePoint: boolean,
    onLog: (event: WingetLogEvent) => void,
  ): Promise<OperationResult> {
    const known = new Set(CONFIG.apps.apps.map((app) => app.id));
    const invalid = packages.filter((id) => !known.has(id));
    if (packages.length === 0) {
      return {
        ok: false,
        title: this.L("No applications", "Aucune application"),
        message: this.L("Select at least one application.", "Sélectionnez au moins une application."),
        dryRun,
        commands: [],
        details: [],
      };
    }
    if (invalid.length > 0) {
      return {
        ok: false,
        title: this.L("Applications outside catalog", "Applications hors catalogue"),
        message: this.L(`Unknown identifier(s): ${invalid.join(", ")}`, `Identifiant(s) inconnu(s) : ${invalid.join(", ")}`),
        dryRun,
        commands: [],
        details: [],
      };
    }
    const commands = packages.map(wingetInstallCommand);
    if (dryRun) {
      return {
        ok: true,
        title: this.L("Preview — winget install", "Aperçu — installation winget"),
        message: this.L(
          `${packages.length} application(s) would be installed silently, one at a time. No winget command is executed in Dry-Run.`,
          `${packages.length} application(s) seraient installées silencieusement, une par une. Aucune commande winget n'est exécutée en Dry-Run.`,
        ),
        dryRun: true,
        commands,
        details: [],
      };
    }
    const details: string[] = [];
    for (const id of packages) {
      const app = CONFIG.apps.apps.find((item) => item.id === id);
      onLog({ package: id, stream: "status", line: `$ ${wingetInstallCommand(id)}` });
      await sleep(260);
      onLog({
        package: id,
        stream: "stdout",
        line: this.L(
          `Looking up the latest version of ${app?.name ?? id}...`,
          `Recherche de la dernière version de ${app?.name ?? id}...`,
        ),
      });
      await sleep(460);
      onLog({
        package: id,
        stream: "stdout",
        line: this.L(
          `Downloading ${id} (winget source)...`,
          `Téléchargement de ${id} (source winget)...`,
        ),
      });
      await sleep(620);
      onLog({
        package: id,
        stream: "stdout",
        line: this.L("Successfully verified installer hash", "Hachage de l'installateur vérifié avec succès"),
      });
      await sleep(240);
      onLog({
        package: id,
        stream: "stdout",
        line: this.L("Successfully installed", "Installation réussie"),
      });
      onLog({
        package: id,
        stream: "status",
        line: this.L("Done: installation succeeded.", "Terminé : installation réussie."),
      });
      details.push(this.L(`${id}: installed (simulation)`, `${id} : installé (simulation)`));
    }
    return {
      ok: true,
      title: this.L("winget installation complete", "Installation winget terminée"),
      message: this.L(
        `${packages.length} installed · 0 already present · 0 failed.`,
        `${packages.length} installée(s) · 0 déjà présente(s) · 0 échec(s).`,
      ),
      dryRun: false,
      commands,
      details,
      restorePoint: this.demoRestorePoint(createRestorePoint),
    };
  }

  async exportSelection(name: string, packages: string[]): Promise<OperationResult> {
    const filename = `${maskProfileName(name)}.json`;
    const payload = { schemaVersion: 1, name, exportedAt: nowIso(), apps: packages };
    downloadText(filename, `${JSON.stringify(payload, null, 2)}\n`, "application/json");
    return {
      ok: true,
      title: this.L("Selection exported", "Sélection exportée"),
      message: this.L(
        `${packages.length} application(s) exported to JSON (demo).`,
        `${packages.length} application(s) exportée(s) en JSON (démo).`,
      ),
      dryRun: false,
      commands: [],
      details: [this.L("Browser download triggered in demo mode.", "Téléchargement navigateur déclenché en mode démo.")],
      path: `C:\\Users\\Maxime\\Documents\\WinOps\\Exports\\${filename}`,
      data: payload,
    };
  }

  async getLicenseReport(): Promise<LicensesInfo> {
    return clone(this.localizeAudit(MOCK_AUDIT).licenses);
  }

  private validatePolicyRequest(request: BrowserPolicyRequest): void {
    for (const target of request.targets) {
      if (!["firefox", "chrome", "brave", "edge"].includes(target)) {
        throw new Error(this.L(`Unknown browser target: "${target}".`, `Cible navigateur inconnue : « ${target} ».`));
      }
    }
    for (const id of request.extensions) {
      if (!CONFIG.browsers.extensions.some((ext) => ext.id === id)) {
        throw new Error(
          this.L(
            `Unknown extension in config/browsers.json: "${id}".`,
            `Extension inconnue dans config/browsers.json : « ${id} ».`,
          ),
        );
      }
    }
  }

  private buildPolicyPreview(request: BrowserPolicyRequest): BrowserPolicyPreview {
    this.validatePolicyRequest(request);
    const targets = [...new Set(request.targets)];
    const extensions = CONFIG.browsers.extensions.filter((ext) => request.extensions.includes(ext.id));
    const panes: PolicyPane[] = [];
    const commands: string[] = [];
    const summary: string[] = [];
    const labels: Record<string, string> = { firefox: "Firefox", chrome: "Chrome", brave: "Brave", edge: "Edge" };
    summary.push(
      targets.length === 0
        ? this.L("No target selected", "Aucune cible sélectionnée")
        : this.L(`Targets: ${targets.map((t) => labels[t]).join(", ")}`, `Cibles : ${targets.map((t) => labels[t]).join(", ")}`),
    );

    if (targets.includes("firefox")) {
      const content = buildFirefoxPolicies(request);
      commands.push(`Set-Content -Path '${FIREFOX_PATH}' -Encoding UTF8 -Value @'\n${content}\n'@`);
      panes.push({ id: "firefox", label: "Firefox · policies.json", pathHint: FIREFOX_PATH, content });
    }

    const chromiumTargets = targets.filter((target) => target !== "firefox");
    if (chromiumTargets.length > 0) {
      const values = chromiumValueList(request);
      const document: Record<string, unknown> = {};
      const hints: string[] = [];
      for (const target of chromiumTargets) {
        const def = CHROMIUM_KEYS[target];
        const keyValues: Record<string, unknown> = {};
        for (const value of values) {
          keyValues[value.name] = value.json;
          commands.push(regAdd("HKLM", def.key, value.name, value.type, value.raw));
        }
        document[`HKLM\\${def.key} (${def.label})`] = keyValues;
        hints.push(`HKLM\\${def.key}`);
      }
      panes.push({
        id: "chromium",
        label: this.L("Chromium · registry", "Chromium · registre"),
        pathHint: hints.join("  ·  "),
        content: JSON.stringify(document, null, 2),
      });
    }

    if (extensions.length > 0) {
      summary.push(
        this.L(
          `Extensions: ${extensions.map((ext) => ext.name).join(", ")}`,
          `Extensions : ${extensions.map((ext) => ext.name).join(", ")}`,
        ),
      );
    }
    if (request.disableTelemetry) summary.push(this.L("Telemetry disabled", "Télémétrie désactivée"));
    if (request.disableSuggestions) summary.push(this.L("Suggestions disabled", "Suggestions désactivées"));
    return { panes, commands, summary };
  }

  async previewBrowserPolicies(request: BrowserPolicyRequest): Promise<BrowserPolicyPreview> {
    return this.buildPolicyPreview(request);
  }

  async getBrowserPolicyState(): Promise<BrowserPolicyState> {
    return clone(this.policyState());
  }

  async applyBrowserPolicies(
    request: BrowserPolicyRequest,
    dryRun: boolean,
    createRestorePoint: boolean,
  ): Promise<OperationResult> {
    const preview = this.buildPolicyPreview(request);
    if (request.targets.length === 0) {
      return {
        ok: false,
        title: this.L("No target", "Aucune cible"),
        message: this.L("Select at least one target browser.", "Sélectionnez au moins un navigateur cible."),
        dryRun,
        commands: preview.commands,
        details: [],
      };
    }
    if (dryRun) {
      return {
        ok: true,
        title: this.L("Preview — browser policies", "Aperçu — policies navigateurs"),
        message: this.L(
          "The files and registry keys below would be written. A backup of the existing state would be created before any writes.",
          "Les fichiers et clés de registre ci-dessous seraient écrits. Une sauvegarde de l'état existant serait créée avant toute écriture.",
        ),
        dryRun: true,
        commands: preview.commands,
        details: preview.summary,
      };
    }
    const targets = [...new Set(request.targets)];
    const chromiumCount = targets.filter((t) => t !== "firefox").length;
    const valueCount = chromiumValueList(request).length;
    const previous = this.policyState();
    this.validatePolicyRequest(request);
    const state: DemoPolicyState = {
      hasBackup: true,
      createdAt: previous.hasBackup && previous.createdAt ? previous.createdAt : nowIso(),
      firefoxPath: targets.includes("firefox") ? FIREFOX_PATH : previous.firefoxPath ?? null,
      firefoxExisted: targets.includes("firefox") ? false : previous.firefoxExisted ?? null,
      registryEntries: chromiumCount * valueCount + (previous.registryEntries ?? 0),
    };
    store(STORAGE.policy, state);
    return {
      ok: true,
      title: this.L("Browser policies applied", "Policies navigateurs appliquées"),
      message: this.L(
        `${targets.length} target(s) configured (${chromiumCount} Chromium · ${chromiumCount * valueCount} registry value(s)) — simulation in demo mode.`,
        `${targets.length} cible(s) configurée(s) (${chromiumCount} Chromium · ${chromiumCount * valueCount} valeur(s) de registre) — simulation en mode démo.`,
      ),
      dryRun: false,
      commands: preview.commands,
      details: preview.summary,
      restorePoint: this.demoRestorePoint(createRestorePoint),
    };
  }

  async revertBrowserPolicies(dryRun: boolean, createRestorePoint: boolean): Promise<OperationResult> {
    const state = this.policyState();
    if (!state.hasBackup) {
      return {
        ok: true,
        title: this.L("No backup", "Aucune sauvegarde"),
        message: this.L("No browser policy saved: nothing to restore.", "Aucune policy navigateur sauvegardée : rien à restaurer."),
        dryRun,
        commands: [],
        details: [],
      };
    }
    const commands = [
      `Remove-Item -LiteralPath '${state.firefoxPath ?? FIREFOX_PATH}' -Force`,
      "reg.exe delete \"HKLM\\SOFTWARE\\Policies\\...\" /v \"...\" /f",
    ];
    if (dryRun) {
      return {
        ok: true,
        title: this.L("Preview — revert policies", "Aperçu — revert policies"),
        message: this.L(
          "The saved state would be restored. No real writes in Dry-Run.",
          "L'état sauvegardé serait restauré. Aucune écriture réelle en Dry-Run.",
        ),
        dryRun: true,
        commands,
        details: [],
      };
    }
    store(STORAGE.policy, { hasBackup: false, registryEntries: 0 } satisfies DemoPolicyState);
    return {
      ok: true,
      title: this.L("Browser policies restored", "Policies navigateurs restaurées"),
      message: this.L(
        "Firefox file and registry keys restored to their original state (simulation in demo mode).",
        "Fichier Firefox et clés de registre restaurés vers leur état d'origine (simulation en mode démo).",
      ),
      dryRun: false,
      commands,
      details: [],
      restorePoint: this.demoRestorePoint(createRestorePoint),
    };
  }

  async listUsers(): Promise<LocalUser[]> {
    return clone(this.users().map((user) => this.localizeUser(user)));
  }

  async createLocalUser(request: CreateUserRequest, dryRun: boolean): Promise<OperationResult> {
    const username = request.username.trim();
    const fullName = request.fullName.trim();
    const role = request.role;
    const accountDescription = this.L("Local account created by WinOps", "Compte local créé par WinOps");
    const commands: string[] = [];
    let create = `New-LocalUser -Name '${username}' -Password (ConvertTo-SecureString $env:WINOPS_NEW_USER_PASSWORD -AsPlainText -Force) -Description '${accountDescription}' -AccountNeverExpires`;
    if (fullName) create += ` -FullName '${fullName.replace(/'/g, "''")}'`;
    commands.push(create);
    if (role === "admin") {
      commands.push(`$group = Get-LocalGroup -SID 'S-1-5-32-544'; Add-LocalGroupMember -Group $group -Member '${username}'`);
    }
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,19}$/.test(username) || username.endsWith(".")) {
      return {
        ok: false,
        title: this.L("Invalid fields", "Champs invalides"),
        message: this.L(
          "Invalid username: 1 to 20 characters (letters, digits, dot, hyphen, underscore).",
          "Nom d'utilisateur invalide : 1 à 20 caractères (lettres, chiffres, point, tiret, underscore).",
        ),
        dryRun,
        commands: [],
        details: [],
      };
    }
    if (request.password.length < 8) {
      return {
        ok: false,
        title: this.L("Invalid fields", "Champs invalides"),
        message: this.L("Password must be at least 8 characters.", "Le mot de passe doit contenir au moins 8 caractères."),
        dryRun,
        commands: [],
        details: [],
      };
    }
    if (dryRun) {
      return {
        ok: true,
        title: this.L("Preview — local account creation", "Aperçu — création du compte local"),
        message: this.L(
          `Local account "${username}" (${role === "admin" ? "administrator" : "standard"}) would be created. The password would be passed via an environment variable, never as an argument.`,
          `Le compte local « ${username} » (${role === "admin" ? "administrateur" : "standard"}) serait créé. Le mot de passe serait transmis par variable d'environnement, jamais en argument.`,
        ),
        dryRun: true,
        commands,
        details: [this.L("No account is created in Dry-Run mode.", "Aucun compte n'est créé en mode Dry-Run.")],
      };
    }
    const users = this.users().map((user) => this.localizeUser(user));
    if (users.some((user) => user.username.toLowerCase() === username.toLowerCase())) {
      return {
        ok: false,
        title: this.L("Account creation failed", "Création du compte impossible"),
        message: this.L(
          `Windows refused to create "${username}": a local account already uses that name.`,
          `Windows a refusé la création de « ${username} » : un compte local porte déjà ce nom.`,
        ),
        dryRun: false,
        commands,
        details: [],
      };
    }
    users.push({
      username,
      fullName,
      enabled: true,
      isAdmin: role === "admin",
      description: accountDescription,
      lastLogon: null,
    });
    this.saveUsers(users);
    return {
      ok: true,
      title: this.L("Local account created", "Compte local créé"),
      message: this.L(
        `Account "${username}" was created with the ${role === "admin" ? "Administrator" : "Standard"} role (demo).`,
        `Le compte « ${username} » a été créé avec le rôle ${role === "admin" ? "Administrateur" : "Standard"} (démonstration).`,
      ),
      dryRun: false,
      commands,
      details: [
        role === "admin"
          ? this.L(
              "The account is a member of the Administrators group (S-1-5-32-544).",
              "Le compte est membre du groupe Administrateurs (S-1-5-32-544).",
            )
          : this.L("The account is a standard user account.", "Le compte est un compte utilisateur standard."),
      ],
    };
  }

  async getRollbackLog(): Promise<RollbackLog> {
    return this.rollbackLog();
  }

  async getTweakStates(): Promise<TweakState[]> {
    const applied = new Set(this.appliedSet());
    return CONFIG.tweaks.tweaks.map((tweak) => ({ id: tweak.id, applied: applied.has(tweak.id) }));
  }

  private restoreCommands(entry: RollbackEntry): string[] {
    return entry.changes.map((change) => {
      if (change.existed) {
        return regAdd(change.hive, change.key, change.name, change.valueType ?? "REG_SZ", change.originalValue ?? "");
      }
      return `reg.exe delete "${change.hive}\\${change.key}" /v "${change.name}" /f`;
    });
  }

  async applyTweak(id: string, dryRun: boolean, createRestorePoint: boolean): Promise<OperationResult> {
    const tweak: Tweak | undefined = CONFIG.tweaks.tweaks.find((item) => item.id === id);
    if (!tweak) {
      return {
        ok: false,
        title: this.L("Unknown tweak", "Tweak inconnu"),
        message: this.L(`No tweak declared with identifier "${id}".`, `Aucun tweak déclaré avec l'identifiant « ${id} ».`),
        dryRun,
        commands: [],
        details: [],
      };
    }
    const tweakLabel = loc(tweak.label, tweak.labelFr, this.language);
    const tweakNote = loc(tweak.note, tweak.noteFr, this.language) || null;
    const commands = tweak.apply.map(registryCommand);
    if (dryRun) {
      return {
        ok: true,
        title: this.L(`Preview — ${tweakLabel}`, `Aperçu — ${tweakLabel}`),
        message: this.L(
          `${tweak.apply.length} registry value(s) would be written (risk ${riskLabel(tweak.risk).toLowerCase()}). The original state would be saved to rollback-log.json before writing.`,
          `${tweak.apply.length} valeur(s) de registre seraient écrites (risque ${riskLabel(tweak.risk).toLowerCase()}). L'état d'origine serait sauvegardé dans rollback-log.json avant écriture.`,
        ),
        dryRun: true,
        commands,
        details: [],
      };
    }
    const applied = new Set(this.appliedSet());
    if (applied.has(tweak.id)) {
      return {
        ok: true,
        title: this.L("Tweak already applied", "Tweak déjà appliqué"),
        message: this.L(
          `The values for "${tweakLabel}" are already present. No write performed.`,
          `Les valeurs de « ${tweakLabel} » sont déjà présentes. Aucune écriture effectuée.`,
        ),
        dryRun: false,
        commands,
        details: [],
      };
    }
    const log = this.rollbackLog();
    const entryId = `tweak-${Date.now()}`;
    const changes: RegistryBackup[] = tweak.apply.map((change, index) => {
      const revert = tweak.revert.find((item) => item.key === change.key && item.name === change.name) ?? tweak.revert[index];
      return {
        hive: change.hive,
        key: change.key,
        name: change.name,
        existed: Boolean(revert),
        valueType: change.type,
        originalValue: revert?.value ?? null,
        appliedValue: change.value,
      };
    });
    log.entries.push({
      id: entryId,
      timestamp: nowIso(),
      kind: "tweak",
      target: tweak.id,
      label: tweakLabel,
      risk: tweak.risk,
      reverted: false,
      reversible: true,
      changes,
      note: tweakNote,
    });
    applied.add(tweak.id);
    this.saveRollback(log);
    this.saveApplied([...applied]);
    const details: string[] = [];
    if (tweakNote) {
      details.push(this.L(`${tweakNote} (simulation in demo mode)`, `${tweakNote} (simulation en mode démo)`));
    }
    return {
      ok: true,
      title: this.L("Tweak applied", "Tweak appliqué"),
      message: this.L(
        `"${tweakLabel}" applied (${tweak.apply.length} value(s)). Original state recorded in rollback-log.json (demo).`,
        `« ${tweakLabel} » appliqué (${tweak.apply.length} valeur(s)). L'état d'origine est enregistré dans rollback-log.json (démonstration).`,
      ),
      dryRun: false,
      commands,
      details,
      restorePoint: this.demoRestorePoint(createRestorePoint),
      data: { entryId, tweakId: tweak.id },
    };
  }

  async rollback(entryId: string | null, dryRun: boolean, createRestorePoint: boolean): Promise<OperationResult> {
    const log = this.rollbackLog();
    let selected: RollbackEntry[];
    if (entryId) {
      const found = log.entries.find((entry) => entry.id === entryId);
      if (!found) {
        return {
          ok: false,
          title: this.L("Entry not found", "Entrée introuvable"),
          message: this.L(
            "This rollback log entry no longer exists.",
            "Cette entrée du journal de rollback n'existe plus.",
          ),
          dryRun,
          commands: [],
          details: [],
        };
      }
      if (found.reverted) {
        return {
          ok: true,
          title: this.L("Nothing to restore", "Rien à restaurer"),
          message: this.L("This change is already reverted.", "Cette modification est déjà restaurée."),
          dryRun,
          commands: [],
          details: [],
        };
      }
      selected = [found];
    } else {
      selected = [...log.entries].reverse().filter((entry) => !entry.reverted);
    }
    if (selected.length === 0) {
      return {
        ok: true,
        title: this.L("Nothing to restore", "Rien à restaurer"),
        message: this.L("All changes are already reverted.", "Toutes les modifications sont déjà restaurées."),
        dryRun,
        commands: [],
        details: [],
      };
    }
    const skipped = selected
      .filter((entry) => !entry.reversible || entry.changes.length === 0)
      .map((entry) => this.L(`${entry.label}: not automatically reversible`, `${entry.label} : non réversible automatiquement`));
    const reversible = selected.filter((entry) => entry.reversible && entry.changes.length > 0);
    if (entryId && reversible.length === 0) {
      return {
        ok: false,
        title: this.L("Rollback impossible", "Rollback impossible"),
        message: this.L(
          "This change (Appx removal) is not automatically reversible. Reinstall the application from the Microsoft Store, winget or an offline package.",
          "Cette modification (suppression Appx) n'est pas réversible automatiquement. Réinstallez l'application depuis le Microsoft Store, winget ou un package offline.",
        ),
        dryRun,
        commands: [],
        details: [],
      };
    }
    if (reversible.length === 0) {
      return {
        ok: true,
        title: this.L("Nothing to restore automatically", "Rien à restaurer automatiquement"),
        message: this.L(
          "Pending changes (Appx) are not automatically reversible.",
          "Les modifications en attente (Appx) ne sont pas réversibles automatiquement.",
        ),
        dryRun,
        commands: [],
        details: skipped,
      };
    }
    const commands = reversible.flatMap((entry) => this.restoreCommands(entry));
    if (dryRun) {
      return {
        ok: true,
        title: this.L("Preview — rollback", "Aperçu — rollback"),
        message: this.L(
          `${reversible.length} change(s) would be restored to their original state (${commands.length} registry value(s)). No real write in Dry-Run.`,
          `${reversible.length} modification(s) seraient restaurées vers leur état d'origine (${commands.length} valeur(s) de registre). Aucune écriture réelle en Dry-Run.`,
        ),
        dryRun: true,
        commands,
        details: skipped,
      };
    }
    const applied = new Set(this.appliedSet());
    for (const entry of reversible) {
      entry.reverted = true;
      entry.revertedAt = nowIso();
      if (entry.kind === "tweak") applied.delete(entry.target);
    }
    this.saveRollback(log);
    this.saveApplied([...applied]);
    const ok = true;
    return {
      ok,
      title:
        skipped.length > 0
          ? this.L("Rollback complete (Appx skipped)", "Rollback terminé (Appx ignorés)")
          : this.L("Rollback complete", "Rollback terminé"),
      message: this.L(
        `${reversible.length} change(s) restored to their original state (demo).`,
        `${reversible.length} modification(s) restaurée(s) vers leur état d'origine (démonstration).`,
      ),
      dryRun: false,
      commands,
      details: skipped,
      restorePoint: this.demoRestorePoint(createRestorePoint),
      data: { restoredEntries: reversible.map((entry) => entry.label), failures: [] },
    };
  }

  async removeAppx(packageFamilyNames: string[], dryRun: boolean, createRestorePoint: boolean): Promise<OperationResult> {
    const families = [...new Set(packageFamilyNames)];
    if (families.length === 0) {
      return {
        ok: false,
        title: this.L("No package", "Aucun package"),
        message: this.L("Select at least one package from the allowlist.", "Sélectionnez au moins un package de l'allowlist."),
        dryRun,
        commands: [],
        details: [],
      };
    }
    const allowlist = new Map(CONFIG.tweaks.appxAllowlist.map((entry: AppxEntry) => [entry.packageFamily, entry]));
    const refused = families.filter((family) => !allowlist.has(family));
    if (refused.length > 0) {
      return {
        ok: false,
        title: this.L("Removal refused", "Suppression refusée"),
        message: this.L(
          `Package(s) outside the allowlist: ${refused.join(", ")}. No removal was performed.`,
          `Package(s) hors allowlist : ${refused.join(", ")}. Aucune suppression n'a été effectuée.`,
        ),
        dryRun,
        commands: [],
        details: [],
      };
    }
    const commands = debloatCommands(families);
    if (dryRun) {
      return {
        ok: true,
        title: this.L("Preview — Appx removal", "Aperçu — suppression Appx"),
        message: this.L(
          `${families.length} allowlist package(s) would be removed for all accounts, along with their provisioning. Not automatically reversible.`,
          `${families.length} package(s) de l'allowlist seraient retirés pour tous les comptes, ainsi que leur provisioning. Suppression non réversible automatiquement.`,
        ),
        dryRun: true,
        commands,
        details: [],
      };
    }
    const log = this.rollbackLog();
    const existing = new Set(log.entries.filter((entry) => entry.kind === "appx" && !entry.reverted).map((entry) => entry.target));
    let added = 0;
    for (const family of families) {
      if (existing.has(family)) continue;
      const meta = allowlist.get(family)!;
      log.entries.push({
        id: `appx-${family}-${Date.now() + added}`,
        timestamp: nowIso(),
        kind: "appx",
        target: family,
        label: `Appx · ${loc(meta.label, meta.labelFr, this.language)}`,
        risk: meta.risk as Risk,
        reverted: false,
        reversible: false,
        changes: [],
        note: this.L(
          "Appx removal is not automatically reversible. Reinstall from the Microsoft Store, winget or an offline package.",
          "Suppression Appx non réversible automatiquement. Réinstallation via Microsoft Store, winget ou package offline.",
        ),
      });
      added += 1;
    }
    this.saveRollback(log);
    return {
      ok: true,
      title: this.L("Debloat complete", "Debloat terminé"),
      message: this.L(
        `${families.length} package(s) removed for all accounts (simulation in demo mode).`,
        `${families.length} package(s) retiré(s) pour tous les comptes (simulation en mode démo).`,
      ),
      dryRun: false,
      commands,
      details: [
        this.L(`${families.length} family(ies) processed`, `${families.length} famille(s) traitée(s)`),
        this.L("Not automatically reversible.", "Suppression non réversible automatiquement."),
      ],
      restorePoint: this.demoRestorePoint(createRestorePoint),
      data: { removed: families, families },
    };
  }
}

export const mockBackend: Backend = new MockBackend();
