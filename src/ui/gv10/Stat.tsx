import type { ComponentChildren } from "preact";
import type { ExplainTarget } from "../../engine/explain";
import { ExplainButton } from "../Explain";

/** One number: a small icon and a short name above the value. The full name is in the tooltip. */
export function Stat({
  icon,
  short,
  full,
  value,
  target,
  onRoll,
  className,
}: {
  icon: ComponentChildren;
  short: string;
  full: string;
  value: string | number;
  target?: ExplainTarget;
  onRoll?: () => void;
  className?: string;
}) {
  const inside = (
    <>
      <small>
        {icon}
        {short}
      </small>
      <b>{value}</b>
    </>
  );
  const cls = className ? `qs-stat ${className}` : "qs-stat";
  if (onRoll)
    return (
      <button type="button" class={cls} title={full} onClick={onRoll}>
        {inside}
      </button>
    );
  if (target)
    return (
      <ExplainButton class={cls} target={target}>
        {inside}
      </ExplainButton>
    );
  return (
    <span class={cls} title={full}>
      {inside}
    </span>
  );
}