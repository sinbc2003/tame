import { memo } from "react";

/**
 * 우측 패널 하단에 고정되는 TAME 브랜드 블록.
 * MAME의 로고 자리에 대응. 신병철 — edu-shin.com 크레딧 포함.
 */
export const BrandLogo = memo(function BrandLogo(): React.ReactElement {
  return (
    <div className="brand">
      <svg className="brand-mark" viewBox="0 0 200 80" aria-hidden="true">
        <defs>
          <linearGradient id="g1" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#C75D2C" />
            <stop offset="100%" stopColor="#6B4F2E" />
          </linearGradient>
        </defs>
        <rect x="0" y="0" width="200" height="80" fill="#FFFCF5" stroke="#3E2C1B" strokeWidth="3" />
        <text
          x="100"
          y="50"
          textAnchor="middle"
          fontFamily="'Pretendard', system-ui, sans-serif"
          fontWeight="900"
          fontSize="42"
          letterSpacing="2"
          fill="url(#g1)"
        >
          TAME
        </text>
        <line x1="20" y1="62" x2="180" y2="62" stroke="#3E2C1B" strokeWidth="1" />
        <text
          x="100"
          y="73"
          textAnchor="middle"
          fontFamily="'D2Coding', 'Cascadia Code', monospace"
          fontSize="9"
          fill="#3E2C1B"
        >
          TEACHER · APP · MODULE · EMU
        </text>
      </svg>
      <div className="brand-credit">
        <div className="brand-tagline">교사용 마이크로앱 통합 실행기</div>
        <div className="brand-by">by 신병철 · edu-shin.com</div>
      </div>
    </div>
  );
});
