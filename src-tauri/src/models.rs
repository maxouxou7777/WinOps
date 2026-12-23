use serde::{Deserialize, Serialize};

// ---------------------------------------------------------------------------
// Application / configuration déclarative
// ---------------------------------------------------------------------------

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct AppInfo {
    pub version: String,
    pub is_admin: bool,
    pub is_windows: bool,
    pub hostname: String,
    pub username: String,
    pub data_dir: String,
    pub rollback_log_path: String,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Category {
    pub id: String,
    pub label: String,
    pub description: String,
    #[serde(default)]
    pub label_fr: Option<String>,
    #[serde(default)]
    pub description_fr: Option<String>,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct CatalogApp {
    pub id: String,
    pub name: String,
    pub publisher: String,
    pub category: String,
    pub description: String,
    #[serde(default)]
    pub description_fr: Option<String>,
    #[serde(default)]
    pub tags: Vec<String>,
    #[serde(default)]
    pub recommended: bool,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct AppsConfig {
    pub schema_version: u32,
    #[serde(default)]
    pub updated_at: String,
    pub categories: Vec<Category>,
    pub apps: Vec<CatalogApp>,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Profile {
    pub id: String,
    pub name: String,
    pub description: String,
    pub apps: Vec<String>,
    #[serde(default)]
    pub name_fr: Option<String>,
    #[serde(default)]
    pub description_fr: Option<String>,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct RegistryChange {
    pub hive: String,
    pub key: String,
    pub name: String,
    #[serde(rename = "type")]
    pub reg_type: String,
    pub value: String,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Tweak {
    pub id: String,
    pub label: String,
    pub description: String,
    pub category: String,
    pub risk: String,
    #[serde(default)]
    pub requires_admin: bool,
    pub apply: Vec<RegistryChange>,
    pub revert: Vec<RegistryChange>,
    #[serde(default)]
    pub note: Option<String>,
    #[serde(default)]
    pub label_fr: Option<String>,
    #[serde(default)]
    pub description_fr: Option<String>,
    #[serde(default)]
    pub category_fr: Option<String>,
    #[serde(default)]
    pub note_fr: Option<String>,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct AppxEntry {
    pub package_family: String,
    pub label: String,
    pub description: String,
    pub risk: String,
    #[serde(default)]
    pub recommended: bool,
    #[serde(default)]
    pub label_fr: Option<String>,
    #[serde(default)]
    pub description_fr: Option<String>,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct TweaksConfig {
    pub schema_version: u32,
    pub tweaks: Vec<Tweak>,
    #[serde(default)]
    pub appx_allowlist: Vec<AppxEntry>,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct FirefoxExtension {
    pub id: String,
    pub url: String,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct ChromiumExtension {
    pub id: String,
    pub update_url: String,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct ExtensionDef {
    pub id: String,
    pub name: String,
    pub description: String,
    #[serde(default)]
    pub description_fr: Option<String>,
    pub firefox: FirefoxExtension,
    pub chromium: ChromiumExtension,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct BrowsersConfig {
    pub schema_version: u32,
    pub extensions: Vec<ExtensionDef>,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct ConfigBundle {
    pub apps: AppsConfig,
    pub profiles: Vec<Profile>,
    pub tweaks: TweaksConfig,
    pub browsers: BrowsersConfig,
}

// ---------------------------------------------------------------------------
// Résultats d'opération
// ---------------------------------------------------------------------------

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase")]
pub struct RestorePointOutcome {
    pub requested: bool,
    pub created: bool,
    pub message: String,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase")]
pub struct OperationResult {
    pub ok: bool,
    pub title: String,
    pub message: String,
    pub dry_run: bool,
    #[serde(default)]
    pub commands: Vec<String>,
    #[serde(default)]
    pub details: Vec<String>,
    #[serde(default)]
    pub path: Option<String>,
    #[serde(default)]
    pub restore_point: Option<RestorePointOutcome>,
    #[serde(default)]
    pub data: Option<serde_json::Value>,
}

impl OperationResult {
    pub fn success(title: &str, message: impl Into<String>) -> Self {
        Self {
            ok: true,
            title: title.to_string(),
            message: message.into(),
            ..Default::default()
        }
    }

    pub fn failure(title: &str, message: impl Into<String>) -> Self {
        Self {
            ok: false,
            title: title.to_string(),
            message: message.into(),
            ..Default::default()
        }
    }

    pub fn dry_run(title: &str, message: impl Into<String>, commands: Vec<String>) -> Self {
        Self {
            ok: true,
            title: title.to_string(),
            message: message.into(),
            dry_run: true,
            commands,
            ..Default::default()
        }
    }
}

// ---------------------------------------------------------------------------
// Audit
// ---------------------------------------------------------------------------

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase")]
pub struct CpuInfo {
    pub name: String,
    pub manufacturer: String,
    pub cores: u32,
    pub threads: u32,
    pub max_clock_mhz: u32,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase")]
pub struct RamModule {
    pub capacity_bytes: u64,
    pub speed_mhz: u32,
    pub manufacturer: String,
    pub part_number: String,
    pub memory_type: String,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase")]
pub struct RamInfo {
    pub total_bytes: u64,
    pub speed_mhz: u32,
    #[serde(default)]
    pub memory_type: String,
    #[serde(default)]
    pub module_count: u32,
    #[serde(default)]
    pub modules: Vec<RamModule>,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase")]
pub struct GpuInfo {
    pub name: String,
    pub driver_version: String,
    #[serde(default)]
    pub driver_date: Option<String>,
    #[serde(default)]
    pub vram_bytes: u64,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase")]
pub struct HardwareInfo {
    pub cpu: CpuInfo,
    pub ram: RamInfo,
    #[serde(default)]
    pub gpus: Vec<GpuInfo>,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase")]
pub struct DiskInfo {
    pub device_id: String,
    #[serde(default)]
    pub volume_name: String,
    #[serde(default)]
    pub file_system: String,
    pub size_bytes: u64,
    pub free_bytes: u64,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase")]
pub struct UpdateInfo {
    pub status: String,
    #[serde(default)]
    pub tone: String,
    pub service_state: String,
    pub start_type: String,
    #[serde(default)]
    pub auto_update_disabled: bool,
    #[serde(default)]
    pub pending_reboot: bool,
    #[serde(default)]
    pub last_hotfix_id: String,
    #[serde(default)]
    pub last_hotfix_date: Option<String>,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase")]
pub struct SystemInfo {
    pub windows_product_name: String,
    pub windows_version: String,
    pub build_number: String,
    pub architecture: String,
    pub hostname: String,
    pub username: String,
    pub uptime_seconds: i64,
    #[serde(default)]
    pub install_date: Option<String>,
    #[serde(default)]
    pub manufacturer: String,
    #[serde(default)]
    pub model: String,
    #[serde(default)]
    pub update: UpdateInfo,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase")]
pub struct WindowsLicense {
    pub status: String,
    pub status_code: i32,
    pub is_active: bool,
    pub channel: String,
    pub partial_key: String,
    pub product_name: String,
    pub description: String,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase")]
pub struct OfficeLicenseEntry {
    pub name: String,
    pub description: String,
    pub status: String,
    pub partial_key: String,
    pub channel: String,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase")]
pub struct OfficeLicense {
    pub installed: bool,
    pub status: String,
    pub summary: String,
    #[serde(default)]
    pub product_names: Vec<String>,
    #[serde(default)]
    pub version: String,
    #[serde(default)]
    pub platform: String,
    #[serde(default)]
    pub licenses: Vec<OfficeLicenseEntry>,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase")]
pub struct LicensesInfo {
    pub windows: WindowsLicense,
    pub office: OfficeLicense,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase")]
pub struct AuditReport {
    pub generated_at: String,
    pub hardware: HardwareInfo,
    #[serde(default)]
    pub disks: Vec<DiskInfo>,
    pub system: SystemInfo,
    pub licenses: LicensesInfo,
}

// ---------------------------------------------------------------------------
// Raccourcis & DragFullWindows
// ---------------------------------------------------------------------------

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct DragState {
    pub enabled: bool,
    pub value: String,
    pub key_path: String,
}

// ---------------------------------------------------------------------------
// winget
// ---------------------------------------------------------------------------

#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct WingetLog {
    pub package: String,
    pub stream: String,
    pub line: String,
}

// ---------------------------------------------------------------------------
// Rollback / tweaks / Appx
// ---------------------------------------------------------------------------

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase")]
pub struct RegistryBackup {
    pub hive: String,
    pub key: String,
    pub name: String,
    pub existed: bool,
    #[serde(default)]
    pub value_type: Option<String>,
    #[serde(default)]
    pub original_value: Option<String>,
    #[serde(default)]
    pub applied_value: Option<String>,
    #[serde(default)]
    pub raw_type: Option<u32>,
    #[serde(default)]
    pub raw_bytes: Option<String>,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase")]
pub struct RollbackEntry {
    pub id: String,
    pub timestamp: String,
    pub kind: String,
    pub target: String,
    pub label: String,
    pub risk: String,
    pub reverted: bool,
    #[serde(default)]
    pub reverted_at: Option<String>,
    #[serde(default)]
    pub reversible: bool,
    #[serde(default)]
    pub changes: Vec<RegistryBackup>,
    #[serde(default)]
    pub note: Option<String>,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct RollbackLog {
    pub version: u32,
    pub entries: Vec<RollbackEntry>,
}

impl Default for RollbackLog {
    fn default() -> Self {
        Self {
            version: 1,
            entries: Vec::new(),
        }
    }
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct TweakState {
    pub id: String,
    pub applied: bool,
}

// ---------------------------------------------------------------------------
// Navigateurs
// ---------------------------------------------------------------------------

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase")]
pub struct BrowserPolicyRequest {
    #[serde(default)]
    pub targets: Vec<String>,
    #[serde(default)]
    pub extensions: Vec<String>,
    #[serde(default)]
    pub disable_telemetry: bool,
    #[serde(default)]
    pub disable_suggestions: bool,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase")]
pub struct PolicyPane {
    pub id: String,
    pub label: String,
    pub path_hint: String,
    pub content: String,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase")]
pub struct BrowserPolicyPreview {
    pub panes: Vec<PolicyPane>,
    pub commands: Vec<String>,
    pub summary: Vec<String>,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase")]
pub struct BrowserPolicyState {
    pub has_backup: bool,
    #[serde(default)]
    pub created_at: Option<String>,
    #[serde(default)]
    pub firefox_path: Option<String>,
    #[serde(default)]
    pub firefox_existed: Option<bool>,
    #[serde(default)]
    pub registry_entries: usize,
}

// ---------------------------------------------------------------------------
// Comptes locaux
// ---------------------------------------------------------------------------

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase")]
pub struct LocalUser {
    pub username: String,
    #[serde(default)]
    pub full_name: String,
    pub enabled: bool,
    pub is_admin: bool,
    #[serde(default)]
    pub description: String,
    #[serde(default)]
    pub last_logon: Option<String>,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase")]
pub struct CreateUserRequest {
    pub username: String,
    #[serde(default)]
    pub full_name: String,
    pub password: String,
    pub role: String,
}
