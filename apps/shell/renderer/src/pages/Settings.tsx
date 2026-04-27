import { useEffect, useState, useCallback } from "react";

interface ConsentEntry {
  key: string;
  record: { granted: boolean; at: string };
}

// global.d.ts의 Settings 타입과 동명 함수 충돌 회피
type UserSettings = {
  librarySort: "recent" | "name" | "category";
  autoScreenshot: boolean;
  tunnelTtlMinutes: number;
  refreshOnLaunch: boolean;
  autoSelectFirst: boolean;
  telemetryOptIn: boolean;
  crashReportOptIn: boolean;
};

export function Settings() {
  const [s, setS] = useState<UserSettings | null>(null);
  const [version, setVersion] = useState<string>("");
  const [consents, setConsents] = useState<ConsentEntry[]>([]);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    const [cur, v, cs] = await Promise.all([
      window.tameShell.settings.get(),
      window.tameShell.shell.version(),
      window.tameShell.consent.list(),
    ]);
    setS(cur);
    setVersion(v);
    setConsents(cs);
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  async function patch(p: Partial<UserSettings>): Promise<void> {
    if (busy) return;
    setBusy(true);
    try {
      const next = await window.tameShell.settings.update(p);
      setS(next);
    } finally {
      setBusy(false);
    }
  }

  async function revokeConsent(key: string): Promise<void> {
    if (!confirm(`'${key}' 권한 동의를 취소할까요?`)) return;
    await window.tameShell.consent.revoke(key);
    await refresh();
  }

  async function resetAll(): Promise<void> {
    if (!confirm("모든 설정을 초기값으로 되돌릴까요? (권한 동의는 별도로 영향 없음)")) return;
    const next = await window.tameShell.settings.reset();
    setS(next);
  }

  if (!s) return <div className="settings-root"><div className="loading">설정 로드 중…</div></div>;

  return (
    <div className="settings-root">
      <header className="set-head">
        <h2>설정</h2>
        <span className="ver">TAME Shell v{version}</span>
      </header>

      <section className="set-group">
        <h3>라이브러리</h3>
        <div className="set-row">
          <label htmlFor="librarySort">기본 정렬</label>
          <select
            id="librarySort"
            value={s.librarySort}
            onChange={(e) => void patch({ librarySort: e.target.value as UserSettings["librarySort"] })}
          >
            <option value="recent">최근 사용</option>
            <option value="name">이름</option>
            <option value="category">카테고리</option>
          </select>
        </div>
        <div className="set-row">
          <label>
            <input
              type="checkbox"
              checked={s.refreshOnLaunch}
              onChange={(e) => void patch({ refreshOnLaunch: e.target.checked })}
            />
            셸 시작 시 라이브러리 새로고침
          </label>
        </div>
        <div className="set-row">
          <label>
            <input
              type="checkbox"
              checked={s.autoSelectFirst}
              onChange={(e) => void patch({ autoSelectFirst: e.target.checked })}
            />
            첫 항목 자동 선택
          </label>
        </div>
      </section>

      <section className="set-group">
        <h3>스냅샷</h3>
        <div className="set-row">
          <label>
            <input
              type="checkbox"
              checked={s.autoScreenshot}
              onChange={(e) => void patch({ autoScreenshot: e.target.checked })}
            />
            앱 실행 후 자동 스크린샷 캡처 (.ea-stage 영역)
          </label>
        </div>
        <p className="set-note">
          스크린샷은 <code>userData/cache/snapshots/</code>에 PNG로 저장됩니다. 폭이 800px 초과 시 자동 리사이즈.
        </p>
      </section>

      <section className="set-group">
        <h3>학생 접속 터널</h3>
        <div className="set-row">
          <label htmlFor="ttl">자동 만료 시간 (분)</label>
          <input
            id="ttl"
            type="number"
            min={5}
            max={180}
            step={5}
            value={s.tunnelTtlMinutes}
            onChange={(e) => void patch({ tunnelTtlMinutes: Math.max(5, Math.min(180, Number(e.target.value) || 50)) })}
          />
        </div>
        <p className="set-note">
          기본 50분. 1차시 단위. 만료 시 학생 접속이 자동 종료됩니다. cloudflared 외부 노출은 별도 토글.
        </p>
      </section>

      <section className="set-group">
        <h3>텔레메트리 (P8 — 현재 미수집)</h3>
        <div className="set-row">
          <label>
            <input
              type="checkbox"
              checked={s.telemetryOptIn}
              onChange={(e) => void patch({ telemetryOptIn: e.target.checked })}
            />
            익명 사용 통계 옵트인 (앱 ID, 실행 횟수만 — 입출력 데이터 절대 미전송)
          </label>
        </div>
        <div className="set-row">
          <label>
            <input
              type="checkbox"
              checked={s.crashReportOptIn}
              onChange={(e) => void patch({ crashReportOptIn: e.target.checked })}
            />
            크래시 리포트 옵트인 (PII 자동 스크러빙)
          </label>
        </div>
        <p className="set-note">현재 텔레메트리 인프라 미구축. 옵트인은 P8 단계에서 작동.</p>
      </section>

      <section className="set-group">
        <h3>권한 동의 ({consents.length}건)</h3>
        {consents.length === 0 ? (
          <p className="set-note">아직 부여된 권한 동의가 없습니다.</p>
        ) : (
          <ul className="consent-list">
            {consents.map(({ key, record }) => (
              <li key={key} className="consent-item">
                <code className="consent-key">{key}</code>
                <span className="consent-at">{new Date(record.at).toLocaleString("ko-KR")}</span>
                <button onClick={() => void revokeConsent(key)} className="set-btn dangerish">취소</button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="set-group">
        <h3>초기화</h3>
        <div className="set-row">
          <button className="set-btn dangerish" onClick={() => void resetAll()}>설정 모두 초기화</button>
        </div>
      </section>

      <footer className="set-foot">
        TAME — Teacher's App &amp; Module Emulator · 신병철 · edu-shin.com
      </footer>
    </div>
  );
}
