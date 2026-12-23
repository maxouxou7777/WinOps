use crate::models::{AuditReport, OperationResult};
use crate::platform;
use crate::AppState;
use chrono::DateTime;
use std::path::PathBuf;
use tauri::State;

const REPORT_CSS: &str = r#"
:root { color-scheme: light; }
* { box-sizing: border-box; }
body { margin: 0; background: #F3F4F6; color: #14161A; font: 14px/1.5 "Segoe UI", -apple-system, BlinkMacSystemFont, Arial, sans-serif; }
.page { max-width: 980px; margin: 28px auto; background: #FFFFFF; border: 1px solid #D9DDE3; }
header.top { display: flex; justify-content: space-between; align-items: flex-start; gap: 24px; padding: 28px 32px 22px; border-bottom: 1px solid #D9DDE3; }
.eyebrow { font-size: 11px; letter-spacing: .12em; text-transform: uppercase; color: #5E6673; font-weight: 600; }
h1 { margin: 6px 0 4px; font-size: 26px; line-height: 1.2; letter-spacing: -.02em; }
.sub { margin: 0; color: #5E6673; font-size: 12.5px; }
.brand { text-align: right; font-weight: 700; font-size: 18px; letter-spacing: -.02em; white-space: nowrap; }
.brand span { display: block; margin-top: 3px; font: 500 11px/1.2 Consolas, "JetBrains Mono", monospace; color: #5E6673; }
main { padding: 24px 32px 12px; }
section { margin-bottom: 26px; page-break-inside: avoid; }
h2 { margin: 0 0 10px; padding-bottom: 6px; border-bottom: 1px solid #D9DDE3; font-size: 13px; letter-spacing: .08em; text-transform: uppercase; color: #3B4250; font-weight: 700; }
h3 { margin: 16px 0 6px; font-size: 13px; }
.grid4 { display: grid; grid-template-columns: repeat(4, 1fr); border: 1px solid #D9DDE3; }
.cell { padding: 11px 13px; border-right: 1px solid #D9DDE3; min-width: 0; }
.cell:last-child { border-right: 0; }
.cell .lbl { font-size: 10px; letter-spacing: .09em; text-transform: uppercase; color: #5E6673; font-weight: 600; }
.cell .val { margin-top: 4px; font-size: 15px; font-weight: 650; overflow-wrap: anywhere; }
.cell .hint { margin-top: 2px; font-size: 11.5px; color: #5E6673; overflow-wrap: anywhere; }
table { width: 100%; border-collapse: collapse; border: 1px solid #D9DDE3; }
th { text-align: left; padding: 7px 10px; background: #F6F7F9; border-bottom: 1px solid #D9DDE3; font-size: 10.5px; letter-spacing: .07em; text-transform: uppercase; color: #5E6673; }
td { padding: 8px 10px; border-bottom: 1px solid #E6E9ED; vertical-align: top; font-size: 13px; }
tr:last-child td { border-bottom: 0; }
td.mono, .mono { font-family: Consolas, "JetBrains Mono", "Courier New", monospace; font-size: 12px; }
td.num { text-align: right; white-space: nowrap; font-family: Consolas, "JetBrains Mono", monospace; font-size: 12px; }
.kv td:first-child { width: 190px; color: #5E6673; }
.badge { display: inline-block; padding: 2px 7px; border: 1px solid currentColor; border-radius: 3px; font-size: 11px; font-weight: 650; letter-spacing: .02em; }
.ok { color: #15803D; }
.warn { color: #B45309; }
.err { color: #B91C1C; }
.muted { color: #5E6673; }
.note { margin: 7px 0 0; font-size: 12px; color: #5E6673; }
.two { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
footer { padding: 14px 32px 20px; border-top: 1px solid #D9DDE3; color: #5E6673; font-size: 11.5px; display: flex; justify-content: space-between; gap: 16px; }
@media print { body { background: #FFFFFF; } .page { margin: 0; border: 0; max-width: none; } main { padding-bottom: 0; } }
@media (max-width: 760px) { .grid4, .two { grid-template-columns: 1fr 1fr; } header.top { flex-direction: column; } .brand { text-align: left; } }
"#;

fn esc(value: &str) -> String {
    value
        .replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
        .replace('\'', "&#39;")
}

fn md(value: &str) -> String {
    value.replace('|', "\\|").replace('\n', " ")
}

fn md_item(indent: &str, label: &str, value: &str) -> String {
    platform::choose(
        format!("{indent}- **{label}**: {value}\n"),
        format!("{indent}- **{label}** : {value}\n"),
    )
}

fn human_bytes_for(bytes: u64, french: bool) -> String {
    let units: [&str; 5] = if french {
        ["o", "Ko", "Mo", "Go", "To"]
    } else {
        ["B", "KB", "MB", "GB", "TB"]
    };
    let mut value = bytes as f64;
    let mut unit = 0usize;
    while value >= 1024.0 && unit < units.len() - 1 {
        value /= 1024.0;
        unit += 1;
    }
    let formatted = if unit == 0 || (value - value.round()).abs() < 0.005 {
        format!("{value:.0}")
    } else if value >= 100.0 {
        format!("{value:.0}")
    } else if value >= 10.0 {
        format!("{value:.1}")
    } else {
        format!("{value:.2}")
    };
    let formatted = if french {
        formatted.replace('.', ",")
    } else {
        formatted
    };
    format!("{} {}", formatted, units[unit])
}

fn human_bytes(bytes: u64) -> String {
    human_bytes_for(bytes, platform::is_french())
}

fn ghz(mhz: u32) -> String {
    let formatted = format!("{:.2}", mhz as f64 / 1000.0);
    if platform::is_french() {
        formatted.replace('.', ",")
    } else {
        formatted
    }
}

fn display_date(iso: &str) -> String {
    DateTime::parse_from_rfc3339(iso)
        .map(|dt| {
            if platform::is_french() {
                dt.format("%d/%m/%Y à %H:%M").to_string()
            } else {
                dt.format("%Y-%m-%d %H:%M").to_string()
            }
        })
        .unwrap_or_else(|_| iso.to_string())
}

fn percent_free(free: u64, total: u64) -> u32 {
    if total == 0 {
        0
    } else {
        ((free as f64 / total as f64) * 100.0).round() as u32
    }
}

fn key_value_rows(report: &AuditReport) -> Vec<(String, String)> {
    let sys = &report.system;
    let mut rows = Vec::new();
    rows.push((
        platform::tr("Edition", "Édition"),
        sys.windows_product_name.clone(),
    ));
    rows.push((
        "Version".to_string(),
        format!("{} · build {}", sys.windows_version, sys.build_number),
    ));
    rows.push(("Architecture".to_string(), sys.architecture.clone()));
    rows.push((
        platform::tr("Host name", "Nom d'hôte"),
        sys.hostname.clone(),
    ));
    rows.push((
        platform::tr("Model", "Modèle"),
        format!("{} {}", sys.manufacturer, sys.model).trim().to_string(),
    ));
    rows.push((
        platform::tr("Installed on", "Installé le"),
        sys.install_date.clone().unwrap_or_else(|| "—".to_string()),
    ));
    rows.push(("Windows Update".to_string(), sys.update.status.clone()));
    rows.push((
        platform::tr("Latest hotfix", "Dernier correctif"),
        match (&sys.update.last_hotfix_id.is_empty(), &sys.update.last_hotfix_date) {
            (false, Some(date)) => format!("{} ({})", sys.update.last_hotfix_id, date),
            (false, None) => sys.update.last_hotfix_id.clone(),
            (true, _) => "—".to_string(),
        },
    ));
    rows
}

fn render_html(report: &AuditReport) -> String {
    let hw = &report.hardware;
    let sys = &report.system;
    let lic = &report.licenses;
    let win_ok = lic.windows.is_active;

    let mut html = String::new();
    html.push_str(&format!(
        "<!doctype html><html lang=\"{}\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width, initial-scale=1\"><title>",
        if platform::is_french() { "fr" } else { "en" }
    ));
    html.push_str(&esc(&platform::choose(
        format!("WinOps Audit Report — {}", sys.hostname),
        format!("Rapport WinOps — {}", sys.hostname),
    )));
    html.push_str("</title><style>");
    html.push_str(REPORT_CSS);
    html.push_str("</style></head><body><div class=\"page\">");

    html.push_str(&format!(
        "<header class=\"top\"><div><div class=\"eyebrow\">{}</div>",
        platform::tr(
            "Audit report · Workstation delivery",
            "Rapport d'audit · Livraison de poste"
        )
    ));
    html.push_str(&format!(
        "<h1>{}</h1>",
        esc(&platform::choose(
            format!("Workstation {}", sys.hostname),
            format!("Poste {}", sys.hostname),
        ))
    ));
    html.push_str(&format!(
        "<p class=\"sub\">{}</p>",
        platform::choose(
            format!(
                "Generated on {} · {} · {}",
                esc(&display_date(&report.generated_at)),
                esc(&sys.windows_product_name),
                esc(&sys.build_number)
            ),
            format!(
                "Généré le {} · {} · {}",
                esc(&display_date(&report.generated_at)),
                esc(&sys.windows_product_name),
                esc(&sys.build_number)
            ),
        )
    ));
    html.push_str(&format!(
        "</div><div class=\"brand\">WinOps<span>{}</span></div></header><main>",
        format!(
            "v{} · {}",
            env!("CARGO_PKG_VERSION"),
            platform::tr("local audit", "audit local")
        )
    ));

    // Synthèse
    html.push_str(&format!(
        "<section><h2>{}</h2><div class=\"grid4\">",
        platform::tr("Summary", "Synthèse")
    ));
    html.push_str(&format!(
        "<div class=\"cell\"><div class=\"lbl\">{}</div><div class=\"val\">{}</div><div class=\"hint\">{}</div></div>",
        platform::tr("Processor", "Processeur"),
        esc(&hw.cpu.name),
        platform::choose(
            format!(
                "{} cores · {} threads · {} GHz",
                hw.cpu.cores,
                hw.cpu.threads,
                ghz(hw.cpu.max_clock_mhz)
            ),
            format!(
                "{} cœurs · {} threads · {} GHz",
                hw.cpu.cores,
                hw.cpu.threads,
                ghz(hw.cpu.max_clock_mhz)
            ),
        )
    ));
    html.push_str(&format!(
        "<div class=\"cell\"><div class=\"lbl\">{}</div><div class=\"val\">{}</div><div class=\"hint\">{}</div></div>",
        platform::tr("Memory", "Mémoire"),
        esc(&human_bytes(hw.ram.total_bytes)),
        platform::choose(
            format!(
                "{} MT/s · {} module(s) {}",
                hw.ram.speed_mhz,
                hw.ram.module_count,
                esc(&hw.ram.memory_type)
            ),
            format!(
                "{} MT/s · {} module(s) {}",
                hw.ram.speed_mhz,
                hw.ram.module_count,
                esc(&hw.ram.memory_type)
            ),
        )
    ));
    let (total_disk, free_disk) = report
        .disks
        .iter()
        .fold((0u64, 0u64), |acc, d| (acc.0 + d.size_bytes, acc.1 + d.free_bytes));
    html.push_str(&format!(
        "<div class=\"cell\"><div class=\"lbl\">{}</div><div class=\"val\">{}</div><div class=\"hint\">{}</div></div>",
        platform::tr("Storage", "Stockage"),
        platform::choose(
            format!("{} free", esc(&human_bytes(free_disk))),
            format!("{} libres", esc(&human_bytes(free_disk))),
        ),
        platform::choose(
            format!(
                "of {} · {}% free",
                esc(&human_bytes(total_disk)),
                percent_free(free_disk, total_disk)
            ),
            format!(
                "sur {} · {} % libre",
                esc(&human_bytes(total_disk)),
                percent_free(free_disk, total_disk)
            ),
        )
    ));
    html.push_str(&format!(
        "<div class=\"cell\"><div class=\"lbl\">{}</div><div class=\"val {}\">{}</div><div class=\"hint\">{}</div></div>",
        platform::tr("Windows license", "Licence Windows"),
        if win_ok { "ok" } else { "err" },
        esc(&lic.windows.status),
        platform::choose(
            format!(
                "{} · partial key {}",
                esc(&lic.windows.channel),
                esc(if lic.windows.partial_key.is_empty() { "—" } else { &lic.windows.partial_key })
            ),
            format!(
                "{} · clé partielle {}",
                esc(&lic.windows.channel),
                esc(if lic.windows.partial_key.is_empty() { "—" } else { &lic.windows.partial_key })
            ),
        )
    ));
    html.push_str("</div></section>");

    // Matériel
    html.push_str(&format!(
        "<section><h2>{}</h2><table class=\"kv\"><tbody>",
        platform::tr("Hardware", "Matériel")
    ));
    html.push_str(&format!(
        "<tr><td>{}</td><td><strong>{}</strong><br><span class=\"muted\">{}</span></td></tr>",
        platform::tr("Processor", "Processeur"),
        esc(&hw.cpu.name),
        esc(&hw.cpu.manufacturer)
    ));
    let mut ram_line = format!(
        "{} · {} MT/s{} · {} module(s)",
        human_bytes(hw.ram.total_bytes),
        hw.ram.speed_mhz,
        if hw.ram.memory_type.is_empty() { String::new() } else { format!(" · {}", hw.ram.memory_type) },
        hw.ram.module_count
    );
    if !hw.ram.modules.is_empty() {
        let parts: Vec<String> = hw
            .ram
            .modules
            .iter()
            .map(|m| {
                let maker = if m.manufacturer.is_empty() { "—".to_string() } else { m.manufacturer.clone() };
                format!("{} · {} · {}", human_bytes(m.capacity_bytes), maker, m.part_number)
            })
            .collect();
        ram_line.push_str(&format!("<br><span class=\"mono muted\">{}</span>", esc(&parts.join("  /  "))));
    }
    html.push_str(&format!(
        "<tr><td>{}</td><td>{}</td></tr>",
        platform::tr("Memory", "Mémoire"),
        ram_line
    ));
    for gpu in &hw.gpus {
        let mut line = format!("<strong>{}</strong>", esc(&gpu.name));
        line.push_str(&format!(
            "<br><span class=\"muted\">Driver <span class=\"mono\">{}</span>{}{}</span>",
            esc(&gpu.driver_version),
            gpu.driver_date.as_ref().map(|d| format!(" · {}", esc(d))).unwrap_or_default(),
            if gpu.vram_bytes > 0 { format!(" · {} VRAM", human_bytes(gpu.vram_bytes)) } else { String::new() }
        ));
        html.push_str(&format!(
            "<tr><td>{}</td><td>{}</td></tr>",
            platform::tr("Graphics card", "Carte graphique"),
            line
        ));
    }
    html.push_str("</tbody></table>");

    html.push_str(&format!(
        "<h3>{}</h3><table><thead><tr><th>{}</th><th>{}</th><th>{}</th><th style=\"text-align:right\">{}</th><th style=\"text-align:right\">{}</th><th style=\"text-align:right\">{}</th></tr></thead><tbody>",
        platform::tr("Disks", "Disques"),
        platform::tr("Drive", "Lecteur"),
        platform::tr("Volume", "Volume"),
        platform::tr("System", "Système"),
        platform::tr("Free", "Libre"),
        platform::tr("Total", "Total"),
        platform::tr("% free", "% libre")
    ));
    if report.disks.is_empty() {
        html.push_str(&format!(
            "<tr><td colspan=\"6\" class=\"muted\">{}</td></tr>",
            platform::tr("No logical drive detected.", "Aucun disque logique détecté.")
        ));
    }
    for disk in &report.disks {
        html.push_str(&format!(
            "<tr><td class=\"mono\">{}</td><td>{}</td><td class=\"mono\">{}</td><td class=\"num\">{}</td><td class=\"num\">{}</td><td class=\"num\">{}</td></tr>",
            esc(&disk.device_id),
            esc(if disk.volume_name.is_empty() { "—" } else { &disk.volume_name }),
            esc(&disk.file_system),
            esc(&human_bytes(disk.free_bytes)),
            esc(&human_bytes(disk.size_bytes)),
            percent_free(disk.free_bytes, disk.size_bytes)
        ));
    }
    html.push_str("</tbody></table></section>");

    // Système & licences
    html.push_str(&format!(
        "<section><h2>{}</h2><div class=\"two\"><div><table class=\"kv\"><tbody>",
        platform::tr("System &amp; licenses", "Système &amp; licences")
    ));
    for (label, value) in key_value_rows(report) {
        html.push_str(&format!("<tr><td>{}</td><td>{}</td></tr>", esc(&label), esc(&value)));
    }
    html.push_str("</tbody></table></div><div>");

    html.push_str("<table class=\"kv\"><tbody>");
    html.push_str(&format!(
        "<tr><td>Windows</td><td><span class=\"badge {}\">{}</span></td></tr>",
        if win_ok { "ok" } else { "err" },
        esc(&lic.windows.status)
    ));
    html.push_str(&format!(
        "<tr><td>{}</td><td>{}</td></tr>",
        platform::tr("Channel", "Canal"),
        esc(&lic.windows.channel)
    ));
    html.push_str(&format!(
        "<tr><td>{}</td><td class=\"mono\">{}</td></tr>",
        platform::tr("Partial key", "Clé partielle"),
        esc(if lic.windows.partial_key.is_empty() { "—" } else { &lic.windows.partial_key })
    ));
    html.push_str(&format!(
        "<tr><td>{}</td><td>{}</td></tr>",
        platform::tr("Product", "Produit"),
        esc(&lic.windows.product_name)
    ));
    html.push_str("</tbody></table>");

    let office_tone = match lic.office.status.as_str() {
        "licensed" => "ok",
        "unlicensed" => "err",
        _ => "warn",
    };
    html.push_str("<table class=\"kv\" style=\"margin-top:14px\"><tbody>");
    html.push_str(&format!(
        "<tr><td>Office</td><td><span class=\"badge {}\">{}</span></td></tr>",
        office_tone,
        esc(&lic.office.summary)
    ));
    if lic.office.installed {
        html.push_str(&format!(
            "<tr><td>{}</td><td class=\"mono\">{}</td></tr>",
            platform::tr("Products", "Produits"),
            esc(&lic.office.product_names.join(", "))
        ));
        html.push_str(&format!(
            "<tr><td>Version</td><td class=\"mono\">{}{}</td></tr>",
            esc(&lic.office.version),
            if lic.office.platform.is_empty() { String::new() } else { format!(" · {}", esc(&lic.office.platform)) }
        ));
    }
    for entry in &lic.office.licenses {
        html.push_str(&format!(
            "<tr><td>{}</td><td>{}<br><span class=\"muted mono\">{}</span></td></tr>",
            platform::tr("License", "Licence"),
            esc(&entry.name),
            platform::choose(
                format!(
                    "{} · {} · key {}",
                    esc(&entry.channel),
                    esc(&entry.status),
                    esc(&entry.partial_key)
                ),
                format!(
                    "{} · {} · clé {}",
                    esc(&entry.channel),
                    esc(&entry.status),
                    esc(&entry.partial_key)
                ),
            )
        ));
    }
    html.push_str("</tbody></table></div></div>");
    let pending_reboot = if sys.update.pending_reboot {
        platform::tr("yes", "oui")
    } else {
        platform::tr("no", "non")
    };
    html.push_str(&format!(
        "<p class=\"note\">{}</p>",
        platform::choose(
            format!(
                "Windows Update: {} (service {}, startup {}). Pending update reboot: {}.",
                esc(&sys.update.status),
                esc(&sys.update.service_state),
                esc(&sys.update.start_type),
                pending_reboot
            ),
            format!(
                "Windows Update : {} (service {}, démarrage {}). Mise à jour en attente : {}.",
                esc(&sys.update.status),
                esc(&sys.update.service_state),
                esc(&sys.update.start_type),
                pending_reboot
            ),
        )
    ));
    html.push_str(&format!(
        "</section></main><footer><span>{}</span><span>{}</span></footer></div></body></html>",
        platform::choose(
            format!(
                "WinOps v{} — audit generated locally, no data sent.",
                env!("CARGO_PKG_VERSION")
            ),
            format!(
                "WinOps v{} — audit généré localement, aucune donnée envoyée.",
                env!("CARGO_PKG_VERSION")
            ),
        ),
        platform::tr("Standalone HTML report", "Rapport HTML autonome")
    ));
    html
}

fn render_markdown(report: &AuditReport) -> String {
    let hw = &report.hardware;
    let sys = &report.system;
    let lic = &report.licenses;
    let (total_disk, free_disk) = report
        .disks
        .iter()
        .fold((0u64, 0u64), |acc, d| (acc.0 + d.size_bytes, acc.1 + d.free_bytes));

    let mut md_out = String::new();
    md_out.push_str(&platform::choose(
        format!(
            "# WinOps Audit Report — Workstation {}\n\n",
            md(&sys.hostname)
        ),
        format!("# Rapport d'audit WinOps — Poste {}\n\n", md(&sys.hostname)),
    ));
    md_out.push_str(&platform::choose(
        format!(
            "- **Generated on**: {}\n- **System**: {} ({})\n- **Build**: `{}`\n- **Architecture**: {}\n\n",
            display_date(&report.generated_at),
            md(&sys.windows_product_name),
            md(&sys.windows_version),
            md(&sys.build_number),
            md(&sys.architecture)
        ),
        format!(
            "- **Généré le** : {}\n- **Système** : {} ({})\n- **Build** : `{}`\n- **Architecture** : {}\n\n",
            display_date(&report.generated_at),
            md(&sys.windows_product_name),
            md(&sys.windows_version),
            md(&sys.build_number),
            md(&sys.architecture)
        ),
    ));

    md_out.push_str(&format!(
        "## {}\n\n",
        platform::tr("Summary", "Synthèse")
    ));
    md_out.push_str(&format!(
        "| {} | {} |\n| --- | --- |\n",
        platform::tr("Item", "Élément"),
        platform::tr("Value", "Valeur")
    ));
    let cpu_value = platform::choose(
        format!(
            "{} ({} cores / {} threads, {} GHz)",
            md(&hw.cpu.name),
            hw.cpu.cores,
            hw.cpu.threads,
            ghz(hw.cpu.max_clock_mhz)
        ),
        format!(
            "{} ({} cœurs / {} threads, {} GHz)",
            md(&hw.cpu.name),
            hw.cpu.cores,
            hw.cpu.threads,
            ghz(hw.cpu.max_clock_mhz)
        ),
    );
    md_out.push_str(&format!(
        "| {} | {} |\n",
        platform::tr("Processor", "Processeur"),
        cpu_value
    ));
    md_out.push_str(&format!(
        "| {} | {} · {} MT/s {} · {} module(s) |\n",
        platform::tr("Memory", "Mémoire"),
        human_bytes(hw.ram.total_bytes),
        hw.ram.speed_mhz,
        md(&hw.ram.memory_type),
        hw.ram.module_count
    ));
    let storage_value = platform::choose(
        format!(
            "{} free of {} ({}%)",
            human_bytes(free_disk),
            human_bytes(total_disk),
            percent_free(free_disk, total_disk)
        ),
        format!(
            "{} libres sur {} ({} %)",
            human_bytes(free_disk),
            human_bytes(total_disk),
            percent_free(free_disk, total_disk)
        ),
    );
    md_out.push_str(&format!(
        "| {} | {} |\n",
        platform::tr("Storage", "Stockage"),
        storage_value
    ));
    let license_value = platform::choose(
        format!(
            "{} · {} · partial key `{}`",
            md(&lic.windows.status),
            md(&lic.windows.channel),
            md(if lic.windows.partial_key.is_empty() { "—" } else { &lic.windows.partial_key })
        ),
        format!(
            "{} · {} · clé partielle `{}`",
            md(&lic.windows.status),
            md(&lic.windows.channel),
            md(if lic.windows.partial_key.is_empty() { "—" } else { &lic.windows.partial_key })
        ),
    );
    md_out.push_str(&format!(
        "| {} | {} |\n\n",
        platform::tr("Windows license", "Licence Windows"),
        license_value
    ));

    md_out.push_str(&format!(
        "## {}\n\n",
        platform::tr("Hardware", "Matériel")
    ));
    md_out.push_str(&md_item(
        "",
        "CPU",
        &format!("{} — {}", md(&hw.cpu.name), md(&hw.cpu.manufacturer)),
    ));
    md_out.push_str(&md_item(
        "",
        "RAM",
        &format!(
            "{} · {} MT/s · {} · {} module(s)",
            human_bytes(hw.ram.total_bytes),
            hw.ram.speed_mhz,
            md(&hw.ram.memory_type),
            hw.ram.module_count
        ),
    ));
    for module in &hw.ram.modules {
        md_out.push_str(&format!(
            "  - {} · {} · {}\n",
            human_bytes(module.capacity_bytes),
            md(&module.manufacturer),
            md(&module.part_number)
        ));
    }
    for gpu in &hw.gpus {
        md_out.push_str(&md_item(
            "",
            "GPU",
            &format!(
                "{} — driver `{}`{} · {}",
                md(&gpu.name),
                md(&gpu.driver_version),
                gpu.driver_date.as_ref().map(|d| format!(" ({})", md(d))).unwrap_or_default(),
                human_bytes(gpu.vram_bytes)
            ),
        ));
    }
    md_out.push_str(&format!(
        "\n### {}\n\n| {} | {} | {} | {} | {} | {} |\n| --- | --- | --- | ---: | ---: | ---: |\n",
        platform::tr("Disks", "Disques"),
        platform::tr("Drive", "Lecteur"),
        platform::tr("Volume", "Volume"),
        platform::tr("System", "Système"),
        platform::tr("Free", "Libre"),
        platform::tr("Total", "Total"),
        platform::tr("% free", "% libre")
    ));
    for disk in &report.disks {
        md_out.push_str(&format!(
            "| `{}` | {} | {} | {} | {} | {} % |\n",
            md(&disk.device_id),
            md(if disk.volume_name.is_empty() { "—" } else { &disk.volume_name }),
            md(&disk.file_system),
            human_bytes(disk.free_bytes),
            human_bytes(disk.size_bytes),
            percent_free(disk.free_bytes, disk.size_bytes)
        ));
    }
    if report.disks.is_empty() {
        md_out.push_str("| — | — | — | — | — | — |\n");
    }

    md_out.push_str(&format!(
        "\n## {}\n\n",
        platform::tr("System", "Système")
    ));
    for (label, value) in key_value_rows(report) {
        md_out.push_str(&md_item("", &label, &md(&value)));
    }
    let pending_reboot = if sys.update.pending_reboot {
        platform::tr("yes", "oui")
    } else {
        platform::tr("no", "non")
    };
    let update_value = platform::choose(
        format!(
            "service `{}` ({}), pending reboot: {}",
            md(&sys.update.service_state),
            md(&sys.update.start_type),
            pending_reboot
        ),
        format!(
            "service `{}` ({}), redémarrage en attente : {}",
            md(&sys.update.service_state),
            md(&sys.update.start_type),
            pending_reboot
        ),
    );
    md_out.push_str(&md_item("", "Windows Update", &update_value));
    md_out.push('\n');

    md_out.push_str(&format!(
        "## {}\n\n",
        platform::tr("Licenses", "Licences")
    ));
    let windows_value = platform::choose(
        format!(
            "{} ({}) — channel {}, partial key `{}`",
            md(&lic.windows.status),
            md(&lic.windows.product_name),
            md(&lic.windows.channel),
            md(if lic.windows.partial_key.is_empty() { "—" } else { &lic.windows.partial_key })
        ),
        format!(
            "{} ({}) — canal {}, clé partielle `{}`",
            md(&lic.windows.status),
            md(&lic.windows.product_name),
            md(&lic.windows.channel),
            md(if lic.windows.partial_key.is_empty() { "—" } else { &lic.windows.partial_key })
        ),
    );
    md_out.push_str(&md_item("", "Windows", &windows_value));
    md_out.push_str(&md_item("", "Office", &md(&lic.office.summary)));
    if lic.office.installed {
        md_out.push_str(&platform::choose(
            format!("  - Products: {}\n", md(&lic.office.product_names.join(", "))),
            format!("  - Produits : {}\n", md(&lic.office.product_names.join(", "))),
        ));
        let version_value = format!(
            "`{}`{}",
            md(&lic.office.version),
            if lic.office.platform.is_empty() {
                String::new()
            } else {
                format!(" ({})", md(&lic.office.platform))
            }
        );
        md_out.push_str(&platform::choose(
            format!("  - Version: {version_value}\n"),
            format!("  - Version : {version_value}\n"),
        ));
    }
    for entry in &lic.office.licenses {
        md_out.push_str(&platform::choose(
            format!(
                "  - {} — {} · {} · key `{}`\n",
                md(&entry.name),
                md(&entry.channel),
                md(&entry.status),
                md(&entry.partial_key)
            ),
            format!(
                "  - {} — {} · {} · clé `{}`\n",
                md(&entry.name),
                md(&entry.channel),
                md(&entry.status),
                md(&entry.partial_key)
            ),
        ));
    }
    md_out.push_str(&format!(
        "\n---\n\n_{}\n",
        platform::choose(
            format!(
                "Generated locally by WinOps v{} — no data sent.",
                env!("CARGO_PKG_VERSION")
            ),
            format!(
                "Généré localement par WinOps v{} — aucune donnée envoyée.",
                env!("CARGO_PKG_VERSION")
            ),
        )
    ));
    md_out
}

fn sanitize_file_stem(input: &str, fallback: &str) -> String {
    let mut out = String::new();
    for ch in input.trim().chars() {
        if ch.is_ascii_alphanumeric() || ch == '-' || ch == '_' {
            out.push(ch);
        } else if ch.is_whitespace() || ch == '.' {
            out.push('-');
        }
    }
    let trimmed = out.trim_matches('-').to_string();
    let limited: String = trimmed.chars().take(64).collect();
    if limited.is_empty() {
        fallback.to_string()
    } else {
        limited
    }
}

pub fn export_audit_report(state: &AppState, format: &str, report: &AuditReport) -> Result<OperationResult, String> {
    let normalized = format.trim().to_ascii_lowercase();
    if !matches!(normalized.as_str(), "html" | "markdown" | "md") {
        return Err(platform::choose(
            format!("Unsupported report format: {format}"),
            format!("Format de rapport non supporté : {format}"),
        ));
    }
    let docs = platform::documents_dir(&state.data_dir);
    let dir: PathBuf = docs.join("WinOps").join("Reports");
    std::fs::create_dir_all(&dir).map_err(|e| {
        platform::choose(
            format!("Unable to create {}: {e}", dir.display()),
            format!("Impossible de créer {} : {e}", dir.display()),
        )
    })?;

    let is_html = normalized == "html";
    let extension = if is_html { "html" } else { "md" };
    let fallback = platform::tr("workstation", "poste");
    let filename = format!(
        "winops-report-{}-{}.{}",
        sanitize_file_stem(&report.system.hostname, &fallback),
        platform::file_stamp(),
        extension
    );
    let path = dir.join(filename);
    let content = if is_html { render_html(report) } else { render_markdown(report) };
    std::fs::write(&path, content.as_bytes()).map_err(|e| {
        platform::choose(
            format!("Could not write report: {e}"),
            format!("Écriture du rapport impossible : {e}"),
        )
    })?;

    let format_label = if is_html { "HTML" } else { "Markdown" };
    let mut result = OperationResult::success(
        &platform::tr("Report exported", "Rapport exporté"),
        platform::choose(
            format!(
                "{format_label} report generated for workstation {}.",
                report.system.hostname
            ),
            format!(
                "Rapport {format_label} généré pour le poste {}.",
                report.system.hostname
            ),
        ),
    );
    result.path = Some(path.to_string_lossy().to_string());
    result.details.push(if is_html {
        platform::choose(
            format!(
                "{} bytes · standalone HTML document, ready to print",
                content.len()
            ),
            format!(
                "{} octets · document HTML autonome, prêt à imprimer",
                content.len()
            ),
        )
    } else {
        platform::choose(
            format!("{} bytes · readable, versionable Markdown", content.len()),
            format!("{} octets · Markdown lisible et versionnable", content.len()),
        )
    });
    Ok(result)
}

#[tauri::command]
pub fn export_report(
    state: State<'_, AppState>,
    format: String,
    report: AuditReport,
) -> Result<OperationResult, String> {
    export_audit_report(&state, &format, &report)
}

#[tauri::command]
pub fn export_selection(
    state: State<'_, AppState>,
    name: String,
    packages: Vec<String>,
) -> Result<OperationResult, String> {
    let known: Vec<&str> = state.config.apps.apps.iter().map(|a| a.id.as_str()).collect();
    let mut unknown = Vec::new();
    for package in &packages {
        if !known.contains(&package.as_str()) {
            unknown.push(package.clone());
        }
    }
    if !unknown.is_empty() {
        return Err(platform::choose(
            format!("Applications not in catalog: {}", unknown.join(", ")),
            format!("Applications hors catalogue : {}", unknown.join(", ")),
        ));
    }

    let docs = platform::documents_dir(&state.data_dir);
    let dir = docs.join("WinOps").join("Exports");
    std::fs::create_dir_all(&dir).map_err(|e| {
        platform::choose(
            format!("Unable to create {}: {e}", dir.display()),
            format!("Impossible de créer {} : {e}", dir.display()),
        )
    })?;
    let stem = sanitize_file_stem(&name, "selection");
    let path = dir.join(format!("{stem}.json"));

    let payload = serde_json::json!({
        "schemaVersion": 1,
        "name": name,
        "exportedAt": platform::now_iso(),
        "apps": packages,
    });
    let mut content = serde_json::to_string_pretty(&payload).map_err(|e| e.to_string())?;
    content.push('\n');
    std::fs::write(&path, content.as_bytes()).map_err(|e| {
        platform::choose(
            format!("Could not write export: {e}"),
            format!("Écriture de l'export impossible : {e}"),
        )
    })?;

    let mut result = OperationResult::success(
        &platform::tr("Selection exported", "Sélection exportée"),
        platform::choose(
            format!("{} application(s) exported to JSON.", packages.len()),
            format!("{} application(s) exportée(s) en JSON.", packages.len()),
        ),
    );
    result.path = Some(path.to_string_lossy().to_string());
    result.data = Some(payload);
    Ok(result)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn escapes_html() {
        assert_eq!(esc("<script>\"x\"&'"), "&lt;script&gt;&quot;x&quot;&amp;&#39;");
    }

    #[test]
    fn formats_bytes() {
        assert_eq!(human_bytes_for(32 * 1024 * 1024 * 1024, false), "32 GB");
        assert_eq!(human_bytes_for(1536 * 1024 * 1024, false), "1.50 GB");
        assert_eq!(human_bytes_for(32 * 1024 * 1024 * 1024, true), "32 Go");
        assert_eq!(human_bytes_for(1536 * 1024 * 1024, true), "1,50 Go");
        assert_eq!(human_bytes_for(512, false), "512 B");
        assert_eq!(human_bytes_for(512, true), "512 o");
    }

    #[test]
    fn sanitizes_file_names() {
        assert_eq!(sanitize_file_stem("office-pro", "x"), "office-pro");
        assert_eq!(sanitize_file_stem("../../evil name", "x"), "evil-name");
        assert_eq!(sanitize_file_stem("", "x"), "x");
    }
}
