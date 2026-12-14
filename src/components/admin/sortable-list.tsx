"use client";

import { createContext, useContext, useEffect, useRef, useState, useTransition } from "react";
import { Reorder, type DragControls } from "motion/react";
import { Flash } from "@/components/admin/flash";
import { ErrorNote } from "@/components/admin/form";
import { useDict } from "@/components/site/lang";
import { errorText, type ActionResult } from "@/lib/action-result";
import { cn } from "@/lib/utils";

type Props<T> = {
  rows: T[];
  id: (row: T) => number;
  save: (ids: number[]) => Promise<ActionResult>;
  hint: "top" | "bottom";
  className?: string;
  wrap?: (list: React.ReactNode) => React.ReactNode;
  row: React.ComponentType<{ s: T; i: number; onDrop: () => void }>;
};

const SortCtx = createContext<{ move: (i: number, to: number) => void; total: number } | null>(null);

/** a row's grip: pointer drag through `controls`, ArrowUp/ArrowDown move the row (focus stays on its grip) and the new place is announced.
 *  inside a SortableList it moves through the list's save path; a list of its own passes `move` and `total` */
export function ReorderHandle({ controls, i, name, title, className, cascade, children, move, total }: { controls: DragControls; i: number; name?: string; title?: string; className?: string; cascade?: boolean; children: React.ReactNode; move?: (i: number, to: number) => void; total?: number }) {
  const t = useDict();
  const ctx = useContext(SortCtx);
  const go = move ?? ctx?.move;
  const count = total ?? ctx?.total ?? 0;
  const btn = useRef<HTMLButtonElement>(null);
  const refocus = useRef(false);
  const [said, setSaid] = useState("");
  useEffect(() => {
    if (!refocus.current) return;
    refocus.current = false;
    btn.current?.focus();
  });
  return (
    <>
      <button
        ref={btn}
        type="button"
        onPointerDown={(e) => controls.start(e)}
        onKeyDown={(e) => {
          const dir = e.key === "ArrowUp" ? -1 : e.key === "ArrowDown" ? 1 : 0;
          if (!dir) return;
          e.preventDefault();
          const to = i + dir;
          if (!go || to < 0 || to >= count) return;
          refocus.current = true;
          go(i, to);
          setSaid(t.common.movedTo(to + 1, count));
        }}
        aria-label={name ? t.common.moveItem(name) : t.common.reorder}
        title={title}
        data-cascade={cascade || undefined}
        className={className}
      >
        {children}
      </button>
      <span className="sr-only" aria-live="polite">{said}</span>
    </>
  );
}

/** drag-to-reorder list: `row` renders its own Reorder.Item and calls onDrop on drag end; the new order is saved once per drop. keyboard moves go through the same save */
export function SortableList<T>({ rows, id, save, hint, className, wrap = (l) => l, row: Row }: Props<T>) {
  const t = useDict();
  const [items, setItems] = useState(rows);
  const [pending, start] = useTransition();
  const [saved, setSaved] = useState(false);
  const [fail, setFail] = useState<string | null>(null);
  const latest = useRef(rows);
  const base = useRef(rows);

  function commit() {
    const ids = latest.current.map(id);
    if (ids.join() === base.current.map(id).join()) return;
    const next = latest.current;
    setFail(null);
    start(async () => {
      let r: ActionResult = null;
      try {
        r = await save(ids);
      } catch {}
      setSaved(!!r?.ok);
      if (r?.ok) base.current = next;
      else {
        latest.current = base.current;
        setItems(base.current);
        setFail(errorText(t, r?.error, r?.slot));
      }
    });
  }

  function move(i: number, to: number) {
    const v = [...latest.current];
    v.splice(to, 0, v.splice(i, 1)[0]);
    latest.current = v;
    setItems(v);
    commit();
  }

  const note = (
    <p className={cn(hint === "top" ? "mb-2" : "mt-2", "text-xs text-ash")}>
      {saved && !pending && <Flash className="font-display font-bold text-balkan-hi">{t.admin.saved}</Flash>}
      {fail && !pending && <ErrorNote>{fail}</ErrorNote>}
    </p>
  );

  return (
    <SortCtx.Provider value={{ move, total: items.length }}>
    <div>
      {hint === "top" && note}
      {wrap(
        <Reorder.Group
          axis="y"
          values={items}
          onReorder={(v) => {
            latest.current = v;
            setItems(v);
          }}
          className={cn(className, pending && "opacity-70")}
        >
          {items.map((s, i) => (
            <Row key={id(s)} s={s} i={i} onDrop={commit} />
          ))}
        </Reorder.Group>,
      )}
      {hint === "bottom" && note}
    </div>
    </SortCtx.Provider>
  );
}
