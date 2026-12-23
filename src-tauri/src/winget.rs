use crate::models::{OperationResult, RestorePointOutcome, WingetLog};
use crate::platform;
use crate::AppState;
use std::io::{BufRead, BufReader};
use std::process::{Command, Stdio};
use tauri::{AppHandle, Emitter, State};

const WINGET_ALREADY_INSTALLED: i32 = -1_978_335_189;

fn winget_args(id: &str) -> Vec<String> {
    vec![
        "install".to_string(),
        "--id".to_string(),
        id.to_string(),
        "--exact".to_string(),
        "--silent".to_string(),
        "--accept-package-agreements".to_string(),
        "--accept-source-agreements".to_string(),
        "--disable-interactivity".to_string(),
    ]
}

fn winget_command_line(id: &str) -> String {
    format!(
        "winget install --id {id} --exact --silent --accept-package-agreements --accept-source-agreements --disable-interactivity"
    )
}

fn emit_log(app: &AppHandle, package: &str, stream: &str, line: impl Into<String>) {
    let _ = app.emit(
        "winget-log",
        WingetLog {
            package: package.to_string(),
            stream: stream.to_string(),
            line: line.into(),
        },
    );
}

#[tauri::command]
pub fn run_winget(
    app: AppHandle,
    state: State<'_, AppState>,
    packages: Vec<String>,
    dry_run: bool,
    create_restore_point: bool,
) -> Result<OperationResult, String> {
    let known: Vec<&str> = state.config.apps.apps.iter().map(|a| a.id.as_str()).collect();
    let mut selected: Vec<String> = Vec::new();
    for package in packages {
        let trimmed = package.trim().to_string();
        if !trimmed.is_empty() && !selected.contains(&trimmed) {
            selected.push(trimmed);
        }
    }
    if selected.is_empty() {
        return Ok(OperationResult::failure(
            "Aucune application",
            "Sélectionnez au moins une application dans le catalogue ou chargez un profil.",
        ));
    }
    let unknown: Vec<String> = selected
        .iter()
        .filter(|package| !known.contains(&package.as_str()))
        .cloned()
        .collect();
    if !unknown.is_empty() {
        return Ok(OperationResult::failure(
            "Applications hors catalogue",
            format!("Identifiant(s) winget inconnu(s) : {}", unknown.join(", ")),
        ));
    }

    let commands: Vec<String> = selected.iter().map(|id| winget_command_line(id)).collect();

    if dry_run {
        return Ok(OperationResult::dry_run(
            "Aperçu — installation winget",
            format!(
                "{} application(s) seraient installées silencieusement, une par une. Aucune commande winget n'est exécutée en Dry-Run.",
                selected.len()
            ),
            commands,
        ));
    }

    if !platform::is_windows() {
        return Ok(OperationResult::failure(
            "Windows requis",
            "winget n'est disponible que sous Windows 10/11.",
        ));
    }

    let mut restore_point: Option<RestorePointOutcome> = None;
    if create_restore_point {
        let outcome = platform::create_restore_point("Installation d'applications winget");
        if !outcome.created {
            let mut result = OperationResult::failure(
                "Point de restauration impossible",
                format!(
                    "L'installation a été annulée : le point de restauration demandé n'a pas pu être créé. {}",
                    outcome.message
                ),
            );
            result.commands = commands;
            result.restore_point = Some(outcome);
            return Ok(result);
        }
        restore_point = Some(outcome);
    }

    let mut installed = 0usize;
    let mut already = 0usize;
    let mut failed = 0usize;
    let mut details: Vec<String> = Vec::new();

    for id in &selected {
        let command_line = winget_command_line(id);
        emit_log(&app, id, "status", format!("$ {command_line}"));

        let mut cmd = Command::new("winget.exe");
        cmd.args(winget_args(id));
        cmd.stdin(Stdio::null());
        cmd.stdout(Stdio::piped());
        cmd.stderr(Stdio::piped());
        platform::hide_window(&mut cmd);

        let mut child = match cmd.spawn() {
            Ok(child) => child,
            Err(err) => {
                failed += 1;
                let msg = format!("{id} : impossible de lancer winget.exe ({err})");
                emit_log(&app, id, "stderr", format!("Erreur : {err}"));
                details.push(msg);
                continue;
            }
        };

        let stdout = child.stdout.take();
        let stderr = child.stderr.take();
        let app_out = app.clone();
        let app_err = app.clone();
        let id_out = id.clone();
        let id_err = id.clone();

        let out_thread = std::thread::spawn(move || {
            if let Some(pipe) = stdout {
                for line in BufReader::new(pipe).lines().map_while(Result::ok) {
                    let trimmed = line.trim_end().to_string();
                    if !trimmed.is_empty() {
                        emit_log(&app_out, &id_out, "stdout", trimmed);
                    }
                }
            }
        });
        let err_thread = std::thread::spawn(move || {
            if let Some(pipe) = stderr {
                for line in BufReader::new(pipe).lines().map_while(Result::ok) {
                    let trimmed = line.trim_end().to_string();
                    if !trimmed.is_empty() {
                        emit_log(&app_err, &id_err, "stderr", trimmed);
                    }
                }
            }
        });

        let status = child.wait();
        let _ = out_thread.join();
        let _ = err_thread.join();

        match status {
            Ok(status) => {
                let code = status.code().unwrap_or(-1);
                if code == 0 {
                    installed += 1;
                    emit_log(&app, id, "status", "Terminé : installation réussie.");
                    details.push(format!("{id} : installé"));
                } else if code == WINGET_ALREADY_INSTALLED {
                    already += 1;
                    emit_log(&app, id, "status", "Terminé : déjà installé ou aucune mise à jour applicable.");
                    details.push(format!("{id} : déjà installé / à jour"));
                } else {
                    failed += 1;
                    emit_log(&app, id, "stderr", format!("Échec winget (code {code})."));
                    details.push(format!("{id} : échec (code {code})"));
                }
            }
            Err(err) => {
                failed += 1;
                emit_log(&app, id, "stderr", format!("Erreur d'attente de winget : {err}"));
                details.push(format!("{id} : erreur de processus ({err})"));
            }
        }
    }

    let ok = failed == 0;
    let mut result = if ok {
        OperationResult::success(
            "Installation winget terminée",
            format!("{installed} installée(s) · {already} déjà présente(s) · {failed} échec(s)."),
        )
    } else {
        OperationResult::failure(
            "Installation winget partielle",
            format!("{installed} installée(s) · {already} déjà présente(s) · {failed} échec(s). Consultez la console et les détails."),
        )
    };
    result.commands = commands;
    result.details = details;
    result.restore_point = restore_point;
    Ok(result)
}
