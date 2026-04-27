import { useEffect, useState, useCallback } from "react";
import { Library } from "./pages/library/Library";
import { Store } from "./pages/Store";
import { Settings } from "./pages/Settings";

type Page = "library" | "store" | "settings";

export function App() {
  const [page, setPage] = useState<Page>("library");
  const [version, setVersion] = useState<string>("");
  const [toast, setToast] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  useEffect(() => {
    window.tameShell?.shell.version().then(setVersion).catch(() => setVersion("?"));
  }, []);

  const showToast = useCallback((kind: "ok" | "error", text: string) => {
    setToast({ kind, text });
    setTimeout(() => setToast(null), 4000);
  }, []);

  return (
    <div className="shell-root">
      <aside className="sidebar">
        <h1>TAME</h1>
        <nav>
          <button className={page === "library" ? "active" : ""} onClick={() => setPage("library")}>
            라이브러리
          </button>
          <button className={page === "store" ? "active" : ""} onClick={() => setPage("store")}>
            스토어
          </button>
          <button className={page === "settings" ? "active" : ""} onClick={() => setPage("settings")}>
            설정
          </button>
        </nav>
        <div style={{ flex: 1 }} />
        <small style={{ opacity: 0.6 }}>Shell v{version || "..."}</small>
      </aside>
      <section className="main">
        {page === "library" && <Library onToast={showToast} />}
        {page === "store" && <Store />}
        {page === "settings" && <Settings />}
      </section>
      {toast && (
        <div className={`toast ${toast.kind === "error" ? "error" : ""}`}>
          <pre>{toast.text}</pre>
        </div>
      )}
    </div>
  );
}
