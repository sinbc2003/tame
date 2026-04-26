/**
 * @tame/ui — 디자인 토큰 export.
 * 컴포넌트 라이브러리는 P2에서 확장.
 */

export const tokens = {
  color: {
    primary: "#1F3A5F",
    accent: "#C9302C",
    surface: "#FFFFFF",
    surface2: "#F2F4F7",
    ink: "#1A1A1A",
    muted: "#5A5A5A",
    border: "#E2E5EA",
    success: "#188038",
    warn: "#E8A33D",
    error: "#C5221F",
  },
  font: {
    sans: "'Pretendard', -apple-system, 'Malgun Gothic', sans-serif",
    mono: "'D2Coding', 'Cascadia Code', monospace",
  },
  fontSize: {
    body: "14px",
    h1: "28px",
    h2: "22px",
    h3: "18px",
    small: "12px",
  },
  space: { 1: 4, 2: 8, 3: 12, 4: 16, 6: 24, 8: 32 } as const,
  radius: 8,
  radiusSm: 4,
} as const;

export type Tokens = typeof tokens;
