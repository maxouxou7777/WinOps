import {
  AlertTriangle,
  KeyRound,
  Lock,
  Monitor,
  RefreshCw,
  Search,
  Server,
  ShieldCheck,
  User,
  UserPlus,
  Users,
} from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { PageHeader } from "../components/PageHeader";
import {
  Badge,
  Button,
  EmptyState,
  Input,
  Panel,
  PanelHeader,
  Skeleton,
} from "../components/ui";
import { api } from "../lib/api";
import {
  cn,
  errorMessage,
  formatDateTime,
  initials,
  phoneKey,
} from "../lib/format";
import type { Language } from "../lib/i18n";
import type { CreateUserRequest, LicensesInfo, LocalUser } from "../lib/types";
import { useApp } from "../state/app-context";

const COPY = {
  en: {
    title: "Users & licenses",
    subtitle: "Local accounts, quick creation of a standard or administrator user, and Windows / Office license status.",
    refresh: "Refresh",
    localAccounts: "Local accounts",
    loading: "Loading…",
    accountCount: (count: number) => `${count} account${count === 1 ? "" : "s"}`,
    refreshFailed: (error: string) => `Refresh failed: ${error}`,
    accountsUnreadable: "Local accounts unreadable",
    retry: "Retry",
    noAccountsTitle: "No local accounts detected",
    noAccountsDescription: "Get-LocalUser returned no accounts.",
    colAccount: "Account",
    colStatus: "Status",
    colGroup: "Group",
    colLastLogon: "Last logon",
    enabled: "Enabled",
    disabled: "Disabled",
    admin: "Admin",
    standard: "Standard",
    never: "Never",
    createTitle: "Create a local account",
    username: "Username",
    usernameHint: "20 characters max · letters, digits, . _ -",
    usernamePlaceholder: "workshop.01",
    fullName: "Full name (optional)",
    fullNamePlaceholder: "Workshop account",
    password: "Password",
    passwordHint: "At least 8 characters",
    confirmPassword: "Confirm password",
    role: "Account role",
    standardDescription: "Everyday use, without UAC elevation.",
    adminDescription: "Added to the Administrators group (S-1-5-32-544).",
    adminLockedHint: "Administrator rights required to create an account. Enable Dry-Run to preview the commands.",
    dryRunHint: "Dry-Run: command preview only, no account is created.",
    passwordHiddenHint: "The password never appears in the displayed commands.",
    dryRunButton: "Dry-Run preview",
    createButton: "Create account",
    validation: {
      usernameRequired: "Username is required.",
      usernameMax: "Maximum 20 characters.",
      usernameFormat: "Letters, digits, dot, hyphen and underscore; must not end with a dot.",
      passwordMin: "At least 8 characters.",
      passwordMismatch: "Passwords do not match.",
    },
    confirmTitle: (username: string) => `Create local account "${username}"`,
    confirmDescription: (admin: boolean) =>
      `A${admin ? "n administrator (added to group S-1-5-32-544)" : " standard"} account will be created. The password is passed through the WINOPS_NEW_USER_PASSWORD environment variable, never on the command line.`,
    fullNameDetail: (fullName: string) => `Full name: ${fullName}`,
    noFullNameDetail: "No full name provided.",
    noExpiryDetail: "The account is created without expiry and the password is not marked as never expiring.",
    duplicateUsername: "A local account with this name already exists.",
    createFailed: "Account creation failed",
    licensesTitle: "Detected licenses",
    reload: "Reload",
    licensesUnavailable: "Licenses unavailable",
    channel: "Channel",
    partialKey: "Partial key",
    sppStatus: "SPP status",
    noWindowsProduct: "No Windows product found.",
    officeActive: "Active",
    officeReview: "Needs review",
    officeSubscription: "Subscription",
    officeAbsent: "Not installed",
    officeKey: (key: string) => `key ${key}`,
    noOfficeEntries:
      "No Office entry with a partial key in SPP. A Microsoft 365 license is usually tied to an account and does not appear in this query.",
    noOfficeInstalled: "No Click-to-Run Office installation or local Office license detected.",
    workstationContext: "Workstation context",
    host: "Host",
    currentUser: "Current user",
    rights: "Rights",
    mode: "Mode",
    winopsVersion: "WinOps version",
    dryRunActive: "Dry-Run active",
    liveExecution: "Live execution",
    dataFolder: "Data folder",
  },
  fr: {
    title: "Comptes & licences",
    subtitle: "Comptes locaux, création rapide d'un utilisateur standard ou administrateur, et état des licences Windows / Office.",
    refresh: "Actualiser",
    localAccounts: "Comptes locaux",
    loading: "Chargement…",
    accountCount: (count: number) => `${count} compte${count > 1 ? "s" : ""}`,
    refreshFailed: (error: string) => `Actualisation en échec : ${error}`,
    accountsUnreadable: "Comptes locaux illisibles",
    retry: "Réessayer",
    noAccountsTitle: "Aucun compte local détecté",
    noAccountsDescription: "Get-LocalUser n'a renvoyé aucun compte.",
    colAccount: "Compte",
    colStatus: "Statut",
    colGroup: "Groupe",
    colLastLogon: "Dernière ouverture",
    enabled: "Actif",
    disabled: "Désactivé",
    admin: "Admin",
    standard: "Standard",
    never: "Jamais",
    createTitle: "Créer un compte local",
    username: "Nom d'utilisateur",
    usernameHint: "20 caractères max · lettres, chiffres, . _ -",
    usernamePlaceholder: "atelier.01",
    fullName: "Nom complet (optionnel)",
    fullNamePlaceholder: "Compte atelier",
    password: "Mot de passe",
    passwordHint: "8 caractères minimum",
    confirmPassword: "Confirmer le mot de passe",
    role: "Rôle du compte",
    standardDescription: "Usage quotidien, sans élévation UAC.",
    adminDescription: "Ajouté au groupe Administrateurs (S-1-5-32-544).",
    adminLockedHint: "Admin requis pour créer un compte. Activez Dry-Run pour prévisualiser les commandes.",
    dryRunHint: "Dry-Run : aperçu des commandes, aucun compte créé.",
    passwordHiddenHint: "Le mot de passe n'apparaît jamais dans les commandes affichées.",
    dryRunButton: "Aperçu Dry-Run",
    createButton: "Créer le compte",
    validation: {
      usernameRequired: "Nom d'utilisateur requis.",
      usernameMax: "20 caractères maximum.",
      usernameFormat: "Lettres, chiffres, point, tiret et underscore ; ne finit pas par un point.",
      passwordMin: "8 caractères minimum.",
      passwordMismatch: "Les mots de passe ne correspondent pas.",
    },
    confirmTitle: (username: string) => `Créer le compte local « ${username} »`,
    confirmDescription: (admin: boolean) =>
      `Un compte ${admin ? "administrateur (ajouté au groupe S-1-5-32-544)" : "standard"} sera créé. Le mot de passe est transmis par la variable d'environnement WINOPS_NEW_USER_PASSWORD, jamais en argument de commande.`,
    fullNameDetail: (fullName: string) => `Nom complet : ${fullName}`,
    noFullNameDetail: "Aucun nom complet renseigné.",
    noExpiryDetail: "Le compte est créé sans expiration et le mot de passe n'est pas marqué comme n'expirant jamais.",
    duplicateUsername: "Un compte local porte déjà ce nom.",
    createFailed: "Création impossible",
    licensesTitle: "Licences détectées",
    reload: "Recharger",
    licensesUnavailable: "Licences indisponibles",
    channel: "Canal",
    partialKey: "Clé partielle",
    sppStatus: "Statut SPP",
    noWindowsProduct: "Aucun produit Windows localisé.",
    officeActive: "Actif",
    officeReview: "À vérifier",
    officeSubscription: "Abonnement",
    officeAbsent: "Absent",
    officeKey: (key: string) => `clé ${key}`,
    noOfficeEntries:
      "Aucune entrée Office avec clé partielle dans SPP. Une licence Microsoft 365 est généralement liée à un compte et n'apparaît pas dans cette requête.",
    noOfficeInstalled: "Aucune installation Office Click-to-Run ou licence Office locale détectée.",
    workstationContext: "Contexte du poste",
    host: "Hôte",
    currentUser: "Utilisateur courant",
    rights: "Droits",
    mode: "Mode",
    winopsVersion: "Version WinOps",
    dryRunActive: "Dry-Run actif",
    liveExecution: "Exécution réelle",
    dataFolder: "Dossier de données",
  },
};

interface FormState {
  username: string;
  fullName: string;
  password: string;
  confirm: string;
  role: "standard" | "admin";
}

const EMPTY_FORM: FormState = {
  username: "",
  fullName: "",
  password: "",
  confirm: "",
  role: "standard",
};

function previewCreateCommands(request: CreateUserRequest, language: Language): string[] {
  const description =
    language === "fr" ? "Compte local créé par WinOps" : "Local account created by WinOps";
  let create = `New-LocalUser -Name '${request.username}' -Password (ConvertTo-SecureString $env:WINOPS_NEW_USER_PASSWORD -AsPlainText -Force) -Description '${description}' -AccountNeverExpires`;
  if (request.fullName) create += ` -FullName '${request.fullName.replace(/'/g, "''")}'`;
  const commands = [create];
  if (request.role === "admin") {
    commands.push(`$group = Get-LocalGroup -SID 'S-1-5-32-544'; Add-LocalGroupMember -Group $group -Member '${request.username}'`);
  }
  return commands;
}

function Field({
  label,
  htmlFor,
  error,
  hint,
  children,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <label htmlFor={htmlFor} className="mb-1.5 block text-[11px] font-medium text-muted">
        {label}
      </label>
      {children}
      {error ? (
        <p className="mt-1 text-[11px] leading-4 text-[#FCA5A5]">{error}</p>
      ) : hint ? (
        <p className="mt-1 text-[11px] leading-4 text-faint">{hint}</p>
      ) : null}
    </div>
  );
}

function LicenseRow({ label, children, mono = false }: { label: string; children: ReactNode; mono?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-4 py-[6px]">
      <span className="shrink-0 text-xs text-muted">{label}</span>
      <span
        className={cn(
          "min-w-0 break-words text-right",
          mono ? "font-mono text-[11.5px] leading-[18px] text-text" : "text-xs leading-[18px] text-text",
        )}
      >
        {children}
      </span>
    </div>
  );
}

export function UsersLicensesPage() {
  const { appInfo, dryRun, confirm, showResult, pushToast, language } = useApp();
  const c = COPY[language];
  const [users, setUsers] = useState<LocalUser[]>([]);
  const [usersLoading, setUsersLoading] = useState(true);
  const [usersError, setUsersError] = useState<string | null>(null);
  const [licenses, setLicenses] = useState<LicensesInfo | null>(null);
  const [licensesLoading, setLicensesLoading] = useState(true);
  const [licensesError, setLicensesError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const loadUsers = useCallback(async (showSkeleton = true) => {
    if (showSkeleton) setUsersLoading(true);
    setUsersError(null);
    try {
      setUsers(await api.listUsers());
    } catch (error) {
      setUsersError(errorMessage(error));
    } finally {
      setUsersLoading(false);
    }
  }, []);

  const loadLicenses = useCallback(async (showSkeleton = true) => {
    if (showSkeleton) setLicensesLoading(true);
    setLicensesError(null);
    try {
      setLicenses(await api.getLicenseReport());
    } catch (error) {
      setLicensesError(errorMessage(error));
    } finally {
      setLicensesLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadUsers();
    void loadLicenses();
  }, [loadUsers, loadLicenses, language]);

  const refreshAll = async () => {
    setRefreshing(true);
    await Promise.all([loadUsers(false), loadLicenses(false)]);
    setRefreshing(false);
  };

  const updateField = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((previous) => ({ ...previous, [key]: value }));
    setFormError(null);
    setFieldErrors((previous) => {
      const next = { ...previous };
      delete next[key];
      if (key === "password") delete next.confirm;
      return next;
    });
  };

  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};
    const username = form.username.trim();
    if (!username) errors.username = c.validation.usernameRequired;
    else if (username.length > 20) errors.username = c.validation.usernameMax;
    else if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(username) || username.endsWith(".")) {
      errors.username = c.validation.usernameFormat;
    }
    if (form.password.length < 8) errors.password = c.validation.passwordMin;
    if (form.confirm !== form.password) errors.confirm = c.validation.passwordMismatch;
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    if (!validateForm()) return;
    const request: CreateUserRequest = {
      username: form.username.trim(),
      fullName: form.fullName.trim(),
      password: form.password,
      role: form.role,
    };
    const commands = previewCreateCommands(request, language);

    if (dryRun) {
      void (async () => {
        setCreating(true);
        try {
          const preview = await api.createLocalUser(request, true);
          showResult(preview);
        } catch (error) {
          setFormError(errorMessage(error));
        } finally {
          setCreating(false);
        }
      })();
      return;
    }

    confirm({
      title: c.confirmTitle(request.username),
      description: c.confirmDescription(request.role === "admin"),
      commands,
      details: [
        request.fullName ? c.fullNameDetail(request.fullName) : c.noFullNameDetail,
        c.noExpiryDetail,
      ],
      allowRestorePoint: false,
      confirmLabel: c.createButton,
      onConfirm: async () => {
        setCreating(true);
        setFormError(null);
        try {
          const operation = await api.createLocalUser(request, false);
          if (operation.ok) {
            pushToast({ tone: "success", title: operation.title, message: operation.message });
            setForm(EMPTY_FORM);
            setFieldErrors({});
            await loadUsers(false);
          } else {
            if (/existe déjà|already exists/i.test(operation.message)) {
              setFieldErrors((previous) => ({ ...previous, username: c.duplicateUsername }));
            }
            setFormError(operation.message);
            pushToast({ tone: "error", title: operation.title, message: operation.message });
          }
        } catch (error) {
          const message = errorMessage(error);
          setFormError(message);
          pushToast({ tone: "error", title: c.createFailed, message });
        } finally {
          setCreating(false);
        }
      },
    });
  };

  const adminLocked = !appInfo?.isAdmin && !dryRun;
  const win = licenses?.windows;
  const office = licenses?.office;
  const officeTone = office?.status === "licensed" ? "success" : office?.status === "unlicensed" ? "danger" : "neutral";
  const officeBadge =
    office?.status === "licensed"
      ? c.officeActive
      : office?.status === "unlicensed"
        ? c.officeReview
        : office?.installed
          ? c.officeSubscription
          : c.officeAbsent;

  return (
    <div className="h-full overflow-y-auto px-6 py-5">
      <PageHeader
        title={c.title}
        subtitle={c.subtitle}
        actions={
          <Button
            variant="secondary"
            size="sm"
            icon={<RefreshCw size={13} className={refreshing ? "animate-spin" : undefined} />}
            onClick={() => void refreshAll()}
            disabled={refreshing}
          >
            {c.refresh}
          </Button>
        }
      />

      <div className="grid grid-cols-12 items-start gap-4">
        <div className="col-span-7 min-w-0 space-y-4">
          <Panel>
            <PanelHeader
              icon={Users}
              title={c.localAccounts}
              meta={usersLoading && users.length === 0 ? c.loading : c.accountCount(users.length)}
            />
            {usersError && users.length > 0 && (
              <div className="flex items-start gap-2 border-b border-warning/20 bg-warning/[0.06] px-3.5 py-2 text-[11px] text-[#FCD34D]">
                <AlertTriangle size={13} className="mt-[2px] shrink-0" />
                <span>{c.refreshFailed(usersError)}</span>
              </div>
            )}
            {usersLoading && users.length === 0 ? (
              <div className="space-y-3 p-3.5">
                {Array.from({ length: 4 }).map((_, index) => (
                  <div key={index} className="flex items-center gap-3">
                    <Skeleton className="h-7 w-7" />
                    <div className="flex-1 space-y-1.5">
                      <Skeleton className="h-3 w-32" />
                      <Skeleton className="h-2.5 w-44" />
                    </div>
                    <Skeleton className="h-5 w-16" />
                  </div>
                ))}
              </div>
            ) : usersError && users.length === 0 ? (
              <EmptyState
                icon={AlertTriangle}
                title={c.accountsUnreadable}
                description={usersError}
                action={
                  <Button size="sm" variant="secondary" icon={<RefreshCw size={13} />} onClick={() => void loadUsers()}>
                    {c.retry}
                  </Button>
                }
              />
            ) : users.length === 0 ? (
              <EmptyState icon={Users} title={c.noAccountsTitle} description={c.noAccountsDescription} />
            ) : (
              <>
                <div className="grid h-8 grid-cols-[minmax(0,1fr)_78px_108px_156px] items-center gap-3 border-b border-border bg-inset px-3.5 text-[10px] font-medium uppercase tracking-[0.08em] text-faint">
                  <span>{c.colAccount}</span>
                  <span>{c.colStatus}</span>
                  <span>{c.colGroup}</span>
                  <span>{c.colLastLogon}</span>
                </div>
                <div>
                  {users.map((user) => (
                    <div
                      key={user.username}
                      className="grid grid-cols-[minmax(0,1fr)_78px_108px_156px] items-center gap-3 border-b border-border/70 px-3.5 py-2 last:border-b-0"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-sm border border-border bg-inset font-mono text-[10px] text-muted">
                          {initials(user.fullName || user.username)}
                        </div>
                        <div className="min-w-0">
                          <div className="truncate text-[13px] font-medium leading-5 text-text">{user.username}</div>
                          <div className="truncate text-[11px] leading-4 text-muted" title={user.description}>
                            {user.fullName || user.description || "—"}
                          </div>
                        </div>
                      </div>
                      <div>
                        <Badge tone={user.enabled ? "success" : "neutral"} dot>
                          {user.enabled ? c.enabled : c.disabled}
                        </Badge>
                      </div>
                      <div>
                        <Badge tone={user.isAdmin ? "accent" : "neutral"}>
                          {user.isAdmin ? c.admin : c.standard}
                        </Badge>
                      </div>
                      <div className="truncate font-mono text-[11px] text-muted" title={user.lastLogon ?? undefined}>
                        {user.lastLogon ? formatDateTime(user.lastLogon) : c.never}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </Panel>

          <Panel>
            <PanelHeader icon={UserPlus} title={c.createTitle} meta="New-LocalUser" />
            <form onSubmit={handleSubmit} noValidate className="space-y-3.5 p-3.5">
              <div className="grid grid-cols-2 gap-3">
                <Field label={c.username} htmlFor="new-username" error={fieldErrors.username} hint={c.usernameHint}>
                  <Input
                    id="new-username"
                    value={form.username}
                    onChange={(event) => updateField("username", event.target.value)}
                    placeholder={c.usernamePlaceholder}
                    autoComplete="off"
                    spellCheck={false}
                    maxLength={20}
                    className="font-mono text-xs"
                    aria-invalid={Boolean(fieldErrors.username)}
                  />
                </Field>
                <Field label={c.fullName} htmlFor="new-fullname" error={fieldErrors.fullName}>
                  <Input
                    id="new-fullname"
                    value={form.fullName}
                    onChange={(event) => updateField("fullName", event.target.value)}
                    placeholder={c.fullNamePlaceholder}
                    autoComplete="off"
                    maxLength={100}
                    aria-invalid={Boolean(fieldErrors.fullName)}
                  />
                </Field>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <Field label={c.password} htmlFor="new-password" error={fieldErrors.password} hint={c.passwordHint}>
                  <Input
                    id="new-password"
                    type="password"
                    value={form.password}
                    onChange={(event) => updateField("password", event.target.value)}
                    placeholder="••••••••••••"
                    autoComplete="new-password"
                    maxLength={128}
                    aria-invalid={Boolean(fieldErrors.password)}
                  />
                </Field>
                <Field label={c.confirmPassword} htmlFor="new-password-confirm" error={fieldErrors.confirm}>
                  <Input
                    id="new-password-confirm"
                    type="password"
                    value={form.confirm}
                    onChange={(event) => updateField("confirm", event.target.value)}
                    placeholder="••••••••••••"
                    autoComplete="new-password"
                    maxLength={128}
                    aria-invalid={Boolean(fieldErrors.confirm)}
                  />
                </Field>
              </div>

              <div>
                <div className="mb-1.5 text-[11px] font-medium text-muted">{c.role}</div>
                <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label={c.role}>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={form.role === "standard"}
                    onClick={() => updateField("role", "standard")}
                    className={cn(
                      "flex items-start gap-2.5 rounded border px-2.5 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent",
                      form.role === "standard"
                        ? "border-accent/60 bg-accent/[0.07]"
                        : "border-border bg-inset hover:border-border-strong",
                    )}
                  >
                    <User size={14} strokeWidth={1.75} className="mt-[3px] shrink-0 text-muted" />
                    <span className="min-w-0">
                      <span className="block text-xs font-medium text-text">{c.standard}</span>
                      <span className="mt-0.5 block text-[11px] leading-4 text-muted">{c.standardDescription}</span>
                    </span>
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={form.role === "admin"}
                    onClick={() => updateField("role", "admin")}
                    className={cn(
                      "flex items-start gap-2.5 rounded border px-2.5 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent",
                      form.role === "admin"
                        ? "border-accent/60 bg-accent/[0.07]"
                        : "border-border bg-inset hover:border-border-strong",
                    )}
                  >
                    <ShieldCheck size={14} strokeWidth={1.75} className="mt-[3px] shrink-0 text-muted" />
                    <span className="min-w-0">
                      <span className="block text-xs font-medium text-text">{c.admin}</span>
                      <span className="mt-0.5 block text-[11px] leading-4 text-muted">
                        {c.adminDescription}
                      </span>
                    </span>
                  </button>
                </div>
              </div>

              {formError && (
                <div className="flex items-start gap-2 rounded border border-danger/25 bg-danger/[0.07] px-3 py-2 text-xs leading-relaxed text-[#FCA5A5]">
                  <AlertTriangle size={14} className="mt-[2px] shrink-0" strokeWidth={1.75} />
                  <span className="min-w-0 break-words">{formError}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
                <div className="flex min-w-0 items-start gap-2 text-[11px] leading-relaxed text-muted">
                  {adminLocked ? (
                    <>
                      <Lock size={13} className="mt-[2px] shrink-0 text-warning" strokeWidth={1.75} />
                      <span>{c.adminLockedHint}</span>
                    </>
                  ) : (
                    <span>
                      {dryRun ? c.dryRunHint : c.passwordHiddenHint}
                    </span>
                  )}
                </div>
                <Button
                  type="submit"
                  variant="primary"
                  icon={dryRun ? <Search size={13} /> : <UserPlus size={13} />}
                  loading={creating}
                  disabled={creating || adminLocked}
                >
                  {dryRun ? c.dryRunButton : c.createButton}
                </Button>
              </div>
            </form>
          </Panel>
        </div>

        <div className="col-span-5 min-w-0 space-y-4">
          <Panel>
            <PanelHeader
              icon={KeyRound}
              title={c.licensesTitle}
              meta="SPP · Office"
              actions={
                licensesError ? (
                  <button
                    type="button"
                    onClick={() => void loadLicenses(false)}
                    className="inline-flex items-center gap-1 text-[11px] text-warning hover:underline"
                  >
                    <RefreshCw size={11} /> {c.reload}
                  </button>
                ) : undefined
              }
            />
            {licensesLoading && !licenses ? (
              <div className="space-y-4 p-3.5">
                <div className="flex items-center gap-3">
                  <Skeleton className="h-8 w-8" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-3 w-28" />
                    <Skeleton className="h-2.5 w-40" />
                  </div>
                  <Skeleton className="h-5 w-16" />
                </div>
                <Skeleton className="h-20 w-full" />
                <Skeleton className="h-24 w-full" />
              </div>
            ) : licensesError && !licenses ? (
              <EmptyState icon={AlertTriangle} title={c.licensesUnavailable} description={licensesError} />
            ) : licenses && win && office ? (
              <div>
                <div className="p-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-border bg-inset text-muted">
                        <Monitor size={15} strokeWidth={1.75} />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[13px] font-medium text-text">Windows</div>
                        <div className="truncate text-[11px] text-muted">SoftwareLicensingProduct</div>
                      </div>
                    </div>
                    <Badge tone={win.isActive ? "success" : "danger"} dot>
                      {win.status}
                    </Badge>
                  </div>
                  <div className="mt-3 divide-y divide-border/70 rounded border border-border bg-inset/50 px-3 py-1">
                    <LicenseRow label={c.channel}>{win.channel}</LicenseRow>
                    <LicenseRow label={c.partialKey} mono>
                      {phoneKey(win.partialKey)}
                    </LicenseRow>
                    <LicenseRow label={c.sppStatus} mono>
                      LicenseStatus = {win.statusCode}
                    </LicenseRow>
                  </div>
                  <div className="mt-2.5 break-words font-mono text-[11px] leading-[17px] text-faint">
                    {win.productName || c.noWindowsProduct}
                  </div>
                </div>

                <div className="border-t border-border p-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div
                        className={cn(
                          "flex h-8 w-8 shrink-0 items-center justify-center rounded border",
                          office.status === "licensed"
                            ? "border-success/25 bg-success/[0.06] text-[#86EFAC]"
                            : office.status === "unlicensed"
                              ? "border-danger/25 bg-danger/[0.06] text-[#FCA5A5]"
                              : "border-border bg-inset text-muted",
                        )}
                      >
                        <ShieldCheck size={15} strokeWidth={1.75} />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[13px] font-medium text-text">Microsoft Office</div>
                        <div className="truncate text-[11px] text-muted">{office.summary}</div>
                      </div>
                    </div>
                    <Badge tone={officeTone}>{officeBadge}</Badge>
                  </div>

                  {office.installed || office.licenses.length > 0 ? (
                    <>
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {office.productNames.map((name) => (
                          <span
                            key={name}
                            className="rounded-sm border border-border bg-inset px-1.5 py-0.5 font-mono text-[11px] leading-4 text-text"
                          >
                            {name}
                          </span>
                        ))}
                        {office.version && (
                          <span className="rounded-sm border border-border bg-inset px-1.5 py-0.5 font-mono text-[11px] leading-4 text-muted">
                            {office.version}
                            {office.platform ? ` · ${office.platform}` : ""}
                          </span>
                        )}
                      </div>
                      {office.licenses.length > 0 ? (
                        <div className="mt-3 space-y-2">
                          {office.licenses.map((entry, index) => (
                            <div key={index} className="rounded border border-border bg-inset/50 px-2.5 py-2">
                              <div className="flex items-start justify-between gap-2">
                                <span className="min-w-0 break-words text-xs leading-[18px] text-text">{entry.name}</span>
                                <Badge tone={entry.status === "Activé" || entry.status === "Activated" ? "success" : "neutral"}>{entry.status}</Badge>
                              </div>
                              <div className="mt-1 font-mono text-[10.5px] leading-[16px] text-muted">
                                {entry.channel} · {c.officeKey(phoneKey(entry.partialKey))}
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="mt-3 text-xs leading-relaxed text-muted">
                          {c.noOfficeEntries}
                        </p>
                      )}
                    </>
                  ) : (
                    <p className="mt-3 text-xs leading-relaxed text-muted">
                      {c.noOfficeInstalled}
                    </p>
                  )}
                </div>
              </div>
            ) : null}
          </Panel>

          <Panel>
            <PanelHeader icon={Server} title={c.workstationContext} />
            <div className="divide-y divide-border/70 px-3.5 py-1">
              <LicenseRow label={c.host} mono>
                {appInfo?.hostname ?? "—"}
              </LicenseRow>
              <LicenseRow label={c.currentUser} mono>
                {appInfo?.username ?? "—"}
              </LicenseRow>
              <LicenseRow label={c.rights}>
                {appInfo?.isAdmin ? (
                  <Badge tone="success">{c.admin}</Badge>
                ) : (
                  <Badge tone="warning">{c.standard}</Badge>
                )}
              </LicenseRow>
              <LicenseRow label={c.mode}>
                {dryRun ? <Badge tone="accent">{c.dryRunActive}</Badge> : <Badge tone="neutral">{c.liveExecution}</Badge>}
              </LicenseRow>
              <LicenseRow label={c.winopsVersion} mono>
                v{appInfo?.version ?? "0.1.0"}
              </LicenseRow>
            </div>
            <div className="border-t border-border px-3.5 py-2.5">
              <div className="text-[10px] font-medium uppercase tracking-[0.1em] text-faint">{c.dataFolder}</div>
              <div className="selectable mt-1 break-all font-mono text-[10.5px] leading-[16px] text-muted">
                {appInfo?.dataDir ?? "—"}
              </div>
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
