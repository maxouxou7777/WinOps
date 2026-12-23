use crate::models::*;
use crate::platform;
use crate::registry::{self, RawReg};
use crate::AppState;
use serde::{Deserialize, Serialize};
use serde_json::{json, Map, Value};
use std::path::{Path, PathBuf};
use tauri::State;

const VALID_TARGETS: [&str; 4] = ["firefox", "chrome", "brave", "edge"];

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase")]
struct FirefoxBackup {
    path: String,
    existed: bool,
    #[serde(default)]
    original: Option<String>,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase")]
struct PolicyRegistryBackup {
    key: String,
    name: String,
    existed: bool,
    #[serde(default)]
    value_type: Option<String>,
    #[serde(default)]
    original_value: Option<String>,
    #[serde(default)]
    raw_type: Option<u32>,
    #[serde(default)]
    raw_bytes: Option<String>,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase")]
struct PolicyBackup {
    #[serde(default)]
    created_at: String,
    #[serde(default)]
    firefox: Option<FirefoxBackup>,
    #[serde(default)]
    registry: Vec<PolicyRegistryBackup>,
}

impl PolicyBackup {
    fn has_content(&self) -> bool {
        self.firefox.is_some() || !self.registry.is_empty()
    }

    fn as_registry_backup(entry: &PolicyRegistryBackup) -> RegistryBackup {
        RegistryBackup {
            hive: "HKLM".to_string(),
            key: entry.key.clone(),
            name: entry.name.clone(),
            existed: entry.existed,
            value_type: entry.value_type.clone(),
            original_value: entry.original_value.clone(),
            applied_value: None,
            raw_type: entry.raw_type,
            raw_bytes: entry.raw_bytes.clone(),
        }
    }
}

struct ChromiumPolicyValue {
    name: &'static str,
    reg_type: &'static str,
    json_value: Value,
    raw: RawReg,
    command_value: String,
}

fn backup_path(state: &AppState) -> PathBuf {
    state.data_dir.join("browser-policy-backup.json")
}

fn load_backup(state: &AppState) -> Option<PolicyBackup> {
    let raw = std::fs::read_to_string(backup_path(state)).ok()?;
    serde_json::from_str::<PolicyBackup>(&raw).ok()
}

fn save_backup(state: &AppState, backup: &PolicyBackup) -> Result<(), String> {
    std::fs::create_dir_all(&state.data_dir).map_err(|e| {
        platform::choose(
            format!("Unable to create {}: {e}", state.data_dir.display()),
            format!("Impossible de créer {} : {e}", state.data_dir.display()),
        )
    })?;
    let mut content = serde_json::to_string_pretty(backup).map_err(|e| e.to_string())?;
    content.push('\n');
    std::fs::write(backup_path(state), content.as_bytes()).map_err(|e| {
        platform::choose(
            format!("Could not write browser-policy-backup.json: {e}"),
            format!("Écriture de browser-policy-backup.json impossible : {e}"),
        )
    })
}

fn programs_dirs() -> Vec<PathBuf> {
    let mut dirs = Vec::new();
    if let Ok(pf) = std::env::var("ProgramFiles") {
        if !pf.trim().is_empty() {
            dirs.push(PathBuf::from(pf));
        }
    }
    if let Ok(pf86) = std::env::var("ProgramFiles(x86)") {
        if !pf86.trim().is_empty() {
            dirs.push(PathBuf::from(pf86));
        }
    }
    if dirs.is_empty() {
        dirs.push(PathBuf::from("C:\\Program Files"));
        dirs.push(PathBuf::from("C:\\Program Files (x86)"));
    }
    dirs
}

fn firefox_install_dir() -> Option<PathBuf> {
    for base in programs_dirs() {
        let candidate = base.join("Mozilla Firefox");
        if candidate.join("firefox.exe").is_file() || candidate.join("distribution").is_dir() {
            return Some(candidate);
        }
    }
    None
}

fn firefox_policy_path() -> Option<PathBuf> {
    firefox_install_dir().map(|dir| dir.join("distribution").join("policies.json"))
}

fn firefox_preview_path() -> PathBuf {
    firefox_policy_path().unwrap_or_else(|| {
        programs_dirs()
            .first()
            .cloned()
            .unwrap_or_else(|| PathBuf::from("C:\\Program Files"))
            .join("Mozilla Firefox")
            .join("distribution")
            .join("policies.json")
    })
}

fn chromium_target(target: &str) -> Option<(&'static str, &'static str)> {
    match target {
        "chrome" => Some(("Google Chrome", "SOFTWARE\\Policies\\Google\\Chrome")),
        "brave" => Some(("Brave", "SOFTWARE\\Policies\\BraveSoftware\\Brave")),
        "edge" => Some(("Microsoft Edge", "SOFTWARE\\Policies\\Microsoft\\Edge")),
        _ => None,
    }
}

fn normalize_targets(targets: &[String]) -> Result<Vec<String>, String> {
    let mut out: Vec<String> = Vec::new();
    for target in targets {
        let normalized = target.trim().to_ascii_lowercase();
        if normalized.is_empty() {
            continue;
        }
        if !VALID_TARGETS.contains(&normalized.as_str()) {
            return Err(platform::choose(
                format!("Unknown browser target: \"{target}\"."),
                format!("Cible navigateur inconnue : « {target} »."),
            ));
        }
        if !out.contains(&normalized) {
            out.push(normalized);
        }
    }
    Ok(out)
}

fn selected_extensions<'a>(
    state: &'a AppState,
    request: &BrowserPolicyRequest,
) -> Result<Vec<&'a ExtensionDef>, String> {
    let mut selected: Vec<&ExtensionDef> = Vec::new();
    for id in &request.extensions {
        let trimmed = id.trim();
        if trimmed.is_empty() {
            continue;
        }
        match state
            .config
            .browsers
            .extensions
            .iter()
            .find(|extension| extension.id == trimmed)
        {
            Some(extension) => {
                if !selected.iter().any(|existing| existing.id == extension.id) {
                    selected.push(extension);
                }
            }
            None => {
                return Err(platform::choose(
                    format!("Unknown extension in config/browsers.json: \"{trimmed}\"."),
                    format!("Extension inconnue dans config/browsers.json : « {trimmed} »."),
                ))
            }
        }
    }
    Ok(selected)
}

fn build_firefox_json(request: &BrowserPolicyRequest, extensions: &[&ExtensionDef]) -> String {
    let mut policies = Map::new();

    if request.disable_telemetry {
        policies.insert("DisableTelemetry".to_string(), json!(true));
        policies.insert("DisableFirefoxStudies".to_string(), json!(true));
        policies.insert("DisablePocket".to_string(), json!(true));
    }

    if request.disable_suggestions {
        policies.insert("SearchSuggestEnabled".to_string(), json!(false));
        policies.insert(
            "UserMessaging".to_string(),
            json!({
                "ExtensionRecommendations": false,
                "FeatureRecommendations": false,
                "UrlbarInterventions": false,
                "SkipOnboarding": true,
                "MoreFromMozilla": false,
                "WhatsNew": false,
                "Locked": true
            }),
        );
        policies.insert(
            "FirefoxHome".to_string(),
            json!({
                "Search": true,
                "TopSites": true,
                "SponsoredTopSites": false,
                "Pocket": false,
                "SponsoredPocket": false,
                "Highlights": false,
                "Locked": true
            }),
        );
    }

    if !extensions.is_empty() {
        let mut settings = Map::new();
        for extension in extensions {
            settings.insert(
                extension.firefox.id.clone(),
                json!({
                    "installation_mode": "force_installed",
                    "install_url": extension.firefox.url
                }),
            );
        }
        policies.insert("ExtensionSettings".to_string(), Value::Object(settings));
    }

    let mut document = Map::new();
    document.insert("policies".to_string(), Value::Object(policies));
    serde_json::to_string_pretty(&Value::Object(document)).unwrap_or_else(|_| "{}".to_string())
}

fn chromium_policy_values(
    request: &BrowserPolicyRequest,
    extensions: &[&ExtensionDef],
) -> Result<Vec<ChromiumPolicyValue>, String> {
    let mut values: Vec<ChromiumPolicyValue> = Vec::new();

    if request.disable_telemetry {
        for name in ["MetricsReportingEnabled", "UrlKeyedAnonymizedDataCollectionEnabled"] {
            let raw = registry::encode_value("REG_DWORD", "0")?;
            values.push(ChromiumPolicyValue {
                name,
                reg_type: "REG_DWORD",
                json_value: json!(0),
                raw,
                command_value: "0".to_string(),
            });
        }
    }

    if request.disable_suggestions {
        let raw = registry::encode_value("REG_DWORD", "0")?;
        values.push(ChromiumPolicyValue {
            name: "SearchSuggestEnabled",
            reg_type: "REG_DWORD",
            json_value: json!(0),
            raw,
            command_value: "0".to_string(),
        });
    }

    if !extensions.is_empty() {
        let list: Vec<String> = extensions
            .iter()
            .map(|extension| format!("{};{}", extension.chromium.id, extension.chromium.update_url))
            .collect();
        let raw = registry::encode_value("REG_MULTI_SZ", &list.join("\0"))?;
        values.push(ChromiumPolicyValue {
            name: "ExtensionInstallForcelist",
            reg_type: "REG_MULTI_SZ",
            json_value: json!(list.clone()),
            raw,
            command_value: list.join("\\0"),
        });
    }

    Ok(values)
}

fn firefox_write_command(path: &Path, content: &str) -> String {
    format!(
        "Set-Content -Path {} -Encoding UTF8 -Value @'\n{}\n'@",
        platform::ps_quote(&path.to_string_lossy()),
        content
    )
}

pub fn build_preview(
    state: &AppState,
    request: &BrowserPolicyRequest,
) -> Result<BrowserPolicyPreview, String> {
    let targets = normalize_targets(&request.targets)?;
    let extensions = selected_extensions(state, request)?;
    let mut panes: Vec<PolicyPane> = Vec::new();
    let mut commands: Vec<String> = Vec::new();
    let mut summary: Vec<String> = Vec::new();

    let target_labels: Vec<String> = targets
        .iter()
        .map(|target| match target.as_str() {
            "firefox" => "Firefox".to_string(),
            "chrome" => "Chrome".to_string(),
            "brave" => "Brave".to_string(),
            "edge" => "Edge".to_string(),
            other => other.to_string(),
        })
        .collect();
    summary.push(if target_labels.is_empty() {
        platform::tr("No target selected", "Aucune cible sélectionnée")
    } else {
        platform::choose(
            format!("Targets: {}", target_labels.join(", ")),
            format!("Cibles : {}", target_labels.join(", ")),
        )
    });

    if targets.iter().any(|t| t == "firefox") {
        let path = firefox_preview_path();
        let content = build_firefox_json(request, &extensions);
        commands.push(firefox_write_command(&path, &content));
        panes.push(PolicyPane {
            id: "firefox".to_string(),
            label: "Firefox · policies.json".to_string(),
            path_hint: path.to_string_lossy().to_string(),
            content,
        });
    }

    let chromium_targets: Vec<&String> = targets.iter().filter(|t| t.as_str() != "firefox").collect();
    if !chromium_targets.is_empty() {
        let values = chromium_policy_values(request, &extensions)?;
        let mut document = Map::new();
        let mut key_hints: Vec<String> = Vec::new();
        for target in &chromium_targets {
            let (label, key) = chromium_target(*target).ok_or_else(|| {
                platform::choose(
                    format!("Unknown Chromium target: {target}"),
                    format!("Cible Chromium inconnue : {target}"),
                )
            })?;
            let mut key_values = Map::new();
            for value in &values {
                key_values.insert(value.name.to_string(), value.json_value.clone());
                commands.push(registry::format_reg_add(
                    "HKLM",
                    key,
                    value.name,
                    value.reg_type,
                    &value.command_value,
                ));
            }
            document.insert(format!("HKLM\\{key} ({label})"), Value::Object(key_values));
            key_hints.push(format!("HKLM\\{key}"));
        }
        panes.push(PolicyPane {
            id: "chromium".to_string(),
            label: platform::tr("Chromium · registry", "Chromium · registre"),
            path_hint: key_hints.join("  ·  "),
            content: serde_json::to_string_pretty(&Value::Object(document)).unwrap_or_else(|_| "{}".to_string()),
        });
    }

    if !extensions.is_empty() {
        let names = extensions.iter().map(|e| e.name.clone()).collect::<Vec<_>>().join(", ");
        summary.push(platform::choose(
            format!("Extensions: {names}"),
            format!("Extensions : {names}"),
        ));
    }
    if request.disable_telemetry {
        summary.push(platform::tr("Telemetry disabled", "Télémétrie désactivée"));
    }
    if request.disable_suggestions {
        summary.push(platform::tr("Suggestions disabled", "Suggestions désactivées"));
    }

    Ok(BrowserPolicyPreview {
        panes,
        commands,
        summary,
    })
}

#[tauri::command]
pub fn preview_browser_policies(
    state: State<'_, AppState>,
    request: BrowserPolicyRequest,
) -> Result<BrowserPolicyPreview, String> {
    build_preview(&state, &request)
}

#[tauri::command]
pub fn get_browser_policy_state(state: State<'_, AppState>) -> BrowserPolicyState {
    match load_backup(&state) {
        Some(backup) => BrowserPolicyState {
            has_backup: backup.has_content(),
            created_at: if backup.created_at.is_empty() {
                None
            } else {
                Some(backup.created_at.clone())
            },
            firefox_path: backup.firefox.as_ref().map(|f| f.path.clone()),
            firefox_existed: backup.firefox.as_ref().map(|f| f.existed),
            registry_entries: backup.registry.len(),
        },
        None => BrowserPolicyState::default(),
    }
}

fn backup_restore_commands(backup: &PolicyBackup) -> Vec<String> {
    let mut commands = Vec::new();
    if let Some(firefox) = &backup.firefox {
        if firefox.existed {
            commands.push(platform::choose(
                format!(
                    "Set-Content -Path {} -Encoding UTF8 -Value <saved original content>",
                    platform::ps_quote(&firefox.path)
                ),
                format!(
                    "Set-Content -Path {} -Encoding UTF8 -Value <contenu d'origine sauvegardé>",
                    platform::ps_quote(&firefox.path)
                ),
            ));
        } else {
            commands.push(format!(
                "Remove-Item -LiteralPath {} -Force",
                platform::ps_quote(&firefox.path)
            ));
        }
    }
    for entry in &backup.registry {
        commands.push(registry::format_backup_restore_command(
            &PolicyBackup::as_registry_backup(entry),
        ));
    }
    commands
}

#[tauri::command]
pub fn apply_browser_policies(
    state: State<'_, AppState>,
    request: BrowserPolicyRequest,
    dry_run: bool,
    create_restore_point: bool,
) -> Result<OperationResult, String> {
    let targets = normalize_targets(&request.targets)?;
    let extensions = selected_extensions(&state, &request)?;
    let preview = build_preview(&state, &request)?;

    if targets.is_empty() {
        return Ok(OperationResult::failure(
            &platform::tr("No target", "Aucune cible"),
            platform::tr(
                "Select at least one target browser before applying policies.",
                "Sélectionnez au moins un navigateur cible avant d'appliquer les policies.",
            ),
        ));
    }

    if dry_run {
        return Ok(OperationResult::dry_run(
            &platform::tr("Preview — browser policies", "Aperçu — policies navigateurs"),
            platform::tr(
                "The files and registry keys below would be written. A backup of the existing state would be created before any write.",
                "Les fichiers et clés de registre ci-dessous seraient écrits. Une sauvegarde de l'état existant serait créée avant toute écriture.",
            ),
            preview.commands,
        ));
    }

    if !platform::is_windows() {
        return Ok(OperationResult::failure(
            &platform::tr("Windows required", "Windows requis"),
            platform::tr(
                "Browser policies are only available on Windows.",
                "Les policies navigateurs ne sont disponibles que sous Windows.",
            ),
        ));
    }
    if !platform::is_admin() {
        let mut result = OperationResult::failure(
            &platform::tr("Administrator rights required", "Droits administrateur requis"),
            platform::tr(
                "Writing to Program Files and HKLM requires administrator rights. Restart WinOps as administrator.",
                "L'écriture dans Program Files et HKLM nécessite les droits administrateur. Relancez WinOps en administrateur.",
            ),
        );
        result.commands = preview.commands;
        return Ok(result);
    }

    let mut restore_point: Option<RestorePointOutcome> = None;
    if create_restore_point {
        let outcome = platform::create_restore_point(&platform::tr(
            "Browser policies",
            "Policies navigateurs",
        ));
        if !outcome.created {
            let mut result = OperationResult::failure(
                &platform::tr("Restore point unavailable", "Point de restauration impossible"),
                platform::choose(
                    format!(
                        "Applying the policies was cancelled: the requested restore point could not be created. {}",
                        outcome.message
                    ),
                    format!(
                        "L'application des policies a été annulée : le point de restauration demandé n'a pas pu être créé. {}",
                        outcome.message
                    ),
                ),
            );
            result.commands = preview.commands;
            result.restore_point = Some(outcome);
            return Ok(result);
        }
        restore_point = Some(outcome);
    }

    // 1) Construire la sauvegarde complète avant la moindre écriture.
    let mut backup = load_backup(&state).unwrap_or_default();
    if backup.created_at.is_empty() {
        backup.created_at = platform::now_iso();
    }

    let firefox_content = if targets.iter().any(|t| t == "firefox") {
        Some(build_firefox_json(&request, &extensions))
    } else {
        None
    };

    let mut firefox_target: Option<PathBuf> = None;
    let mut firefox_missing = false;
    if firefox_content.is_some() {
        match firefox_policy_path() {
            Some(path) => {
                if backup.firefox.is_none() {
                    let existed = path.is_file();
                    let original = if existed {
                        match std::fs::read(&path) {
                            Ok(bytes) => Some(String::from_utf8_lossy(&bytes).to_string()),
                            Err(err) => {
                                let mut result = OperationResult::failure(
                                    &platform::tr(
                                        "Could not read policies.json",
                                        "Lecture de policies.json impossible",
                                    ),
                                    platform::choose(
                                        format!(
                                            "Could not back up {}: {err}. Nothing was written.",
                                            path.display()
                                        ),
                                        format!(
                                            "Impossible de sauvegarder {} : {err}. Aucune écriture effectuée.",
                                            path.display()
                                        ),
                                    ),
                                );
                                result.commands = preview.commands;
                                result.restore_point = restore_point;
                                return Ok(result);
                            }
                        }
                    } else {
                        None
                    };
                    backup.firefox = Some(FirefoxBackup {
                        path: path.to_string_lossy().to_string(),
                        existed,
                        original,
                    });
                }
                firefox_target = Some(path);
            }
            None => firefox_missing = true,
        }
    }

    let chromium_targets: Vec<&String> = targets.iter().filter(|t| t.as_str() != "firefox").collect();
    let values = chromium_policy_values(&request, &extensions)?;
    for target in &chromium_targets {
        let (_, key) = chromium_target(*target).ok_or_else(|| {
            platform::choose(
                format!("Unknown Chromium target: {target}"),
                format!("Cible Chromium inconnue : {target}"),
            )
        })?;
        for value in &values {
            let already = backup
                .registry
                .iter()
                .any(|entry| entry.key == key && entry.name == value.name);
            if !already {
                let original = registry::read_raw("HKLM", key, value.name)?;
                let entry = match &original {
                    Some(raw) => PolicyRegistryBackup {
                        key: key.to_string(),
                        name: value.name.to_string(),
                        existed: true,
                        value_type: Some(registry::type_name_from_u32(raw.vtype).to_string()),
                        original_value: Some(registry::decode_raw(raw.vtype, &raw.bytes)),
                        raw_type: Some(raw.vtype),
                        raw_bytes: Some(registry::hex_encode(&raw.bytes)),
                    },
                    None => PolicyRegistryBackup {
                        key: key.to_string(),
                        name: value.name.to_string(),
                        existed: false,
                        value_type: None,
                        original_value: None,
                        raw_type: None,
                        raw_bytes: None,
                    },
                };
                backup.registry.push(entry);
            }
        }
    }

    let had_backup = backup_path(&state).is_file();
    if backup.has_content() {
        save_backup(&state, &backup)?;
    }

    // 2) Écrire les cibles.
    let mut written = 0usize;
    let mut registry_written = 0usize;
    let mut failures: Vec<String> = Vec::new();
    let mut details: Vec<String> = Vec::new();

    if let Some(content) = firefox_content {
        if firefox_missing {
            details.push(platform::tr(
                "Firefox not found (Program Files / Program Files (x86)): policies.json skipped.",
                "Firefox introuvable (Program Files / Program Files (x86)) : policies.json ignoré.",
            ));
        } else if let Some(path) = firefox_target {
            let write_result = (|| -> Result<(), String> {
                if let Some(parent) = path.parent() {
                    std::fs::create_dir_all(parent).map_err(|e| {
                        platform::choose(
                            format!("could not create {}: {e}", parent.display()),
                            format!("création de {} impossible : {e}", parent.display()),
                        )
                    })?;
                }
                let mut payload = content;
                payload.push('\n');
                std::fs::write(&path, payload.as_bytes()).map_err(|e| {
                    platform::choose(
                        format!("could not write {}: {e}", path.display()),
                        format!("écriture de {} impossible : {e}", path.display()),
                    )
                })
            })();
            match write_result {
                Ok(()) => {
                    written += 1;
                    details.push(platform::choose(
                        format!("Firefox: policies.json written ({})", path.display()),
                        format!("Firefox : policies.json écrit ({})", path.display()),
                    ));
                }
                Err(err) => failures.push(platform::choose(
                    format!("Firefox: {err}"),
                    format!("Firefox : {err}"),
                )),
            }
        }
    }

    for target in &chromium_targets {
        let (label, key) = chromium_target(*target).ok_or_else(|| {
            platform::choose(
                format!("Unknown Chromium target: {target}"),
                format!("Cible Chromium inconnue : {target}"),
            )
        })?;
        let mut target_written = 0usize;
        for value in &values {
            match registry::write_raw("HKLM", key, value.name, Some(&value.raw)) {
                Ok(()) => {
                    target_written += 1;
                    written += 1;
                    registry_written += 1;
                }
                Err(err) => failures.push(platform::choose(
                    format!("{label} · {}: {err}", value.name),
                    format!("{label} · {} : {err}", value.name),
                )),
            }
        }
        if target_written > 0 {
            details.push(platform::choose(
                format!(
                    "{label}: {target_written} value(s) written to HKLM\\{key}"
                ),
                format!(
                    "{label} : {target_written} valeur(s) écrite(s) dans HKLM\\{key}"
                ),
            ));
        }
    }

    if written == 0 && failures.is_empty() {
        if !had_backup && backup_path(&state).is_file() && backup.registry.is_empty() && backup.firefox.is_none() {
            let _ = std::fs::remove_file(backup_path(&state));
        }
        let mut result = OperationResult::failure(
            &platform::tr("No policy applied", "Aucune policy appliquée"),
            platform::tr(
                "No target could be written (browser not installed or no value to apply).",
                "Aucune cible n'a pu être écrite (navigateur non installé ou aucune valeur à appliquer).",
            ),
        );
        result.commands = preview.commands;
        result.details = details;
        result.restore_point = restore_point;
        return Ok(result);
    }

    let ok = failures.is_empty();
    let mut result = if ok {
        OperationResult::success(
            &platform::tr(
                "Browser policies applied",
                "Policies navigateurs appliquées",
            ),
            platform::choose(
                format!(
                    "{written} write(s) performed{} · backup of the previous state available for Revert.",
                    if registry_written > 0 {
                        format!(" including {registry_written} registry value(s)")
                    } else {
                        String::new()
                    }
                ),
                format!(
                    "{written} écriture(s) effectuée(s){} · sauvegarde de l'état précédent disponible pour Revert.",
                    if registry_written > 0 {
                        format!(" dont {registry_written} valeur(s) de registre")
                    } else {
                        String::new()
                    }
                ),
            ),
        )
    } else {
        OperationResult::failure(
            &platform::tr(
                "Browser policies partially applied",
                "Policies partiellement appliquées",
            ),
            platform::choose(
                format!(
                    "{written} write(s) succeeded, {} failure(s). The backup allows a Revert.",
                    failures.len()
                ),
                format!(
                    "{written} écriture(s) réussie(s), {} échec(s). La sauvegarde permet un Revert.",
                    failures.len()
                ),
            ),
        )
    };
    if let Some(outcome) = restore_point {
        result.restore_point = Some(outcome);
    }
    result.commands = preview.commands;
    result.details.extend(failures);
    result.details.extend(details);
    Ok(result)
}

#[tauri::command]
pub fn revert_browser_policies(
    state: State<'_, AppState>,
    dry_run: bool,
    create_restore_point: bool,
) -> Result<OperationResult, String> {
    let mut backup = match load_backup(&state) {
        Some(backup) if backup.has_content() => backup,
        _ => {
            return Ok(OperationResult::success(
                &platform::tr("No backup", "Aucune sauvegarde"),
                platform::tr(
                    "No saved browser policy: nothing to restore.",
                    "Aucune policy navigateur sauvegardée : rien à restaurer.",
                ),
            ))
        }
    };

    let commands = backup_restore_commands(&backup);
    if dry_run {
        return Ok(OperationResult::dry_run(
            &platform::tr("Preview — policies revert", "Aperçu — revert policies"),
            platform::choose(
                format!(
                    "The state saved on {} would be restored ({} action(s)). No actual write in Dry-Run.",
                    backup.created_at,
                    commands.len()
                ),
                format!(
                    "L'état sauvegardé le {} serait restauré ({} action(s)). Aucune écriture réelle en Dry-Run.",
                    backup.created_at,
                    commands.len()
                ),
            ),
            commands,
        ));
    }

    if !platform::is_windows() {
        return Ok(OperationResult::failure(
            &platform::tr("Windows required", "Windows requis"),
            platform::tr(
                "The registry and Program Files are only available on Windows.",
                "Le registre et Program Files ne sont disponibles que sous Windows.",
            ),
        ));
    }
    if !platform::is_admin() {
        let mut result = OperationResult::failure(
            &platform::tr("Administrator rights required", "Droits administrateur requis"),
            platform::tr(
                "Restoring policies touches Program Files and/or HKLM. Restart WinOps as administrator.",
                "La restauration des policies touche Program Files et/ou HKLM. Relancez WinOps en administrateur.",
            ),
        );
        result.commands = commands;
        return Ok(result);
    }

    let mut restore_point: Option<RestorePointOutcome> = None;
    if create_restore_point {
        let outcome = platform::create_restore_point(&platform::tr(
            "Browser policies revert",
            "Revert policies navigateurs",
        ));
        if !outcome.created {
            let mut result = OperationResult::failure(
                &platform::tr("Restore point unavailable", "Point de restauration impossible"),
                platform::choose(
                    format!("The Revert was cancelled: {}", outcome.message),
                    format!("Le Revert a été annulé : {}", outcome.message),
                ),
            );
            result.commands = commands;
            result.restore_point = Some(outcome);
            return Ok(result);
        }
        restore_point = Some(outcome);
    }

    let mut restored = 0usize;
    let mut failures: Vec<String> = Vec::new();
    let mut details: Vec<String> = Vec::new();

    if let Some(firefox) = backup.firefox.clone() {
        let path = PathBuf::from(&firefox.path);
        let outcome = if firefox.existed {
            let result = (|| -> Result<(), String> {
                if let Some(parent) = path.parent() {
                    std::fs::create_dir_all(parent).map_err(|e| e.to_string())?;
                }
                std::fs::write(&path, firefox.original.clone().unwrap_or_default().as_bytes())
                    .map_err(|e| {
                        platform::choose(
                            format!("could not write {}: {e}", path.display()),
                            format!("écriture de {} impossible : {e}", path.display()),
                        )
                    })
            })();
            result
        } else if path.exists() {
            std::fs::remove_file(&path).map_err(|e| {
                platform::choose(
                    format!("could not delete {}: {e}", path.display()),
                    format!("suppression de {} impossible : {e}", path.display()),
                )
            })
        } else {
            Ok(())
        };
        match outcome {
            Ok(()) => {
                restored += 1;
                backup.firefox = None;
                details.push(platform::choose(
                    format!("Firefox: original state restored ({})", path.display()),
                    format!("Firefox : état d'origine restauré ({})", path.display()),
                ));
            }
            Err(err) => failures.push(platform::choose(
                format!("Firefox: {err}"),
                format!("Firefox : {err}"),
            )),
        }
    }

    let mut remaining_registry: Vec<PolicyRegistryBackup> = Vec::new();
    for entry in &backup.registry {
        let restore = if entry.existed {
            let raw = if let (Some(raw_type), Some(raw_bytes)) = (entry.raw_type, &entry.raw_bytes) {
                registry::hex_decode(raw_bytes).map(|bytes| RawReg { vtype: raw_type, bytes })
            } else {
                registry::encode_value(
                    entry.value_type.as_deref().unwrap_or("REG_DWORD"),
                    entry.original_value.as_deref().unwrap_or(""),
                )
            };
            match raw {
                Ok(raw) => registry::write_raw("HKLM", &entry.key, &entry.name, Some(&raw)),
                Err(err) => Err(err),
            }
        } else {
            registry::write_raw("HKLM", &entry.key, &entry.name, None)
        };
        match restore {
            Ok(()) => {
                restored += 1;
                details.push(platform::choose(
                    format!("HKLM\\{}\\{} restored", entry.key, entry.name),
                    format!("HKLM\\{}\\{} restauré", entry.key, entry.name),
                ));
            }
            Err(err) => {
                failures.push(platform::choose(
                    format!("HKLM\\{}\\{}: {err}", entry.key, entry.name),
                    format!("HKLM\\{}\\{} : {err}", entry.key, entry.name),
                ));
                remaining_registry.push(entry.clone());
            }
        }
    }
    backup.registry = remaining_registry;

    if !backup.has_content() {
        let _ = std::fs::remove_file(backup_path(&state));
    } else {
        save_backup(&state, &backup)?;
    }

    let ok = failures.is_empty();
    let mut result = if ok {
        OperationResult::success(
            &platform::tr("Browser policies restored", "Policies navigateurs restaurées"),
            platform::choose(
                format!("{restored} item(s) restored to their original state."),
                format!("{restored} élément(s) restauré(s) vers l'état d'origine."),
            ),
        )
    } else {
        OperationResult::failure(
            &platform::tr("Partial revert", "Revert partiel"),
            platform::choose(
                format!(
                    "{restored} item(s) restored, {} failure(s). The remaining backup is kept.",
                    failures.len()
                ),
                format!(
                    "{restored} élément(s) restauré(s), {} échec(s). La sauvegarde restante est conservée.",
                    failures.len()
                ),
            ),
        )
    };
    result.commands = commands;
    result.details = failures.into_iter().chain(details).collect();
    result.restore_point = restore_point;
    Ok(result)
}
