import { memo } from "react";

interface Props {
  open: boolean;
  onClose: () => void;
}

interface ShortcutGroup {
  title: string;
  items: { keys: string; desc: string }[];
}

const GROUPS: ShortcutGroup[] = [
  {
    title: "라이브러리 (이 화면)",
    items: [
      { keys: "/", desc: "검색창 포커스" },
      { keys: "↑ ↓", desc: "행 이동" },
      { keys: "Home / End", desc: "목록 첫 / 끝으로" },
      { keys: "Enter", desc: "선택된 .eduapp 실행" },
      { keys: "더블클릭", desc: "행 더블클릭으로 실행" },
      { keys: "우클릭", desc: "(또는 우측 패널 버튼) 제거" },
      { keys: "?", desc: "이 도움말 열기·닫기" },
    ],
  },
  {
    title: ".eduapp 표준 단축키 (PLAYBOOK 규약)",
    items: [
      { keys: "Space", desc: "재생 / 일시정지 (애니메이션)" },
      { keys: "← →", desc: "단계 -1 / +1, 또는 슬라이더 미세 조정" },
      { keys: "Shift + ← →", desc: "큰 단위 조정" },
      { keys: "↑ ↓", desc: "보조 슬라이더" },
      { keys: "R", desc: "리셋" },
      { keys: "1 2 3 …", desc: "모드 / 탭 점프" },
    ],
  },
  {
    title: "터널 모달",
    items: [
      { keys: "Esc", desc: "모달 닫기" },
      { keys: "TAB", desc: "버튼·라디오 포커스 이동" },
    ],
  },
];

export const HelpModal = memo(function HelpModal({ open, onClose }: Props): React.ReactElement | null {
  if (!open) return null;
  return (
    <div className="hm-overlay" onClick={onClose}>
      <div className="hm-modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="hm-head">
          <h3 className="hm-title">키보드 단축키</h3>
          <button className="hm-x" onClick={onClose} aria-label="닫기">×</button>
        </div>
        <div className="hm-body">
          {GROUPS.map((g) => (
            <div key={g.title} className="hm-group">
              <h4>{g.title}</h4>
              <table>
                <tbody>
                  {g.items.map((it, i) => (
                    <tr key={i}>
                      <td className="hm-keys">
                        {it.keys.split(" ").map((k, j) => (
                          <kbd key={j}>{k}</kbd>
                        ))}
                      </td>
                      <td className="hm-desc">{it.desc}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
          <p className="hm-foot">
            ? 키 또는 화면 바깥 클릭으로 닫기. 자세한 표준은 <code>docs/PLAYBOOK.md</code>의 키보드 단축키 표준 참고.
          </p>
        </div>
      </div>
    </div>
  );
});
