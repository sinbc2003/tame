"""
PLAYBOOK 도입 이전에 작성된 .eduapp의 ui.html에 통일 레이아웃 v1 클래스를 ADDITIVE로 추가.

전략: 기존 클래스/CSS 보존, .ea-* 클래스만 부착. 휴리스틱:
  - body 또는 첫 컨테이너 → .ea-root
  - h1 → .ea-title
  - h1 형제·부모 영역 → .ea-header
  - canvas/svg가 있는 컨테이너 → .ea-stage
  - input[type=range], button이 모인 컨테이너 → .ea-controls
  - footer/하단 영역 → .ea-status

CSS 영향 없음 (클래스 추가만, 셸이 .ea-* 의존 시작 시 자동 인식).
"""
import sys, os
from pathlib import Path
from bs4 import BeautifulSoup, Tag

ROOT = Path(__file__).resolve().parent.parent / "examples"
TARGETS = [
    "abs-numberline", "cartesian-fly", "complex-plane", "factor-expand",
    "factorize-puzzle", "golden-ratio", "histogram-builder", "linear-balance",
    "monte-carlo", "pythagoras", "quadratic-explorer", "recurring-decimal",
    "seat-shuffle", "sierpinski", "sieve-of-eratosthenes", "timer",
    "trig-ratio", "unit-circle",
]

def add_class(elem: Tag, *new_classes: str) -> None:
    if not isinstance(elem, Tag):
        return
    existing = elem.get("class") or []
    if isinstance(existing, str):
        existing = existing.split()
    for c in new_classes:
        if c not in existing:
            existing.append(c)
    elem["class"] = existing

def find_root(soup: BeautifulSoup) -> Tag | None:
    body = soup.body
    if not body:
        return None
    # 직접 자식 중 의미 있는 첫 컨테이너
    for child in body.children:
        if isinstance(child, Tag) and child.name in ("div", "main", "section", "article"):
            return child
    return body

def find_header(soup: BeautifulSoup) -> tuple[Tag | None, Tag | None]:
    """header element + h1 element."""
    h1 = soup.find("h1")
    header = soup.find("header")
    if not header and h1:
        # h1의 가까운 컨테이너
        parent = h1.parent
        # 만약 parent가 root 자체면 header 없음
    return header, h1

def find_stage(soup: BeautifulSoup, root: Tag | None) -> Tag | None:
    """canvas/svg를 직접 감싸는 가장 가까운 div/main/section."""
    for sel in ["canvas", "svg"]:
        target = soup.find(sel)
        if target:
            cur = target.parent
            while cur and cur != root and cur.name not in ("div", "main", "section"):
                cur = cur.parent
            if cur and cur != root and cur.name in ("div", "main", "section"):
                return cur
    return None

def find_controls(soup: BeautifulSoup, root: Tag | None, stage: Tag | None) -> Tag | None:
    """슬라이더/버튼이 모인 컨테이너 (aside가 흔함)."""
    aside = soup.find("aside")
    if aside:
        return aside
    # 슬라이더 또는 버튼의 가장 큰 그룹 컨테이너
    candidates: dict[Tag, int] = {}
    for el in soup.find_all(["input", "button", "select"]):
        cur = el.parent
        # 컨트롤들의 공통 조상 — 첫 div/section/aside
        while cur and cur != root and cur.name not in ("div", "section", "aside", "main"):
            cur = cur.parent
        if cur and cur != root and cur != stage:
            candidates[cur] = candidates.get(cur, 0) + 1
    if not candidates:
        return None
    # 가장 많은 input/button을 포함하는 컨테이너
    best = max(candidates.items(), key=lambda x: x[1])[0]
    return best

def find_status(soup: BeautifulSoup) -> Tag | None:
    """footer 또는 'status'/'meta'/'info' 클래스 컨테이너."""
    footer = soup.find("footer")
    if footer:
        return footer
    for cls in ["status", "stat", "meta", "info-bar", "footer"]:
        el = soup.find(class_=cls)
        if el:
            return el
    return None

def fixup(slug: str) -> dict:
    ui = ROOT / slug / "ui.html"
    if not ui.exists():
        return {"slug": slug, "ok": False, "error": "ui.html missing"}
    text = ui.read_text(encoding="utf-8")
    soup = BeautifulSoup(text, "html.parser")

    root = find_root(soup)
    header, h1 = find_header(soup)
    stage = find_stage(soup, root)
    controls = find_controls(soup, root, stage)
    status = find_status(soup)

    applied = {"ea-root": False, "ea-header": False, "ea-title": False,
               "ea-stage": False, "ea-controls": False, "ea-status": False}

    if root:
        add_class(root, "ea-root")
        applied["ea-root"] = True
    if h1:
        add_class(h1, "ea-title")
        applied["ea-title"] = True
        # h1을 감싸는 직속 컨테이너가 root가 아니면 그것을 header로
        if header:
            add_class(header, "ea-header")
            applied["ea-header"] = True
        else:
            # h1의 부모 (root가 아닐 때)
            parent = h1.parent
            if parent and parent != root and parent.name in ("div", "header", "section"):
                add_class(parent, "ea-header")
                applied["ea-header"] = True
    if stage:
        add_class(stage, "ea-stage")
        applied["ea-stage"] = True
    if controls:
        add_class(controls, "ea-controls")
        applied["ea-controls"] = True
    if status:
        add_class(status, "ea-status")
        applied["ea-status"] = True

    new_text = str(soup)
    # BeautifulSoup이 boolean attrs / void elements를 약간 변형할 수 있음 → 비교 후 다른 경우만 저장
    if new_text != text:
        ui.write_text(new_text, encoding="utf-8")

    score = sum(1 for k in ("ea-root","ea-header","ea-stage","ea-controls","ea-status") if applied[k])
    return {"slug": slug, "ok": True, "applied": applied, "score": score}

def main() -> None:
    print(f"{'slug':25} {'score':6} root  hdr  ttl  stg  ctl  sta")
    print("-" * 70)
    full = part = none = 0
    for slug in TARGETS:
        r = fixup(slug)
        if not r["ok"]:
            print(f"{slug:25} ERROR: {r['error']}")
            continue
        a = r["applied"]
        marks = lambda k: "✓" if a[k] else "·"
        print(f"{slug:25} {r['score']}/5    {marks('ea-root'):4} {marks('ea-header'):4} {marks('ea-title'):4} {marks('ea-stage'):4} {marks('ea-controls'):4} {marks('ea-status'):4}")
        if r["score"] >= 4: full += 1
        elif r["score"] >= 2: part += 1
        else: none += 1
    print()
    print(f"4-5점 전환: {full}, 2-3점 부분: {part}, 0-1점 미해결: {none}")

if __name__ == "__main__":
    main()
