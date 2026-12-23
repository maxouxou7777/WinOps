export type Risk = "safe" | "moderate" | "destructive";

export type PageId = "audit" | "shortcuts" | "installer" | "browsers" | "users" | "tweaks";

export type ExportFormat = "html" | "markdown";

/* -------------------------------------------------------------------------- */
/* Application & configuration                                                */
/* -------------------------------------------------------------------------- */

export interface AppInfo {
  version: string;
  isAdmin: boolean;
  isWindows: boolean;
  hostname: string;
  username: string;
  dataDir: string;
  rollbackLogPath: string;
}

export interface Category {
  id: string;
  label: string;
  description: string;
  labelFr?: string;
  descriptionFr?: string;
}

export interface CatalogApp {
  id: string;
  name: string;
  publisher: string;
  category: string;
  description: string;
  descriptionFr?: string;
  tags: string[];
  recommended: boolean;
}

export interface AppsConfig {
  schemaVersion: number;
  updatedAt: string;
  categories: Category[];
  apps: CatalogApp[];
}

export interface Profile {
  id: string;
  name: string;
  description: string;
  nameFr?: string;
  descriptionFr?: string;
  apps: string[];
}

export interface RegistryChange {
  hive: string;
  key: string;
  name: string;
  type: string;
  value: string;
}

export interface Tweak {
  id: string;
  label: string;
  description: string;
  category: string;
  risk: Risk;
  requiresAdmin: boolean;
  apply: RegistryChange[];
  revert: RegistryChange[];
  note?: string | null;
  labelFr?: string;
  descriptionFr?: string;
  categoryFr?: string;
  noteFr?: string | null;
}

export interface AppxEntry {
  packageFamily: string;
  label: string;
  description: string;
  risk: Risk;
  recommended: boolean;
  labelFr?: string;
  descriptionFr?: string;
}

export interface TweaksConfig {
  schemaVersion: number;
  tweaks: Tweak[];
  appxAllowlist: AppxEntry[];
}

export interface FirefoxExtensionDef {
  id: string;
  url: string;
}

export interface ChromiumExtensionDef {
  id: string;
  updateUrl: string;
}

export interface ExtensionDef {
  id: string;
  name: string;
  description: string;
  descriptionFr?: string;
  firefox: FirefoxExtensionDef;
  chromium: ChromiumExtensionDef;
}

export interface BrowsersConfig {
  schemaVersion: number;
  extensions: ExtensionDef[];
}

export interface ConfigBundle {
  apps: AppsConfig;
  profiles: Profile[];
  tweaks: TweaksConfig;
  browsers: BrowsersConfig;
}

/* -------------------------------------------------------------------------- */
/* Opérations                                                                 */
/* -------------------------------------------------------------------------- */

export interface RestorePointOutcome {
  requested: boolean;
  created: boolean;
  message: string;
}

export interface OperationResult {
  ok: boolean;
  title: string;
  message: string;
  dryRun: boolean;
  commands: string[];
  details: string[];
  path?: string | null;
  restorePoint?: RestorePointOutcome | null;
  data?: unknown;
}

/* -------------------------------------------------------------------------- */
/* Audit                                                                      */
/* -------------------------------------------------------------------------- */

export interface CpuInfo {
  name: string;
  manufacturer: string;
  cores: number;
  threads: number;
  maxClockMhz: number;
}

export interface RamModule {
  capacityBytes: number;
  speedMhz: number;
  manufacturer: string;
  partNumber: string;
  memoryType: string;
}

export interface RamInfo {
  totalBytes: number;
  speedMhz: number;
  memoryType: string;
  moduleCount: number;
  modules: RamModule[];
}

export interface GpuInfo {
  name: string;
  driverVersion: string;
  driverDate?: string | null;
  vramBytes: number;
}

export interface HardwareInfo {
  cpu: CpuInfo;
  ram: RamInfo;
  gpus: GpuInfo[];
}

export interface DiskInfo {
  deviceId: string;
  volumeName: string;
  fileSystem: string;
  sizeBytes: number;
  freeBytes: number;
}

export interface UpdateInfo {
  status: string;
  tone: "ok" | "warning" | "error" | string;
  serviceState: string;
  startType: string;
  autoUpdateDisabled: boolean;
  pendingReboot: boolean;
  lastHotfixId: string;
  lastHotfixDate?: string | null;
}

export interface SystemInfo {
  windowsProductName: string;
  windowsVersion: string;
  buildNumber: string;
  architecture: string;
  hostname: string;
  username: string;
  uptimeSeconds: number;
  installDate?: string | null;
  manufacturer: string;
  model: string;
  update: UpdateInfo;
}

export interface WindowsLicense {
  status: string;
  statusCode: number;
  isActive: boolean;
  channel: string;
  partialKey: string;
  productName: string;
  description: string;
}

export interface OfficeLicenseEntry {
  name: string;
  description: string;
  status: string;
  partialKey: string;
  channel: string;
}

export interface OfficeLicense {
  installed: boolean;
  status: "licensed" | "unlicensed" | "unknown" | "not_installed" | string;
  summary: string;
  productNames: string[];
  version: string;
  platform: string;
  licenses: OfficeLicenseEntry[];
}

export interface LicensesInfo {
  windows: WindowsLicense;
  office: OfficeLicense;
}

export interface AuditReport {
  generatedAt: string;
  hardware: HardwareInfo;
  disks: DiskInfo[];
  system: SystemInfo;
  licenses: LicensesInfo;
}

/* -------------------------------------------------------------------------- */
/* Raccourcis                                                                 */
/* -------------------------------------------------------------------------- */

export interface DragState {
  enabled: boolean;
  value: string;
  keyPath: string;
}

/* -------------------------------------------------------------------------- */
/* winget                                                                     */
/* -------------------------------------------------------------------------- */

export interface WingetLogEvent {
  package: string;
  stream: "stdout" | "stderr" | "status" | string;
  line: string;
}

/* -------------------------------------------------------------------------- */
/* Rollback, tweaks & Appx                                                    */
/* -------------------------------------------------------------------------- */

export interface RegistryBackup {
  hive: string;
  key: string;
  name: string;
  existed: boolean;
  valueType?: string | null;
  originalValue?: string | null;
  appliedValue?: string | null;
  rawType?: number | null;
  rawBytes?: string | null;
}

export interface RollbackEntry {
  id: string;
  timestamp: string;
  kind: "tweak" | "shortcut" | "appx" | string;
  target: string;
  label: string;
  risk: Risk | string;
  reverted: boolean;
  revertedAt?: string | null;
  reversible: boolean;
  changes: RegistryBackup[];
  note?: string | null;
}

export interface RollbackLog {
  version: number;
  entries: RollbackEntry[];
}

export interface TweakState {
  id: string;
  applied: boolean;
}

/* -------------------------------------------------------------------------- */
/* Navigateurs                                                                */
/* -------------------------------------------------------------------------- */

export type BrowserTarget = "firefox" | "chrome" | "brave" | "edge";

export interface BrowserPolicyRequest {
  targets: BrowserTarget[];
  extensions: string[];
  disableTelemetry: boolean;
  disableSuggestions: boolean;
}

export interface PolicyPane {
  id: string;
  label: string;
  pathHint: string;
  content: string;
}

export interface BrowserPolicyPreview {
  panes: PolicyPane[];
  commands: string[];
  summary: string[];
}

export interface BrowserPolicyState {
  hasBackup: boolean;
  createdAt?: string | null;
  firefoxPath?: string | null;
  firefoxExisted?: boolean | null;
  registryEntries: number;
}

/* -------------------------------------------------------------------------- */
/* Comptes locaux                                                             */
/* -------------------------------------------------------------------------- */

export interface LocalUser {
  username: string;
  fullName: string;
  enabled: boolean;
  isAdmin: boolean;
  description: string;
  lastLogon?: string | null;
}

export interface CreateUserRequest {
  username: string;
  fullName: string;
  password: string;
  role: "standard" | "admin";
}
