"use client";

import { useContext } from "react";
import { Reorder, useDragControls } from "motion/react";
import { GripVertical, Plus, Trash2, X } from "lucide-react";
import { useDict } from "@/components/site/lang";
import { useConfirm } from "@/components/admin/form";
import { ReorderHandle } from "@/components/admin/sortable-list";
import { newId, type SubcategoryGroup } from "@/lib/format-plan";
import { Cascade } from "@/components/site/cascade";
import { RuleDiamond } from "@/components/site/rule";
import { cn } from "@/lib/utils";
import { Edit, Intro, useFresh, useIntroWindow } from "./format-context";

type SubItem = SubcategoryGroup["items"][number];

function SubRow({ item, i, total, onMove, group, onName, onRemove }: { item: SubItem; i: number; total: number; onMove: (i: number, to: number) => void; group: string; onName: (name: string) => void; onRemove: () => void }) {
  const t = useDict();
  const edit = useContext(Edit);
  const drag = useDragControls();
  const fresh = useFresh();
  return (
    <Reorder.Item value={item} data-cascade={fresh || undefined} dragListener={false} dragControls={drag} whileDrag={{ scale: 1.02, boxShadow: "4px 4px 0 0 var(--rose-deep)", zIndex: 10 }} className={cn("relative flex items-center border-b border-line bg-ink", fresh && "in-left")}>
      <input value={item.name} readOnly={!edit} maxLength={80} aria-label={`${group}: ${t.admin.fp.subcategory}`} onChange={(e) => onName(e.target.value)} className="min-w-0 flex-1 bg-transparent px-2 py-2 text-xs font-display font-semibold focus:text-rose-hi" />
      {edit && (
        <>
          <ReorderHandle controls={drag} i={i} total={total} move={onMove} name={item.name} title={t.admin.fp.drag} className="grid size-8 shrink-0 cursor-grab touch-none place-items-center text-ash transition-colors hover:text-paper active:cursor-grabbing">
            <GripVertical className="size-3.5" />
          </ReorderHandle>
          <button type="button" onClick={onRemove} aria-label={`${t.admin.fp.removeSubcategory}: ${item.name}`} className="grid size-8 shrink-0 place-items-center text-ash transition-colors hover:text-rose-hi">
            <Trash2 className="size-3.5" />
          </button>
        </>
      )}
    </Reorder.Item>
  );
}

export function SubcategoryEditor({ groups, onChange }: { groups: SubcategoryGroup[]; onChange: (groups: SubcategoryGroup[]) => void }) {
  const t = useDict();
  const edit = useContext(Edit);
  const update = (id: string, group: SubcategoryGroup) => onChange(groups.map((g) => g.id === id ? group : g));
  const [ask, dialog] = useConfirm();
  const removeGroup = (group: SubcategoryGroup) => {
    const go = () => onChange(groups.filter((g) => g.id !== group.id));
    if (group.items.length) ask({ text: t.admin.fp.confirmRemoveGroup(group.name), yes: t.admin.fp.removeGroup, onYes: go });
    else go();
  };
  const intro = useIntroWindow();
  return <Intro.Provider value={intro}><Cascade step={0.01} className="[--d:0.9s]"><section className="in-up relative border-b border-line [--i:0]">
    <RuleDiamond />
    <header className="flex flex-wrap items-center gap-3 border-b border-line pb-3">
      <h2 data-cascade className="in-wipe heading-slam flex-1 text-2xl">{t.admin.fp.subcategories}</h2>
      {edit && groups.length < 16 && (
        <button
          type="button"
          data-cascade
          onClick={() => onChange([...groups, { id: newId(), name: t.admin.fp.newGroup, items: [] }])}
          className="in-right flex items-center gap-1.5 text-xs font-display font-bold text-ash transition-colors hover:text-rose-hi"
        >
          <Plus className="size-3.5" strokeWidth={3} /> {t.admin.fp.addGroup}
        </button>
      )}
    </header>
    <div className="grid gap-5 py-5 sm:grid-cols-2 xl:grid-cols-4">
      {groups.map((group) => <div key={group.id} className="min-w-0">
        <h3 data-cascade className="in-up mb-3 flex items-center gap-1 border-b border-line pb-2 text-sm font-display font-bold text-rose-hi">
          <input value={group.name} readOnly={!edit} maxLength={60} aria-label={`${t.admin.fp.category}: ${group.name}`} onChange={(e) => update(group.id, { ...group, name: e.target.value })} className="w-full min-w-0 flex-1 bg-transparent font-display font-bold focus:text-paper" />
          {edit && (
            <button type="button" onClick={() => removeGroup(group)} aria-label={`${t.admin.fp.removeGroup}: ${group.name}`} title={t.admin.fp.removeGroup} className="grid size-7 shrink-0 place-items-center text-ash transition-colors hover:text-rose-hi">
              <X className="size-4" />
            </button>
          )}
        </h3>
        <Reorder.Group axis="y" values={group.items} onReorder={(items) => update(group.id, { ...group, items })}>
          {group.items.map((item, k) => (
            <SubRow
              key={item.id}
              item={item}
              i={k}
              total={group.items.length}
              onMove={(i, to) => {
                const items = [...group.items];
                items.splice(to, 0, items.splice(i, 1)[0]);
                update(group.id, { ...group, items });
              }}
              group={group.name}
              onName={(name) => update(group.id, { ...group, items: group.items.map((x) => x.id === item.id ? { ...x, name } : x) })}
              onRemove={() => update(group.id, { ...group, items: group.items.filter((x) => x.id !== item.id) })}
            />
          ))}
        </Reorder.Group>
        {edit && <button type="button" data-cascade onClick={() => update(group.id, { ...group, items: [...group.items, { id: newId(), name: t.admin.fp.newSubcategory }] })} className="in-up mt-2 flex w-full items-center justify-center gap-1 border border-dashed border-line px-2 py-2 text-xs font-display font-bold text-ash hover:border-rose hover:text-rose-hi"><Plus className="size-3.5" />{t.admin.fp.addSubcategory}</button>}
      </div>)}
    </div>
  {dialog}
  </section></Cascade></Intro.Provider>;
}

