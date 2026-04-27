"""18개 PLAYBOOK-이전 .eduapp의 .ea-* 클래스 누락 진단."""
import sys
from pathlib import Path
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parent.parent / "examples"
TARGETS = [
    "abs-numberline", "cartesian-fly", "complex-plane", "factor-expand",
    "factorize-puzzle", "golden-ratio", "grade-stats", "histogram-builder",
    "linear-balance", "monte-carlo", "pythagoras", "quadratic-explorer",
    "recurring-decimal", "seat-shuffle", "sierpinski", "sieve-of-eratosthenes",
    "timer", "trig-ratio", "unit-circle",
]
KEYS = ["ea-root", "ea-header", "ea-title", "ea-stage", "ea-controls", "ea-status"]


def audit(slug: str):
    ui = ROOT / slug / "ui.html"
    if not ui.exists():
        return None
    soup = BeautifulSoup(ui.read_text(encoding="utf-8"), "html.parser")
    found = {k: bool(soup.find(class_=k)) for k in KEYS}
    return found


def main():
    print(f"{'slug':25} {'sc':4} root hdr ttl stg ctl sta")
    print("-" * 60)
    bad = []
    for slug in TARGETS:
        r = audit(slug)
        if r is None:
            print(f"{slug:25} MISSING ui.html")
            continue
        score = sum(r[k] for k in ["ea-root","ea-header","ea-stage","ea-controls","ea-status"])
        marks = lambda k: "v" if r[k] else "-"
        print(f"{slug:25} {score}/5  {marks('ea-root'):3} {marks('ea-header'):3} {marks('ea-title'):3} {marks('ea-stage'):3} {marks('ea-controls'):3} {marks('ea-status'):3}")
        if score < 5:
            bad.append((slug, [k for k in KEYS if not r[k]]))
    print()
    print(f"불완전: {len(bad)}/{len(TARGETS)}")
    for slug, missing in bad:
        print(f"  {slug}: {missing}")

if __name__ == "__main__":
    main()
