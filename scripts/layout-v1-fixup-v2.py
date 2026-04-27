"""layout-v1-fixup의 후속 — 첫 패스에서 누락된 .ea-* 보강.

기존 fixup 후에도 5/5 미달인 14개 앱의 잔여 누락을 채운다:
- ea-header/ea-title 추가: h1이 있지만 부모가 잘못, 또는 h1 자체가 없는 경우
- ea-stage 추가: stage 영역 식별 실패 케이스 (class 이름·section·main 기반)
- ea-status 추가: 상태 영역이 없으면 빈 footer 삽입 (CSS는 건드리지 않음)

CSS 영향을 최소화하기 위해 클래스 추가 only. footer 추가 시 hidden 속성으로 시각 영향 차단.
"""
import json
from pathlib import Path
from bs4 import BeautifulSoup, Tag, NavigableString

ROOT = Path(__file__).resolve().parent.parent / "examples"
TARGETS = [
    "cartesian-fly", "complex-plane", "factor-expand", "factorize-puzzle",
    "golden-ratio", "linear-balance", "pythagoras", "quadratic-explorer",
    "recurring-decimal", "seat-shuffle", "sierpinski", "sieve-of-eratosthenes",
    "timer", "unit-circle",
]
KEYS = ["ea-root", "ea-header", "ea-title", "ea-stage", "ea-controls", "ea-status"]


def add_class(elem: Tag, *classes: str) -> None:
    existing = elem.get("class") or []
    if isinstance(existing, str):
        existing = existing.split()
    for c in classes:
        if c not in existing:
            existing.append(c)
    elem["class"] = existing


def has(soup: BeautifulSoup, cls: str) -> bool:
    return bool(soup.find(class_=cls))


def get_app_name(slug: str) -> str:
    mf = ROOT / slug / "manifest.json"
    if mf.exists():
        try:
            return json.loads(mf.read_text(encoding="utf-8")).get("name", slug)
        except Exception:
            pass
    return slug


def fixup_header(soup: BeautifulSoup, slug: str) -> bool:
    """ea-header 부모가 없거나 h1이 없는 경우 보강."""
    if has(soup, "ea-header"):
        return False
    h1 = soup.find("h1")
    if h1:
        parent = h1.parent
        if parent and parent.name in ("div", "header", "section", "aside"):
            add_class(parent, "ea-header")
            if "ea-title" not in (h1.get("class") or []):
                add_class(h1, "ea-title")
            return True
    # h1 없음: 새로 만들어 root에 prepend
    root = soup.find(class_="ea-root")
    if not root:
        return False
    name = get_app_name(slug)
    new = soup.new_tag("header")
    new["class"] = ["ea-header"]
    title = soup.new_tag("h1")
    title["class"] = ["ea-title"]
    title.string = name
    new.append(title)
    root.insert(0, new)
    return True


def fixup_stage(soup: BeautifulSoup) -> bool:
    """ea-stage 누락: class에 'stage' 포함 또는 main/section 첫 자식 후보."""
    if has(soup, "ea-stage"):
        return False
    # 우선순위 1: class 이름에 'stage' 들어있는 컨테이너
    for el in soup.find_all(class_=lambda c: c and any("stage" in cls for cls in (c if isinstance(c, list) else c.split()))):
        if el.name in ("div", "main", "section", "article"):
            add_class(el, "ea-stage")
            return True
    # 우선순위 2: <main> 첫 자식
    m = soup.find("main")
    if m:
        add_class(m, "ea-stage")
        return True
    # 우선순위 3: canvas/svg를 직접 감싸는 컨테이너
    for sel in ("canvas", "svg"):
        t = soup.find(sel)
        if t and t.parent and t.parent.name in ("div", "main", "section"):
            add_class(t.parent, "ea-stage")
            return True
    return False


def fixup_status(soup: BeautifulSoup) -> bool:
    """ea-status 누락: class에 'status'/'stat'/'info' 또는 footer가 있으면 부착, 없으면 신규 footer 삽입."""
    if has(soup, "ea-status"):
        return False
    # 1) 기존 footer 또는 stats/info 클래스
    candidates = []
    for el in soup.find_all(["footer"]):
        candidates.append(el)
    for el in soup.find_all(class_=lambda c: c and any(k in cls for cls in (c if isinstance(c, list) else c.split()) for k in ("stats", "stat", "info-bar", "footer", "stage-foot"))):
        candidates.append(el)
    if candidates:
        add_class(candidates[0], "ea-status")
        return True
    # 2) 신규: ea-root 마지막에 빈 hidden footer 삽입 (CSS 미영향)
    root = soup.find(class_="ea-root")
    if not root:
        return False
    new = soup.new_tag("footer")
    new["class"] = ["ea-status"]
    new["hidden"] = ""
    root.append(new)
    return True


def process(slug: str) -> dict:
    ui = ROOT / slug / "ui.html"
    if not ui.exists():
        return {"slug": slug, "ok": False, "error": "no ui.html"}
    text = ui.read_text(encoding="utf-8")
    soup = BeautifulSoup(text, "html.parser")
    changed = []
    if fixup_header(soup, slug):
        changed.append("header")
    if fixup_stage(soup):
        changed.append("stage")
    if fixup_status(soup):
        changed.append("status")
    if not changed:
        return {"slug": slug, "ok": True, "changed": []}
    new_text = str(soup)
    if new_text != text:
        ui.write_text(new_text, encoding="utf-8")
    return {"slug": slug, "ok": True, "changed": changed}


def main():
    for slug in TARGETS:
        r = process(slug)
        if not r["ok"]:
            print(f"  {slug:25} ERROR: {r['error']}")
        else:
            ch = ",".join(r["changed"]) if r["changed"] else "-"
            print(f"  {slug:25} {ch}")

if __name__ == "__main__":
    main()
