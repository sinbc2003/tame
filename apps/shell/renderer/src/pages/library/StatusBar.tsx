import { memo } from "react";
import type { RegistryEntry } from "./types";
import { CATEGORY_LABEL } from "./types";

interface Props {
  selected: RegistryEntry | null;
  shown: number;
  total: number;
}

export const StatusBar = memo(function StatusBar({
  selected,
  shown,
  total,
}: Props): React.ReactElement {
  return (
    <footer className="status">
      <span className="st-name">
        {selected
          ? `${selected.manifest.name} · v${selected.manifest.version}`
          : "—"}
      </span>
      <span className="st-cat">
        {selected ? CATEGORY_LABEL[selected.manifest.category] ?? selected.manifest.category : ""}
      </span>
      <span className="st-state">
        {selected ? "동작 가능" : "선택 없음"}
      </span>
      <span className="st-count">
        {shown} / {total} {shown === total ? "" : "(필터됨)"}
      </span>
    </footer>
  );
});
