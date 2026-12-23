import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { api } from "../lib/api";
import { errorMessage, setFormatLanguage } from "../lib/format";
import {
  loadStoredLanguage,
  normalizeLanguage,
  storeLanguage,
  type Language,
} from "../lib/i18n";
import type { AppInfo, AuditReport, ConfigBundle, ExportFormat, OperationResult, RollbackLog } from "../lib/types";

export type ToastTone = "success" | "error" | "info" | "warning";

export interface ToastItem {
  id: number;
  tone: ToastTone;
  title: string;
  message?: string;
  path?: string;
}

export interface ConfirmOptions {
  title: string;
  description: string;
  confirmLabel?: string;
  tone?: "primary" | "danger";
  commands?: string[];
  details?: string[];
  allowRestorePoint?: boolean;
  destructive?: boolean;
  requireText?: string;
  onConfirm: (options: { createRestorePoint: boolean }) => Promise<void> | void;
}

interface AppContextValue {
  language: Language;
  setLanguage: (language: Language) => void;
  appInfo: AppInfo | null;
  config: ConfigBundle | null;
  booting: boolean;
  bootError: string | null;
  retryBoot: () => void;
  dryRun: boolean;
  setDryRun: (value: boolean) => void;
  audit: AuditReport | null;
  auditLoading: boolean;
  auditError: string | null;
  refreshAudit: () => Promise<AuditReport | null>;
  rollbackLog: RollbackLog;
  rollbackLoading: boolean;
  refreshRollback: () => Promise<void>;
  confirmRequest: ConfirmOptions | null;
  confirm: (options: ConfirmOptions) => void;
  closeConfirm: () => void;
  result: OperationResult | null;
  showResult: (result: OperationResult) => void;
  closeResult: () => void;
  toasts: ToastItem[];
  pushToast: (toast: Omit<ToastItem, "id">) => void;
  dismissToast: (id: number) => void;
  exportReport: (format: ExportFormat) => Promise<void>;
  exportingReport: boolean;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>(() => {
    const initial = loadStoredLanguage();
    setFormatLanguage(initial);
    return initial;
  });
  const [appInfo, setAppInfo] = useState<AppInfo | null>(null);
  const [config, setConfig] = useState<ConfigBundle | null>(null);
  const [booting, setBooting] = useState(true);
  const [bootError, setBootError] = useState<string | null>(null);
  const [dryRun, setDryRunState] = useState(false);
  const [audit, setAudit] = useState<AuditReport | null>(null);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditError, setAuditError] = useState<string | null>(null);
  const [rollbackLog, setRollbackLog] = useState<RollbackLog>({ version: 1, entries: [] });
  const [rollbackLoading, setRollbackLoading] = useState(false);
  const [confirmRequest, setConfirmRequest] = useState<ConfirmOptions | null>(null);
  const [result, setResult] = useState<OperationResult | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [exportingReport, setExportingReport] = useState(false);
  const toastId = useRef(1);
  const [bootNonce, setBootNonce] = useState(0);

  const dismissToast = useCallback((id: number) => {
    setToasts((previous) => previous.filter((toast) => toast.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastItem, "id">) => {
      const id = toastId.current++;
      setToasts((previous) => [...previous.slice(-3), { ...toast, id }]);
      const duration = toast.tone === "error" ? 9000 : 5500;
      window.setTimeout(() => dismissToast(id), duration);
    },
    [dismissToast],
  );

  const refreshAudit = useCallback(async (): Promise<AuditReport | null> => {
    setAuditLoading(true);
    setAuditError(null);
    try {
      const report = await api.runAudit();
      setAudit(report);
      return report;
    } catch (error) {
      setAuditError(errorMessage(error));
      return null;
    } finally {
      setAuditLoading(false);
    }
  }, []);

  const refreshRollback = useCallback(async () => {
    setRollbackLoading(true);
    try {
      const log = await api.getRollbackLog();
      setRollbackLog(log);
    } catch {
      // Le journal reste vide si le backend n'est pas encore prêt.
    } finally {
      setRollbackLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    setBooting(true);
    setBootError(null);
    storeLanguage(language);
    setFormatLanguage(language);
    document.documentElement.lang = language;
    (async () => {
      try {
        await api.setLanguage(language);
        const [info, cfg] = await Promise.all([api.getAppInfo(), api.getConfig()]);
        if (cancelled) return;
        setAppInfo(info);
        setConfig(cfg);
        setBooting(false);
        void refreshAudit();
        void refreshRollback();
      } catch (error) {
        if (cancelled) return;
        setBootError(errorMessage(error));
        setBooting(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [bootNonce, language, refreshAudit, refreshRollback]);

  const retryBoot = useCallback(() => setBootNonce((value) => value + 1), []);

  const setLanguage = useCallback(
    (next: Language) => {
      const normalized = normalizeLanguage(next);
      if (normalized === language) return;
      setFormatLanguage(normalized);
      setConfirmRequest(null);
      setResult(null);
      setToasts([]);
      setAudit(null);
      setAuditError(null);
      setRollbackLog({ version: 1, entries: [] });
      setLanguageState(normalized);
    },
    [language],
  );

  const setDryRun = useCallback((value: boolean) => {
    setDryRunState(value);
  }, []);

  const confirm = useCallback((options: ConfirmOptions) => setConfirmRequest(options), []);
  const closeConfirm = useCallback(() => setConfirmRequest(null), []);
  const showResult = useCallback((operation: OperationResult) => setResult(operation), []);
  const closeResult = useCallback(() => setResult(null), []);

  const exportReport = useCallback(
    async (format: ExportFormat) => {
      setExportingReport(true);
      try {
        const report = audit ?? (await refreshAudit());
        if (!report) {
          pushToast({
            tone: "error",
            title: language === "fr" ? "Export impossible" : "Export failed",
            message:
              auditError ??
              (language === "fr"
                ? "L'audit n'a pas pu être généré."
                : "The audit could not be generated."),
          });
          return;
        }
        const operation = await api.exportReport(format, report);
        if (operation.ok) {
          pushToast({
            tone: "success",
            title: operation.title,
            message: operation.message,
            path: operation.path ?? undefined,
          });
        } else {
          pushToast({ tone: "error", title: operation.title, message: operation.message });
        }
      } catch (error) {
        pushToast({
          tone: "error",
          title: language === "fr" ? "Export impossible" : "Export failed",
          message: errorMessage(error),
        });
      } finally {
        setExportingReport(false);
      }
    },
    [audit, auditError, language, pushToast, refreshAudit],
  );

  const value = useMemo<AppContextValue>(
    () => ({
      language,
      setLanguage,
      appInfo,
      config,
      booting,
      bootError,
      retryBoot,
      dryRun,
      setDryRun,
      audit,
      auditLoading,
      auditError,
      refreshAudit,
      rollbackLog,
      rollbackLoading,
      refreshRollback,
      confirmRequest,
      confirm,
      closeConfirm,
      result,
      showResult,
      closeResult,
      toasts,
      pushToast,
      dismissToast,
      exportReport,
      exportingReport,
    }),
    [
      language,
      setLanguage,
      appInfo,
      config,
      booting,
      bootError,
      retryBoot,
      dryRun,
      setDryRun,
      audit,
      auditLoading,
      auditError,
      refreshAudit,
      rollbackLog,
      rollbackLoading,
      refreshRollback,
      confirmRequest,
      confirm,
      closeConfirm,
      result,
      showResult,
      closeResult,
      toasts,
      pushToast,
      dismissToast,
      exportReport,
      exportingReport,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error("useApp doit être utilisé dans <AppProvider>.");
  }
  return context;
}
