//! Tier 1 .eduapp 자식 webview — Electron tier1.ts 동등.
//!
//! .eduapp 폴더를 file:// (또는 asset://)로 로드. window.tame SDK는
//! initialization_script로 미리 주입.

use anyhow::{anyhow, Result};
use serde::Serialize;
use std::path::PathBuf;
use tauri::{AppHandle, Manager, WebviewUrl, WebviewWindowBuilder};

use crate::registry::RegistryEntry;

/// .eduapp 자식 webview 띄우기.
pub fn launch_tier1(app: &AppHandle, entry: &RegistryEntry) -> Result<()> {
    let install_dir = PathBuf::from(&entry.install_dir);
    let main_file = entry
        .manifest
        .entry
        .main
        .clone()
        .unwrap_or_else(|| "ui.html".to_string());
    let target_path = install_dir.join(&main_file);
    if !target_path.exists() {
        return Err(anyhow!("entry.main 파일 없음: {}", target_path.display()));
    }

    let label = format!(
        "eduapp-{}",
        entry.manifest.id.replace('.', "_").replace('-', "_")
    );

    // 동일 ID로 이미 띄워진 창이 있으면 포커스
    if let Some(existing) = app.get_webview_window(&label) {
        let _ = existing.set_focus();
        return Ok(());
    }

    let url = WebviewUrl::App(target_path.clone().into());

    let title = format!("{} — TAME", entry.manifest.name);
    let min_w = entry.manifest.min_width.unwrap_or(900) as f64;
    let min_h = entry.manifest.min_height.unwrap_or(700) as f64;

    let init_script = build_init_script(entry);

    WebviewWindowBuilder::new(app, &label, url)
        .title(&title)
        .inner_size(min_w.max(900.0), min_h.max(700.0))
        .min_inner_size(min_w.min(600.0).max(400.0), min_h.min(400.0).max(300.0))
        .resizable(true)
        .initialization_script(&init_script)
        .build()
        .map_err(|e| anyhow!("자식 webview 생성 실패: {}", e))?;

    Ok(())
}

#[derive(Serialize)]
struct InitContext<'a> {
    app_id: &'a str,
    name: &'a str,
    version: &'a str,
    tier: u8,
    permissions: &'a [String],
    allowed_hosts: &'a [String],
    install_dir: &'a str,
    data_dir: &'a str,
}

/// Tier 1 webview에 주입할 JS — `window.tame.*` SDK를 invoke로 매핑.
fn build_init_script(entry: &RegistryEntry) -> String {
    let ctx = InitContext {
        app_id: &entry.manifest.id,
        name: &entry.manifest.name,
        version: &entry.manifest.version,
        tier: entry.manifest.tier,
        permissions: &entry.manifest.permissions,
        allowed_hosts: &entry.manifest.allowed_hosts,
        install_dir: &entry.install_dir,
        data_dir: &entry.data_dir,
    };
    let ctx_json = serde_json::to_string(&ctx).unwrap_or_else(|_| "{}".into());

    // window.tame은 .eduapp ui.html이 사용하는 SDK.
    // Tauri의 invoke는 window.__TAURI__.core.invoke로 노출됨 (withGlobalTauri 또는 자동 주입).
    format!(
        r##"
(function() {{
  if (window.tame) return;
  const ctx = {ctx_json};
  const invoke = (cmd, args) => {{
    if (!window.__TAURI__) return Promise.reject(new Error("Tauri not ready"));
    return window.__TAURI__.core.invoke(cmd, args);
  }};
  window.tame = {{
    manifest: () => Promise.resolve(ctx),
    log: (...args) => Promise.resolve(console.log("[tame:" + ctx.app_id + "]", ...args)),
    storage: {{
      get: (key) => invoke("sdk_storage_get", {{ appId: ctx.app_id, key }}),
      set: (key, value) => invoke("sdk_storage_set", {{ appId: ctx.app_id, key, value }}),
      remove: (key) => invoke("sdk_storage_remove", {{ appId: ctx.app_id, key }}),
      clear: () => invoke("sdk_storage_clear", {{ appId: ctx.app_id }}),
    }},
    notify: (title, body) => invoke("sdk_notify", {{ title, body }}),
    clipboard: {{
      writeText: (text) => invoke("sdk_clipboard_write", {{ text }}),
    }},
    // Tier 2 권한 스코프 (Phase 4에서 채움)
    network: {{
      fetch: (url, init) => invoke("sdk_network_fetch", {{ appId: ctx.app_id, url, init }}),
    }},
  }};

  // ----- Canvas-text helpers (KaTeX는 DOM에만 적용되므로 캔버스 라벨용) -----
  // 1) Unicode 매핑 (간단한 케이스 80%): a^2 → a², 1/2 → ½ 등
  window.tame.text = window.tame.text || {{}};
  if (typeof window.tame.text.simplifyMath !== "function") {{
    window.tame.text.simplifyMath = function(s) {{
      if (typeof s !== "string") return s;
      return s
        .replace(/\^0\b/g, "⁰").replace(/\^1\b/g, "¹").replace(/\^2\b/g, "²")
        .replace(/\^3\b/g, "³").replace(/\^4\b/g, "⁴").replace(/\^5\b/g, "⁵")
        .replace(/\^6\b/g, "⁶").replace(/\^7\b/g, "⁷").replace(/\^8\b/g, "⁸")
        .replace(/\^9\b/g, "⁹")
        .replace(/\^n\b/g, "ⁿ").replace(/\^m\b/g, "ᵐ")
        .replace(/\^k\b/g, "ᵏ").replace(/\^i\b/g, "ⁱ").replace(/\^x\b/g, "ˣ")
        .replace(/_0\b/g, "₀").replace(/_1\b/g, "₁").replace(/_2\b/g, "₂")
        .replace(/_3\b/g, "₃").replace(/_4\b/g, "₄").replace(/_5\b/g, "₅")
        .replace(/_6\b/g, "₆").replace(/_7\b/g, "₇").replace(/_8\b/g, "₈")
        .replace(/_9\b/g, "₉")
        .replace(/_n\b/g, "ₙ").replace(/_i\b/g, "ᵢ").replace(/_k\b/g, "ₖ")
        .replace(/\\sqrt\{{([^}}]+)\}}/g, "√$1")
        .replace(/sqrt\(([^)]+)\)/g, "√$1")
        .replace(/\\pi\b/g, "π").replace(/\\theta\b/g, "θ")
        .replace(/\\alpha\b/g, "α").replace(/\\beta\b/g, "β")
        .replace(/\\gamma\b/g, "γ").replace(/\\delta\b/g, "δ")
        .replace(/\\lambda\b/g, "λ").replace(/\\mu\b/g, "μ")
        .replace(/\\sigma\b/g, "σ").replace(/\\omega\b/g, "ω")
        .replace(/\\infty\b/g, "∞")
        .replace(/\\cdot\b/g, "·").replace(/\\times\b/g, "×")
        .replace(/\\le\b/g, "≤").replace(/\\ge\b/g, "≥").replace(/\\ne\b/g, "≠")
        .replace(/\\to\b/g, "→").replace(/\\pm\b/g, "±");
    }};
  }}
  if (typeof window.tame.renderTexImage !== "function") {{
    window.tame.renderTexImage = function(latex, opts) {{
      opts = opts || {{}};
      var fontSize = opts.fontSize || 14;
      var color = opts.color || "#1F1D1A";
      var width = opts.width || 400;
      var height = opts.height || 60;
      if (typeof katex === "undefined" || !katex || typeof katex.renderToString !== "function") {{
        return Promise.resolve(null);
      }}
      try {{
        var html = katex.renderToString(latex, {{ throwOnError: false, output: "html" }});
        var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + width + '" height="' + height + '">'
          + '<foreignObject width="100%" height="100%">'
          + '<div xmlns="http://www.w3.org/1999/xhtml" style="font:' + fontSize + 'px Pretendard,system-ui,sans-serif;color:' + color + ';display:inline-block;">'
          + html + '</div></foreignObject></svg>';
        var blob = new Blob([svg], {{ type: "image/svg+xml;charset=utf-8" }});
        var url = URL.createObjectURL(blob);
        var img = new Image();
        img.src = url;
        var done = (typeof img.decode === "function")
          ? img.decode()
          : new Promise(function(res, rej){{ img.onload = res; img.onerror = rej; }});
        return done.then(function(){{ URL.revokeObjectURL(url); return img; }})
                   .catch(function(_){{ URL.revokeObjectURL(url); return null; }});
      }} catch (_e) {{ return Promise.resolve(null); }}
    }};
  }}

  console.log("[tame] SDK ready —", ctx.app_id, "v" + ctx.version);
}})();
"##
    )
}
