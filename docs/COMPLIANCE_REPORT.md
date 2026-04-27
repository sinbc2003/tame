# 통일 레이아웃 v1 준수 보고서

PLAYBOOK 도입 시점(커밋 65247b4 이후) 이전·이후 .eduapp들의 레이아웃 표준 준수 현황.

> 셸 본체는 현재 `.ea-*` 클래스에 직접 의존하지 않는다. 이 보고서는 향후 자동 캡처·접근성 도구·터널 모드 호환성을 위한 사전 점검이다.

## 결과 요약 (59개 .eduapp · 12회차 갱신)

| 상태 | 개수 | 비율 |
|---|---|---|
| 5/5 (완전 준수) | 58 | 98% |
| 면제 (ui.mode=auto, ui.html 없음) | 1 | 2% (grade-stats) |

12회차에 18개 PLAYBOOK-이전 앱을 모두 5/5 보강했다. `scripts/layout-v1-fixup-v2.py`가 ea-header/title/stage/status를 자동 부착하며, seat-shuffle·timer는 수동 보정.

## 5/5 완전 준수 (32개)

PLAYBOOK 도입 이후 dispatch한 모든 앱:

- **2차 배치 (대수·미적분)**: exp-graph, log-graph, trig-wave, sequence-sigma, limit-epsilon, derivative-tangent, riemann-integral¹, binomial-normal
- **기하 배치**: basic-construction, sector-area, solid-rotation, regular-polyhedra, triangle-center, inscribed-angle, circle-line-eq, space-figure
- **통계 오개념 시리즈**: distribution-explorer, confidence-misread, p-value-trap, simpsons-paradox, correlation-causation, survivorship-bias, mean-trap, graph-lies
- **잔여 단원**: linear-inequality, similarity-ratio, matrix-transform, rational-irrational-fn, conic-explorer, plane-vector, conditional-bayes
- **P9 PoC**: quick-poll (audience: shared)

¹ riemann-integral은 4/5 — `.ea-controls` 누락. 슬라이더 그룹이 별도 div로 빠져 있음. 다음 정리 시 수정.

## (해결됨) PLAYBOOK 이전 18개

12회차에 모두 5/5 달성:
- **시드**: seat-shuffle, timer, quadratic-explorer, sieve-of-eratosthenes (grade-stats는 ui.mode=auto 면제)
- **1차 배치**: pythagoras, cartesian-fly, unit-circle, sierpinski, monte-carlo, golden-ratio
- **2차 초기**: factor-expand, factorize-puzzle, complex-plane, trig-ratio, abs-numberline, linear-balance, recurring-decimal, histogram-builder

`scripts/layout-v1-fixup-v2.py` (자동) + seat-shuffle·timer 수동 보정. 각 앱 validate·재빌드 통과 확인.

## 메타 메타데이터 준수 (51개)

| 항목 | 준수 |
|---|---|
| `<meta charset="UTF-8">` | 51 (100%) |
| `audience: "teacher"` 명시 | 33 (PLAYBOOK 이후) |
| `audience: "shared"` 명시 | 1 (quick-poll) |
| `audience` 미선언 (= teacher 기본값) | 17 |
| `curriculum` 메타 채움 | 47 (학급도구 4개 제외 모두) |
| KaTeX 사용 | 47 (수학 단원 전체) |
| `requires: ["three"]` (3D) | 3 (회전체·정다면체·공간도형) |

## 권고 — 다음 정비 작업 (별도 PR)

### 우선순위 A — 셸이 .ea-* 의존 시작 시점에 필요
1. **0/5 18개 앱 일괄 변환** — 자동 변환 스크립트 작성:
   - `<body>` 직속 컨테이너 → `<div class="ea-root ea-layout-...">`
   - 헤더 영역 → `.ea-header > .ea-title + .ea-subtitle`
   - 메인 시각 영역 → `.ea-stage`
   - 컨트롤 영역 → `.ea-controls`
   - 상태 영역 → `.ea-status`
   - **CSS 시각은 보존** — 클래스만 추가/대체
2. riemann-integral의 `.ea-controls` 누락 보정

### 우선순위 B — 미래 P9 단계 전반
3. 모든 시연용 앱에 `audience: "teacher"` 명시 (현재 17개 미선언)
4. 학생 활동 가능한 단원의 sister 앱 검토 (audience: shared/students 변형)

### 우선순위 C — 자동화
5. CI 검증에 `.ea-root` 존재 검사 추가 (manifest schema 외)
6. 자동 스크린샷 캡처 시 `.ea-stage` 영역만 추출

## 결론

**현재 50개 .eduapp + quick-poll 모두 동작·검증 통과**. 레이아웃 표준 준수율은 PLAYBOOK 도입 이후 100%이며, 이전 18개는 기능상 문제는 없으나 향후 셸이 표준 클래스에 의존 시 일괄 보강 필요.
