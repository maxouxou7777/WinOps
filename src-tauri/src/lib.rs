mod audit;
mod browsers;
mod models;
mod platform;
mod registry;
mod report;
mod tweaks;
mod users;
mod winget;

use models::*;
use std::path::PathBuf;
use tauri::{Manager, State};

const APPS_JSON: &str = include_str!("../../config/apps.json");
const TWEAKS_JSON: &str = include_str!("../../config/tweaks.json");
const BROWSERS_JSON: &str = include_str!("../../config/browsers.json");
const PROFILE_CLEAN_BASE: &str = include_str!("../../config/profiles/clean-base.json");
const PROFILE_OFFICE_PRO: &str = include_str!("../../config/profiles/office-pro.json");
const PROFILE_GAMING_SIM: &str = include_str!("../../config/profiles/gaming-sim.json");

pub struct AppState {
    pub data_dir: PathBuf,
    pub scripts_dir: PathBuf,
    pub config: ConfigBundle,
    pub hostname: String,
    pub username: String,
}

fn load_config() -> Result<ConfigBundle, String> {
    let apps: AppsConfig =
        serde_json::from_str(APPS_JSON).map_err(|e| format!("config/apps.json invalide : {e}"))?;
    let tweaks: TweaksConfig =
        serde_json::from_str(TWEAKS_JSON).map_err(|e| format!("config/tweaks.json invalide : {e}"))?;
    let browsers: BrowsersConfig = serde_json::from_str(BROWSERS_JSON)
        .map_err(|e| format!("config/browsers.json invalide : {e}"))?;

    let mut profiles: Vec<Profile> = Vec::new();
    for (name, raw) in [
        ("clean-base.json", PROFILE_CLEAN_BASE),
        ("office-pro.json", PROFILE_OFFICE_PRO),
        ("gaming-sim.json", PROFILE_GAMING_SIM),
    ] {
        let profile: Profile = serde_json::from_str(raw)
            .map_err(|e| format!("config/profiles/{name} invalide : {e}"))?;
        profiles.push(profile);
    }

    // Validation de cohérence : chaque app de profil existe dans apps.json.
    let known: Vec<&str> = apps.apps.iter().map(|a| a.id.as_str()).collect();
    for profile in &profiles {
        for app in &profile.apps {
            if !known.contains(&app.as_str()) {
                return Err(format!(
                    "Le profil « {} » référence une application absente de apps.json : {app}",
                    profile.id
                ));
            }
        }
    }

    Ok(ConfigBundle {
        apps,
        profiles,
        tweaks,
        browsers,
    })
}

fn setup(app: &tauri::App) -> Result<(), String> {
    let data_dir = app
        .path()
        .app_data_dir()
        .unwrap_or_else(|_| std::env::temp_dir().join("winops"));
    std::fs::create_dir_all(&data_dir)
        .map_err(|e| format!("Impossible de créer le dossier de données {} : {e}", data_dir.display()))?;
    let scripts_dir = data_dir.join("scripts");
    platform::materialize_scripts(&scripts_dir)?;
    let config = load_config()?;
    app.manage(AppState {
        data_dir,
        scripts_dir,
        config,
        hostname: platform::hostname(),
        username: platform::username(),
    });
    Ok(())
}

#[tauri::command]
fn get_app_info(state: State<'_, AppState>) -> AppInfo {
    AppInfo {
        version: env!("CARGO_PKG_VERSION").to_string(),
        is_admin: platform::is_admin(),
        is_windows: platform::is_windows(),
        hostname: state.hostname.clone(),
        username: state.username.clone(),
        data_dir: state.data_dir.to_string_lossy().to_string(),
        rollback_log_path: tweaks::rollback_log_path(&state).to_string_lossy().to_string(),
    }
}

#[tauri::command]
fn get_config(state: State<'_, AppState>) -> ConfigBundle {
    state.config.clone()
}

#[tauri::command]
fn set_language(language: String) -> String {
    platform::set_language(&language)
}

#[tauri::command]
fn relaunch_as_admin(dry_run: bool) -> Result<OperationResult, String> {
    let exe = std::env::current_exe().map_err(|e| {
        if platform::is_french() {
            format!("Impossible de déterminer le chemin de WinOps : {e}")
        } else {
            format!("Could not determine the WinOps executable path: {e}")
        }
    })?;
    let command = format!(
        "Start-Process -FilePath {} -Verb RunAs",
        platform::ps_quote(&exe.to_string_lossy())
    );

    if dry_run {
        return Ok(OperationResult::dry_run(
            &platform::tr("Preview — relaunch as administrator", "Aperçu — relance en administrateur"),
            platform::tr(
                "WinOps would be relaunched through ShellExecute with the \"runas\" verb. Windows would show a UAC prompt.",
                "WinOps serait relancé via ShellExecute avec le verbe « runas ». Windows afficherait une invite UAC.",
            ),
            vec![command],
        ));
    }

    if !platform::is_windows() {
        return Ok(OperationResult::failure(
            &platform::tr("Windows required", "Windows requis"),
            platform::tr(
                "UAC elevation is only available on Windows.",
                "L'élévation UAC n'est disponible que sous Windows.",
            ),
        ));
    }
    if platform::is_admin() {
        let mut result = OperationResult::success(
            &platform::tr("Already administrator", "Déjà administrateur"),
            platform::tr(
                "WinOps is already running with elevated rights.",
                "WinOps s'exécute déjà avec des droits élevés.",
            ),
        );
        result.commands = vec![command];
        return Ok(result);
    }

    match platform::run_powershell(&command) {
        Ok(_) => {
            let mut result = OperationResult::success(
                &platform::tr("Administrator relaunch requested", "Relance en administrateur demandée"),
                platform::tr(
                    "Accept the UAC prompt: a new elevated WinOps window will open. You can close this instance.",
                    "Acceptez l'invite UAC : une nouvelle fenêtre WinOps élevée va s'ouvrir. Vous pouvez fermer cette instance.",
                ),
            );
            result.commands = vec![command];
            Ok(result)
        }
        Err(err) => {
            let cleaned: String = err.chars().take(500).collect();
            let mut result = OperationResult::failure(
                &platform::tr("Relaunch cancelled", "Relance annulée"),
                if platform::is_french() {
                    format!(
                        "L'élévation n'a pas abouti (invite UAC refusée ou indisponible) : {cleaned}"
                    )
                } else {
                    format!(
                        "Elevation did not complete (UAC prompt declined or unavailable): {cleaned}"
                    )
                },
            );
            result.commands = vec![command];
            Ok(result)
        }
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            setup(app).map_err(|err| -> Box<dyn std::error::Error> { err.into() })?;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_app_info,
            get_config,
            set_language,
            relaunch_as_admin,
            audit::run_audit,
            audit::get_license_report,
            report::export_report,
            report::export_selection,
            tweaks::launch_shortcut,
            tweaks::get_drag_full_windows,
            tweaks::set_drag_full_windows,
            tweaks::get_rollback_log,
            tweaks::get_tweak_states,
            tweaks::apply_tweak,
            tweaks::rollback,
            tweaks::remove_appx,
            winget::run_winget,
            browsers::preview_browser_policies,
            browsers::get_browser_policy_state,
            browsers::apply_browser_policies,
            browsers::revert_browser_policies,
            users::list_users,
            users::create_local_user,
        ])
        .run(tauri::generate_context!())
        .expect("Erreur au lancement de WinOps");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn embedded_config_is_valid() {
        let config = load_config().expect("config embarquée valide");
        assert_eq!(config.profiles.len(), 3);
        assert!(config.apps.apps.len() >= 30, "catalogue winget trop petit");
        assert!(config.tweaks.tweaks.len() >= 10, "catalogue de tweaks trop petit");
        assert!(config.tweaks.appx_allowlist.len() >= 10, "allowlist Appx trop petite");
    }

    #[test]
    fn ids_are_unique() {
        let config = load_config().unwrap();

        let mut app_ids: Vec<&str> = config.apps.apps.iter().map(|a| a.id.as_str()).collect();
        app_ids.sort_unstable();
        let before = app_ids.len();
        app_ids.dedup();
        assert_eq!(before, app_ids.len(), "identifiants d'applications dupliqués");

        let mut tweak_ids: Vec<&str> = config.tweaks.tweaks.iter().map(|t| t.id.as_str()).collect();
        tweak_ids.sort_unstable();
        let before = tweak_ids.len();
        tweak_ids.dedup();
        assert_eq!(before, tweak_ids.len(), "identifiants de tweaks dupliqués");

        let mut families: Vec<&str> = config
            .tweaks
            .appx_allowlist
            .iter()
            .map(|a| a.package_family.as_str())
            .collect();
        families.sort_unstable();
        let before = families.len();
        families.dedup();
        assert_eq!(before, families.len(), "package families dupliqués dans l'allowlist");
    }

    #[test]
    fn tweaks_have_apply_revert_and_known_risk() {
        let config = load_config().unwrap();
        for tweak in &config.tweaks.tweaks {
            assert!(!tweak.apply.is_empty(), "{} sans opération apply", tweak.id);
            assert!(!tweak.revert.is_empty(), "{} sans opération revert", tweak.id);
            assert!(
                ["safe", "moderate", "destructive"].contains(&tweak.risk.as_str()),
                "risque inconnu pour {} : {}",
                tweak.id,
                tweak.risk
            );
            for change in tweak.apply.iter().chain(tweak.revert.iter()) {
                assert!(
                    ["HKCU", "HKLM"].contains(&change.hive.as_str()),
                    "ruche inattendue pour {}",
                    tweak.id
                );
                crate::registry::encode_change(change)
                    .unwrap_or_else(|e| panic!("valeur invalide dans {} : {e}", tweak.id));
            }
        }
        assert!(config.tweaks.tweaks.iter().any(|t| t.risk == "destructive"));
        assert!(config.tweaks.tweaks.iter().any(|t| t.risk == "safe"));
        assert!(config.tweaks.tweaks.iter().any(|t| t.risk == "moderate"));
    }

    #[test]
    fn browser_extensions_are_coherent() {
        let config = load_config().unwrap();
        assert!(!config.browsers.extensions.is_empty());
        for extension in &config.browsers.extensions {
            assert!(!extension.firefox.id.is_empty());
            assert!(extension.firefox.url.starts_with("https://"));
            assert!(extension.chromium.id.len() >= 16);
            assert!(extension.chromium.update_url.starts_with("https://"));
        }
    }

    #[cfg(windows)]
    #[test]
    fn windows_readonly_smoke() {
        let dir = std::env::temp_dir().join(format!("winops-test-{}", uuid::Uuid::new_v4()));
        let scripts_dir = dir.join("scripts");
        platform::materialize_scripts(&scripts_dir).expect("matérialisation des scripts");
        let state = AppState {
            data_dir: dir.clone(),
            scripts_dir,
            config: load_config().unwrap(),
            hostname: platform::hostname(),
            username: platform::username(),
        };

        let report = audit::collect_audit(&state).expect("audit réel");
        assert!(!report.system.hostname.is_empty());
        assert!(!report.system.windows_product_name.is_empty());
        assert!(report.hardware.cpu.threads >= 1);
        assert!(report.hardware.ram.total_bytes > 0);

        let licenses = audit::collect_licenses(&state).expect("licences réelles");
        assert!(!licenses.windows.status.is_empty());
        assert!(!licenses.office.summary.is_empty());

        let preview = browsers::build_preview(
            &state,
            &BrowserPolicyRequest {
                targets: vec!["firefox".into(), "chrome".into()],
                extensions: vec!["ublock-origin".into(), "bitwarden".into()],
                disable_telemetry: true,
                disable_suggestions: true,
            },
        )
        .expect("aperçu policies");
        assert_eq!(preview.panes.len(), 2);
        assert!(preview.commands.iter().any(|c| c.contains("MetricsReportingEnabled")));
        assert!(preview.commands.iter().any(|c| c.contains("ExtensionInstallForcelist")));

        let drag = tweaks::current_drag_state().expect("état DragFullWindows");
        assert!(drag.key_path.contains("DragFullWindows"));

        let users = users::list_users().expect("comptes locaux");
        assert!(!users.is_empty());

        let _ = std::fs::remove_dir_all(&dir);
    }
}
