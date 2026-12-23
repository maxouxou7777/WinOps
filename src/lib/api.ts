import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { mockBackend } from "./mock";
import type { Language } from "./i18n";
import type {
  AppInfo,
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
  RollbackLog,
  TweakState,
  WingetLogEvent,
} from "./types";

export interface Backend {
  readonly mode: "native" | "demo";
  setLanguage(language: Language): Promise<Language>;
  getAppInfo(): Promise<AppInfo>;
  getConfig(): Promise<ConfigBundle>;
  runAudit(): Promise<AuditReport>;
  exportReport(format: ExportFormat, report: AuditReport): Promise<OperationResult>;
  relaunchAsAdmin(dryRun: boolean): Promise<OperationResult>;
  launchShortcut(id: string): Promise<OperationResult>;
  getDragFullWindows(): Promise<DragState>;
  setDragFullWindows(enabled: boolean, dryRun: boolean, createRestorePoint: boolean): Promise<OperationResult>;
  runWinget(
    packages: string[],
    dryRun: boolean,
    createRestorePoint: boolean,
    onLog: (event: WingetLogEvent) => void,
  ): Promise<OperationResult>;
  exportSelection(name: string, packages: string[]): Promise<OperationResult>;
  getLicenseReport(): Promise<LicensesInfo>;
  previewBrowserPolicies(request: BrowserPolicyRequest): Promise<BrowserPolicyPreview>;
  getBrowserPolicyState(): Promise<BrowserPolicyState>;
  applyBrowserPolicies(
    request: BrowserPolicyRequest,
    dryRun: boolean,
    createRestorePoint: boolean,
  ): Promise<OperationResult>;
  revertBrowserPolicies(dryRun: boolean, createRestorePoint: boolean): Promise<OperationResult>;
  listUsers(): Promise<LocalUser[]>;
  createLocalUser(request: CreateUserRequest, dryRun: boolean): Promise<OperationResult>;
  getRollbackLog(): Promise<RollbackLog>;
  getTweakStates(): Promise<TweakState[]>;
  applyTweak(id: string, dryRun: boolean, createRestorePoint: boolean): Promise<OperationResult>;
  rollback(entryId: string | null, dryRun: boolean, createRestorePoint: boolean): Promise<OperationResult>;
  removeAppx(packageFamilyNames: string[], dryRun: boolean, createRestorePoint: boolean): Promise<OperationResult>;
}

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

class TauriBackend implements Backend {
  readonly mode = "native" as const;

  setLanguage(language: Language) {
    return invoke<Language>("set_language", { language });
  }

  getAppInfo() {
    return invoke<AppInfo>("get_app_info");
  }

  getConfig() {
    return invoke<ConfigBundle>("get_config");
  }

  runAudit() {
    return invoke<AuditReport>("run_audit");
  }

  exportReport(format: ExportFormat, report: AuditReport) {
    return invoke<OperationResult>("export_report", { format, report });
  }

  relaunchAsAdmin(dryRun: boolean) {
    return invoke<OperationResult>("relaunch_as_admin", { dryRun });
  }

  launchShortcut(id: string) {
    return invoke<OperationResult>("launch_shortcut", { id });
  }

  getDragFullWindows() {
    return invoke<DragState>("get_drag_full_windows");
  }

  setDragFullWindows(enabled: boolean, dryRun: boolean, createRestorePoint: boolean) {
    return invoke<OperationResult>("set_drag_full_windows", { enabled, dryRun, createRestorePoint });
  }

  async runWinget(
    packages: string[],
    dryRun: boolean,
    createRestorePoint: boolean,
    onLog: (event: WingetLogEvent) => void,
  ): Promise<OperationResult> {
    let unlisten: UnlistenFn | null = null;
    if (!dryRun) {
      unlisten = await listen<WingetLogEvent>("winget-log", (event) => onLog(event.payload));
    }
    try {
      return await invoke<OperationResult>("run_winget", { packages, dryRun, createRestorePoint });
    } finally {
      if (unlisten) unlisten();
    }
  }

  exportSelection(name: string, packages: string[]) {
    return invoke<OperationResult>("export_selection", { name, packages });
  }

  getLicenseReport() {
    return invoke<LicensesInfo>("get_license_report");
  }

  previewBrowserPolicies(request: BrowserPolicyRequest) {
    return invoke<BrowserPolicyPreview>("preview_browser_policies", { request });
  }

  getBrowserPolicyState() {
    return invoke<BrowserPolicyState>("get_browser_policy_state");
  }

  applyBrowserPolicies(request: BrowserPolicyRequest, dryRun: boolean, createRestorePoint: boolean) {
    return invoke<OperationResult>("apply_browser_policies", { request, dryRun, createRestorePoint });
  }

  revertBrowserPolicies(dryRun: boolean, createRestorePoint: boolean) {
    return invoke<OperationResult>("revert_browser_policies", { dryRun, createRestorePoint });
  }

  listUsers() {
    return invoke<LocalUser[]>("list_users");
  }

  createLocalUser(request: CreateUserRequest, dryRun: boolean) {
    return invoke<OperationResult>("create_local_user", { request, dryRun });
  }

  getRollbackLog() {
    return invoke<RollbackLog>("get_rollback_log");
  }

  getTweakStates() {
    return invoke<TweakState[]>("get_tweak_states");
  }

  applyTweak(id: string, dryRun: boolean, createRestorePoint: boolean) {
    return invoke<OperationResult>("apply_tweak", { id, dryRun, createRestorePoint });
  }

  rollback(entryId: string | null, dryRun: boolean, createRestorePoint: boolean) {
    return invoke<OperationResult>("rollback", { entryId, dryRun, createRestorePoint });
  }

  removeAppx(packageFamilyNames: string[], dryRun: boolean, createRestorePoint: boolean) {
    return invoke<OperationResult>("remove_appx", { packageFamilyNames, dryRun, createRestorePoint });
  }
}

export const api: Backend = isTauriRuntime() ? new TauriBackend() : mockBackend;
