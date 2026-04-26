// 성적 통계 — 무코드 샘플 (.eduapp ui.mode="auto")
// auto-form이 manifest.inputs로 폼을, manifest.outputs로 결과 카드를 자동 생성한다.
// 우리는 window.tameRun(values)만 정의하면 끝.

window.tameRun = async (values) => {
  const csv = (values.csv ?? "").trim();
  if (!csv) throw new Error("CSV 입력이 비어 있습니다.");

  const lines = csv.split(/\r?\n/).filter((l) => l.trim());
  const header = lines.shift().split(",");
  const scoreCol = header.length >= 2 ? 1 : 0;

  const rows = lines.map((l) => {
    const cols = l.split(",");
    return { name: cols[0]?.trim() ?? "", score: Number(cols[scoreCol]) };
  });
  const valid = rows.filter((r) => Number.isFinite(r.score));
  if (valid.length === 0) throw new Error("유효한 점수가 없습니다.");

  const scores = valid.map((r) => r.score).sort((a, b) => a - b);
  const sum = scores.reduce((s, v) => s + v, 0);
  const mean = sum / scores.length;
  const median = scores.length % 2
    ? scores[(scores.length - 1) / 2]
    : (scores[scores.length / 2 - 1] + scores[scores.length / 2]) / 2;
  const variance = scores.reduce((s, v) => s + (v - mean) ** 2, 0) / scores.length;
  const stdev = Math.sqrt(variance);

  const summary = {
    n: scores.length,
    mean: round(mean, 2),
    median: round(median, 2),
    stdev: round(stdev, 2),
    min: scores[0],
    max: scores[scores.length - 1],
  };

  let ranks = null;
  if (values.showRanks) {
    const full = Number(values.fullScore) || 100;
    const tally = { A: 0, B: 0, C: 0, D: 0, F: 0 };
    for (const r of valid) {
      const pct = (r.score / full) * 100;
      if (pct >= 90) tally.A++;
      else if (pct >= 80) tally.B++;
      else if (pct >= 70) tally.C++;
      else if (pct >= 60) tally.D++;
      else tally.F++;
    }
    ranks = {
      A_90_100: tally.A,
      B_80_89: tally.B,
      C_70_79: tally.C,
      D_60_69: tally.D,
      F_under60: tally.F,
    };
  }

  const lines2 = [
    `학생 수: ${summary.n}명`,
    `평균: ${summary.mean}점`,
    `중앙값: ${summary.median}점`,
    `표준편차: ${summary.stdev}`,
    `최저: ${summary.min}점, 최고: ${summary.max}점`,
  ];
  if (ranks) {
    lines2.push("");
    lines2.push("[등급 분포]");
    for (const [k, v] of Object.entries(ranks)) {
      lines2.push(`  ${k.replace(/_/g, " ")}: ${v}명`);
    }
  }
  const report = lines2.join("\n");

  return { summary, ranks, report };
};

function round(n, d) {
  const m = 10 ** d;
  return Math.round(n * m) / m;
}
