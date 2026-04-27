# TAME .eduapp 비주얼 포맷 가이드

`.eduapp`은 시각 포맷이 강제되지 않는다. 하지만 학교 시연용 완성도와 컬렉션 일관성을 위해 **4가지 아키타입** 중 하나를 선택하기를 권장한다. 톤은 모두 **베이지·흰색 등 연한 계통**을 베이스로 하며, 변주가 다르다.

## Archetype A — 소프트 카드 (Soft Card)

차분하고 우아한 기본형. 학습지·교과서 부록 같은 톤.

```css
:root {
  --bg: #F5EFE0;
  --surface: #FFFCF5;
  --surface-2: #EFE7D2;
  --ink: #3E2C1B;
  --muted: #8B7355;
  --primary: #A57F4C;
  --accent: #C75D2C;
  --border: #E8DCC4;
  --curve: #6B4F2E;
  --highlight: #D4A35C;
  --success: #6B7E4E;
  --soft: #B89A6F;
}
```

- 둥근 모서리(8px), 부드러운 그림자
- 충분한 여백
- Pretendard sans-serif

**적합 단원**: 함수 그래프 / 좌표평면 / 통계 / 일반 시연

---

## Archetype B — 브루탈리즘 (Neo-Brutalist)

선명한 보더, 단단한 그림자. 시각적 임팩트가 중요한 동기유발 도입에 강력.

```css
:root {
  --bg: #F5EFE0;
  --paper: #FFFCF5;
  --ink: #1A1A1A;
  --hot: #C75D2C;        /* 액센트 */
  --mustard: #D4A35C;
  --sage: #6B7E4E;
  --line: #1A1A1A;
}

.brutalist-card {
  background: var(--paper);
  border: 4px solid var(--line);
  box-shadow: 8px 8px 0 var(--line);
  border-radius: 0;
  padding: 20px;
}

.brutalist-btn {
  background: var(--hot);
  color: white;
  border: 3px solid var(--line);
  box-shadow: 5px 5px 0 var(--line);
  border-radius: 0;
  padding: 10px 18px;
  font-weight: 700;
  text-transform: uppercase;
}

.brutalist-btn:active {
  transform: translate(3px, 3px);
  box-shadow: 2px 2px 0 var(--line);
}
```

- 굵은 검정 보더(3-4px), 비스듬 오프셋 그림자(노이즈 없음)
- 둥근 모서리 0
- 비대칭 레이아웃
- D2Coding/IBM Plex Mono 라벨
- 강조 액센트(테라코타·머스타드)

**적합 단원**: 절댓값 / 곱셈공식 면적 증명 / 도수분포 / 인수분해

---

## Archetype C — 화이트보드 (Whiteboard)

거의 흰색, 얇은 1px 라인. 손글씨 분필 느낌.

```css
:root {
  --bg: #FBF8F0;
  --board: #FFFFFF;
  --line: #2A2520;
  --chalk: #4A413A;
  --hint: #B89A6F;
  --accent: #C75D2C;
}

.wb-card {
  background: var(--board);
  border: 1px solid var(--hint);
  border-radius: 4px;
  padding: 24px;
}

/* 손글씨 느낌 */
.wb-handwritten {
  font-family: 'Caveat', 'Nanum Pen Script', 'Pretendard', cursive;
  color: var(--chalk);
}
```

- 매우 얇은 라인, 옅은 베이지 페이지
- 손글씨 폰트 (Nanum Pen Script — 웹폰트 외부 로드 금지면 일반 sans 굵게로 대체)
- 학습지처럼 깨끗
- KaTeX 수식 위주

**적합 단원**: 복소수 / 0.999=1 / 명제·논증 / 증명류

---

## Archetype D — 모노 그리드 (Mono Grid)

엔지니어링 노트북 분위기. 0.5px 그리드가 깔린 종이.

```css
:root {
  --bg: #F5EFE0;
  --paper: #FCF8EB;
  --ink: #2D2317;
  --grid: rgba(45, 35, 23, 0.08);
  --grid-strong: rgba(45, 35, 23, 0.16);
  --accent: #B85A2C;
}

body {
  background-color: var(--paper);
  background-image:
    linear-gradient(var(--grid) 1px, transparent 1px),
    linear-gradient(90deg, var(--grid) 1px, transparent 1px),
    linear-gradient(var(--grid-strong) 1px, transparent 1px),
    linear-gradient(90deg, var(--grid-strong) 1px, transparent 1px);
  background-size: 10px 10px, 10px 10px, 50px 50px, 50px 50px;
}

.mono-text { font-family: 'D2Coding', 'IBM Plex Mono', monospace; }
.mono-card {
  background: rgba(252, 248, 235, 0.92);
  border: 1px solid var(--ink);
  border-radius: 0;
}
```

- 격자 배경(10px / 50px 강조)
- 모노스페이스 라벨, 직선적 차트
- 베이지 종이 + 검은 잉크
- 선명한 데이터 시각

**적합 단원**: 삼각비 / 도수분포 / 산점도 / 함수 분석

---

## 공통 타이포

```css
--tame-font-sans: 'Pretendard', -apple-system, 'Malgun Gothic', sans-serif;
--tame-font-mono: 'D2Coding', 'Cascadia Code', 'IBM Plex Mono', monospace;
--tame-font-display: 'Pretendard', system-ui, sans-serif;
```

폰트는 시스템 폰트만 사용 (외부 웹폰트 fetch 금지 — Tier 1 CSP가 차단).

## 한글 인코딩

모든 HTML은 다음으로 시작:

```html
<!doctype html>
<html lang="ko">
<head>
  <meta charset="UTF-8" />
  ...
```

JS는 UTF-8로 저장. 모노레포 `.editorconfig`이 강제한다.

## 베이지 팔레트 사용 원칙

- **모든 아키타입의 배경 베이스는 베이지/크림 계열** (#F5EFE0 ~ #FCF8EB 사이).
- 흰색은 카드/페이퍼 표면용 (절대 배경 전체로 쓰지 않음 — 눈부심).
- 액센트는 테라코타(#C75D2C) / 머스타드(#D4A35C) / 세이지(#6B7E4E)에서 선택.
- 검정에 가까운 진한 색은 잉크 #1A1A1A ~ #3E2C1B.

## 네거티브 케이스

피해야 할 시각:

- 형광 컬러(네온 핑크·시안)
- 그라데이션 남용
- 큰 이모지 장식
- 광고풍 둥근 캔디 카드
- 흑백 흑우(검정 배경 흰 글자)
