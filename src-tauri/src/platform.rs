use crate::models::RestorePointOutcome;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::sync::{OnceLock, RwLock};

pub const AUDIT_SCRIPT: &str = include_str!("../../scripts/modules/audit.ps1");
pub const DEBLOAT_SCRIPT: &str = include_str!("../../scripts/modules/debloat.ps1");

pub const CREATE_NO_WINDOW: u32 = 0x0800_0000;

static LANGUAGE: OnceLock<RwLock<String>> = OnceLock::new();

fn language_lock() -> &'static RwLock<String> {
    LANGUAGE.get_or_init(|| RwLock::new("en".to_string()))
}

/// Définit la langue de l'interface et des messages backend ("en" par défaut, "fr" optionnel).
pub fn set_language(language: &str) -> String {
    let normalized = if language.trim().eq_ignore_ascii_case("fr") { "fr" } else { "en" };
    if let Ok(mut guard) = language_lock().write() {
        *guard = normalized.to_string();
    }
    normalized.to_string()
}

pub fn language() -> String {
    language_lock()
        .read()
        .map(|guard| guard.clone())
        .unwrap_or_else(|_| "en".to_string())
}

pub fn is_french() -> bool {
    language() == "fr"
}

/// Retourne la chaîne anglaise (défaut) ou française selon la langue active.
pub fn tr(english: &str, french: &str) -> String {
    if is_french() {
        french.to_string()
    } else {
        english.to_string()
    }
}

/// Choisit entre deux chaînes déjà formatées selon la langue active.
pub fn choose(english: String, french: String) -> String {
    if is_french() {
        french
    } else {
        english
    }
}

/// Choisit un libellé localisé optionnel (le français retombe sur l'anglais s'il est absent).
pub fn loc(english: &str, french: Option<&str>) -> String {
    if is_french() {
        french.filter(|value| !value.is_empty()).unwrap_or(english).to_string()
    } else {
        english.to_string()
    }
}

pub fn is_windows() -> bool {
    cfg!(windows)
}

pub fn hide_window(cmd: &mut Command) {
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }
    #[cfg(not(windows))]
    {
        let _ = cmd;
    }
}

pub fn ps_quote(value: &str) -> String {
    format!("'{}'", value.replace('\'', "''"))
}

pub fn powershell_base() -> Command {
    let mut cmd = Command::new("powershell.exe");
    cmd.args([
        "-NoProfile",
        "-NonInteractive",
        "-ExecutionPolicy",
        "Bypass",
    ]);
    cmd.stdin(Stdio::null());
    cmd
}

/// Exécute une commande en capturant stdout/stderr, sans console visible.
pub fn run_command(mut cmd: Command) -> Result<(i32, String, String), String> {
    hide_window(&mut cmd);
    let output = cmd
        .output()
        .map_err(|e| format!("Impossible de lancer la commande : {e}"))?;
    let code = output.status.code().unwrap_or(-1);
    let stdout = String::from_utf8_lossy(&output.stdout).to_string();
    let stderr = String::from_utf8_lossy(&output.stderr).to_string();
    Ok((code, stdout, stderr))
}

fn command_error(context: &str, code: i32, stdout: &str, stderr: &str) -> String {
    let detail = if !stderr.trim().is_empty() {
        stderr.trim()
    } else {
        stdout.trim()
    };
    let short: String = detail.chars().take(700).collect();
    if short.is_empty() {
        format!("{context} (code {code})")
    } else {
        format!("{context} (code {code}) : {short}")
    }
}

pub fn run_powershell(script: &str) -> Result<String, String> {
    let mut cmd = powershell_base();
    cmd.args(["-Command", script]);
    let (code, stdout, stderr) = run_command(cmd)?;
    if code != 0 {
        return Err(command_error("PowerShell a échoué", code, &stdout, &stderr));
    }
    Ok(stdout)
}

pub fn run_powershell_script(path: &Path, args: &[String]) -> Result<String, String> {
    let mut cmd = powershell_base();
    cmd.arg("-File").arg(path);
    cmd.args(args);
    let (code, stdout, stderr) = run_command(cmd)?;
    if code != 0 {
        return Err(command_error(
            "Le script PowerShell a échoué",
            code,
            &stdout,
            &stderr,
        ));
    }
    Ok(stdout)
}

pub fn is_admin() -> bool {
    static ADMIN: OnceLock<bool> = OnceLock::new();
    *ADMIN.get_or_init(|| {
        if !is_windows() {
            return false;
        }
        let script = "[Console]::Out.Write(([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator))";
        run_powershell(script)
            .map(|out| out.trim().eq_ignore_ascii_case("true"))
            .unwrap_or(false)
    })
}

pub fn hostname() -> String {
    std::env::var("COMPUTERNAME")
        .or_else(|_| std::env::var("HOSTNAME"))
        .unwrap_or_else(|_| "poste-local".to_string())
}

pub fn username() -> String {
    std::env::var("USERNAME")
        .or_else(|_| std::env::var("USER"))
        .unwrap_or_else(|_| "utilisateur".to_string())
}

pub fn now_iso() -> String {
    chrono::Local::now()
        .format("%Y-%m-%dT%H:%M:%S%:z")
        .to_string()
}

pub fn file_stamp() -> String {
    chrono::Local::now().format("%Y%m%d-%H%M%S").to_string()
}

/// Écrit les scripts embarqués (utilisés par l'audit et le debloat) dans le dossier de données.
pub fn materialize_scripts(scripts_dir: &Path) -> Result<(), String> {
    std::fs::create_dir_all(scripts_dir)
        .map_err(|e| format!("Impossible de créer {} : {e}", scripts_dir.display()))?;
    std::fs::write(scripts_dir.join("audit.ps1"), AUDIT_SCRIPT.as_bytes())
        .map_err(|e| format!("Impossible d'écrire audit.ps1 : {e}"))?;
    std::fs::write(scripts_dir.join("debloat.ps1"), DEBLOAT_SCRIPT.as_bytes())
        .map_err(|e| format!("Impossible d'écrire debloat.ps1 : {e}"))?;
    Ok(())
}

pub fn parse_json_output<T: serde::de::DeserializeOwned>(raw: &str) -> Result<T, String> {
    let trimmed = raw.trim().trim_start_matches('\u{feff}').trim();
    match serde_json::from_str::<T>(trimmed) {
        Ok(value) => Ok(value),
        Err(first_error) => {
            let start = trimmed.find('{').or_else(|| trimmed.find('['));
            let end = trimmed.rfind('}').or_else(|| trimmed.rfind(']'));
            if let (Some(start), Some(end)) = (start, end) {
                if end > start {
                    if let Ok(value) = serde_json::from_str::<T>(&trimmed[start..=end]) {
                        return Ok(value);
                    }
                }
            }
            Err(format!("Réponse JSON invalide : {first_error}"))
        }
    }
}

pub fn documents_dir(fallback: &Path) -> PathBuf {
    static DOCS: OnceLock<PathBuf> = OnceLock::new();
    DOCS.get_or_init(|| {
        if is_windows() {
            if let Ok(out) = run_powershell("[Console]::Out.Write([Environment]::GetFolderPath('MyDocuments'))") {
                let trimmed = out.trim();
                if !trimmed.is_empty() {
                    let path = PathBuf::from(trimmed);
                    if path.exists() {
                        return path;
                    }
                }
            }
        }
        if let Ok(profile) = std::env::var("USERPROFILE") {
            let candidate = PathBuf::from(profile).join("Documents");
            if candidate.exists() {
                return candidate;
            }
        }
        fallback.to_path_buf()
    })
    .clone()
}

pub fn create_restore_point(description: &str) -> RestorePointOutcome {
    let short: String = description.chars().take(96).collect();
    let desc = format!("WinOps - {short}");
    if !is_windows() {
        return RestorePointOutcome {
            requested: true,
            created: false,
            message: tr(
                "System Restore is only available on Windows.",
                "Point de restauration indisponible hors Windows.",
            ),
        };
    }
    if !is_admin() {
        return RestorePointOutcome {
            requested: true,
            created: false,
            message: tr(
                "Administrator rights are required to create a System Restore point.",
                "Droits administrateur requis pour créer un point de restauration.",
            ),
        };
    }

    let script = format!(
        "$ErrorActionPreference='Stop'; try {{ Enable-ComputerRestore -Drive \"$env:SystemDrive\\\" -ErrorAction SilentlyContinue }} catch {{ }}; Checkpoint-Computer -Description {} -RestorePointType 'MODIFY_SETTINGS' -ErrorAction Stop | Out-Null; [Console]::Out.Write('OK')",
        ps_quote(&desc)
    );

    match run_powershell(&script) {
        Ok(out) if out.contains("OK") => RestorePointOutcome {
            requested: true,
            created: true,
            message: if is_french() {
                format!("Point de restauration créé : « {desc} ».")
            } else {
                format!("System Restore point created: \"{desc}\".")
            },
        },
        Ok(_) => RestorePointOutcome {
            requested: true,
            created: false,
            message: tr(
                "Checkpoint-Computer did not confirm creation of the restore point.",
                "Checkpoint-Computer n'a pas confirmé la création du point de restauration.",
            ),
        },
        Err(err) => {
            let cleaned: String = err.chars().take(500).collect();
            RestorePointOutcome {
                requested: true,
                created: false,
                message: if is_french() {
                    format!(
                        "Point de restauration impossible : {cleaned}. Vérifiez la Protection du système ou relancez sans point de restauration."
                    )
                } else {
                    format!(
                        "Could not create a restore point: {cleaned}. Check System Protection or retry without a restore point."
                    )
                },
            }
        }
    }
}
