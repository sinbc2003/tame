import { memo } from "react";

export interface ConsentRequest {
  /** consent 키 ("tunnel:<appId>" / "external-tunnel" 등) */
  key: string;
  title: string;
  /** 무엇을 허용하는가 — 한국어 짧은 줄 (3개 이상 권장). */
  bullets: string[];
  /** 추가 설명 (보안 모델·만료·접속 범위). */
  detail?: string;
  okLabel?: string;
  /** 학생이 보이는 정보·범위 — 신뢰 형성용. */
  scope?: string[];
}

interface Props {
  request: ConsentRequest | null;
  onConsent: () => void;
  onCancel: () => void;
}

/**
 * P9 단계 5 — 권한 동의 모달.
 *
 * OS 권한 다이얼로그를 모방한 디자인. 학생 접속 터널 / 외부 노출 / 향후
 * Tier 2 권한 모두 같은 컴포넌트 사용.
 */
export const ConsentModal = memo(function ConsentModal({
  request,
  onConsent,
  onCancel,
}: Props): React.ReactElement | null {
  if (!request) return null;
  return (
    <div className="cm-overlay" onClick={onCancel}>
      <div className="cm-modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="cm-head">
          <span className="cm-icon" aria-hidden="true">⚠</span>
          <h3 className="cm-title">{request.title}</h3>
        </div>
        <div className="cm-body">
          <p className="cm-lead">이 작업은 다음을 수행합니다:</p>
          <ul className="cm-list">
            {request.bullets.map((b, i) => (
              <li key={i}>
                <span className="cm-check" aria-hidden="true">✓</span>
                {b}
              </li>
            ))}
          </ul>
          {request.scope && request.scope.length > 0 && (
            <>
              <p className="cm-lead">접속 범위·보안:</p>
              <ul className="cm-scope">
                {request.scope.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </>
          )}
          {request.detail && <p className="cm-detail">{request.detail}</p>}
        </div>
        <div className="cm-actions">
          <button className="cm-btn" onClick={onCancel}>
            취소
          </button>
          <button className="cm-btn primary" onClick={onConsent}>
            {request.okLabel ?? "동의하고 진행"}
          </button>
        </div>
      </div>
    </div>
  );
});
