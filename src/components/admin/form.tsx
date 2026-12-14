"use client";

import { createContext, useActionState, useCallback, useContext, useEffect, useRef, useState, useTransition } from "react";
import { Flash } from "./flash";
import { Popup, PopupTitle } from "@/components/site/popup";
import { Sparkle } from "@/components/site/graphics";
import { useDict } from "@/components/site/lang";
import { WeekdayInput } from "@/components/site/weekday-input";
import { errorText, type ActionResult } from "@/lib/action-result";
import { cn } from "@/lib/utils";
import { HIT_40, HIT_40_SQ, SlantBg } from "@/components/site/slant";
import { Check, TriangleAlert } from "lucide-react";


// [text, skewed background]: the skew lives on an absolute span so the text is never transformed (transformed text goes blurry)
const TONES = {
  rose: ["text-white", "bg-rose-fill group-hover/sk:bg-rose-hi"],
  balkan: ["text-on-fill hover:text-ink", "bg-balkan group-hover/sk:bg-paper"],
  outline: ["text-paper", "border border-line-strong group-hover/sk:border-rose"],
  danger: ["text-rose-hi", "border border-rose group-hover/sk:bg-rose/10"],
};

type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement> & { tone?: keyof typeof TONES; small?: boolean; fill?: string };

export function Btn({ tone = "rose", small, fill, className, children, ...props }: BtnProps) {
  return (
    <button
      {...props}
      className={cn(
        "group/sk relative isolate inline-flex items-center justify-center gap-1.5 font-display font-bold disabled:pointer-events-none disabled:opacity-50",
        HIT_40,
        small ? "min-h-10 px-3.5 text-xs" : "min-h-10 px-4 text-sm",
        TONES[tone][0],
        className,
      )}
    >
      <SlantBg className={cn(TONES[tone][1], fill)} />
      {children}
    </button>
  );
}

/** `skip`: a second answer that still submits, sent as confirm=skip (yes sends confirm=yes) */
export type ConfirmAsk = { text: string; yes: string; no?: string; skip?: string; body?: React.ReactNode; tone?: keyof typeof TONES };
type Guard = (fd: FormData) => ConfirmAsk | null;
const GuardSlot = createContext<((g: Guard) => () => void) | null>(null);

/** inside an ActionForm: run a check on submit; return a confirm to ask first, or null to submit straight away */
export function useConfirmWhen(guard: Guard | null) {
  const register = useContext(GuardSlot);
  useEffect(() => (register && guard ? register(guard) : undefined), [register, guard]);
}

/** in-site confirm: call ask({ text, yes, onYes }) and render the returned dialog once */
export function useConfirm() {
  const [open, setOpen] = useState(false);
  const [req, setReq] = useState<(ConfirmAsk & { onYes: () => void; onSkip?: () => void }) | null>(null);
  const ask = useCallback((r: ConfirmAsk & { onYes: () => void; onSkip?: () => void }) => {
    setReq(r);
    setOpen(true);
  }, []);
  const dialog = <Confirm open={open} text={req?.text ?? ""} yes={req?.yes ?? ""} tone={req?.tone} no={req?.skip ?? req?.no} onYes={() => req?.onYes()} onNo={req?.onSkip} onClose={() => setOpen(false)}>{req?.body}</Confirm>;
  return [ask, dialog] as const;
}

type Props = {
  action: (prev: ActionResult, fd: FormData) => Promise<ActionResult>;
  children?: React.ReactNode;
  className?: string;
  submit?: string;
  ghost?: boolean;
  confirm?: string;
  icon?: React.ReactNode;
  tone?: keyof typeof TONES;
};

export function ActionForm({ action, children, className, submit, ghost, confirm, icon, tone }: Props) {
  const t = useDict();
  const [state, formAction, pending] = useActionState(action, null);
  const formRef = useRef<HTMLFormElement>(null);
  const confirmed = useRef(false);
  const answer = useRef<HTMLInputElement>(null);
  const send = (a: string) => {
    if (answer.current) answer.current.value = a;
    confirmed.current = true;
    formRef.current?.requestSubmit();
  };
  const guard = useRef<Guard | null>(null);
  const register = useCallback((g: Guard) => {
    guard.current = g;
    return () => {
      if (guard.current === g) guard.current = null;
    };
  }, []);
  const [ask, dialog] = useConfirm();
  const msg = state && (state.ok ? t.admin.saved : errorText(t, state.error));
  return (
    <form
      ref={formRef}
      action={formAction}
      className={className}
      onSubmit={(e) => {
        if (confirmed.current) return void (confirmed.current = false);
        if (answer.current) answer.current.value = "";
        const q = guard.current?.(new FormData(e.currentTarget)) ?? (confirm ? { text: confirm, yes: submit ?? t.admin.save, tone } : null);
        if (!q) return;
        e.preventDefault();
        ask({ ...q, onYes: () => send("yes"), onSkip: q.skip ? () => send("skip") : undefined });
      }}
    >
      <input ref={answer} type="hidden" name="confirm" />
      <GuardSlot.Provider value={register}>{children}</GuardSlot.Provider>
      <div className="in-up flex flex-wrap items-center gap-3">
        <Btn type="submit" disabled={pending} tone={tone ?? (ghost ? "outline" : "rose")} small={ghost}>
          {icon}
          {pending ? t.admin.saving : (submit ?? t.admin.save)}
        </Btn>
        {msg &&
          !pending &&
          (state?.ok ? (
            <Flash className="inline-flex items-center gap-1 text-xs font-display font-bold text-balkan-hi">
              <Check className="size-3.5" aria-hidden />
              {msg}
            </Flash>
          ) : (
            <ErrorNote>{msg}</ErrorNote>
          ))}
      </div>
      {dialog}
    </form>
  );
}

export function Panel({ title, help, aside, children, className, i = 0 }: { title: string; help?: string; aside?: React.ReactNode; children: React.ReactNode; className?: string; i?: number }) {
  return (
    <section className={cn("in-up relative", className)} style={{ "--i": i, "--s": "0.1s", "--d": "0.1s" } as React.CSSProperties}>
      <div className={cn("border-b border-line pb-3", aside && "flex flex-wrap items-center gap-x-4 gap-y-3")}>
        <h2 className="heading-slam flex items-center gap-3 text-xl sm:text-2xl">
          <span className="in-left-far relative inline-flex size-3.5 shrink-0 [--d:0.25s]">
            <Sparkle className={cn("inset-0 size-full", ["text-rose-hi", "text-balkan-hi", "text-paper/60"][i % 3])} delay={i * 0.2} />
          </span>
          <span className="in-wipe min-w-0 break-words [--d:0.3s]">{title}</span>
        </h2>
        {aside && <div className="in-right ml-auto flex flex-wrap items-center gap-3 [--d:0.35s]">{aside}</div>}
        {help && <p className="in-up mt-1 text-sm text-ash [--d:0.4s]">{help}</p>}
      </div>
      <div className="in-up pt-4 [--d:0.45s]">{children}</div>
    </section>
  );
}

export function Field({ className, inputClassName, ...props }: React.InputHTMLAttributes<HTMLInputElement> & { inputClassName?: string }) {
  return (
    <span data-field className={cn("adm-field min-w-0", props.disabled && "opacity-45", className)}>
      <input {...props} className={cn("adm-bare", inputClassName)} />
    </span>
  );
}

/** date / datetime-local Field with the weekday shown inside, on an unskewed layer so it stays crisp; the tournament year is hidden */
export function DateTimeField({ defaultValue, className, ...props }: { name: string; defaultValue: string; kind?: "datetime-local" | "date"; className?: string; required?: boolean; "aria-label"?: string }) {
  const [val, setVal] = useState(defaultValue);
  return (
    <WeekdayInput
      {...props}
      value={val}
      onValue={setVal}
      className={cn("h-10 w-[21rem] max-w-full", className)}
      box="border border-line border-b-2 border-b-paper/16 bg-field transition-[border-color,background-color,box-shadow] group-hover/dt:border-paper/22 group-focus-within/dt:border-b-rose group-focus-within/dt:bg-well group-focus-within/dt:shadow-[4px_4px_0_0_var(--rose-deep)]"
      text="font-display text-[0.9rem] font-semibold text-paper tabular-nums"
    />
  );
}

export function IconAction({
  action,
  label,
  confirm,
  danger,
  bare,
  children,
}: {
  action: () => Promise<ActionResult | void>;
  label: string;
  confirm?: string;
  danger?: boolean;
  bare?: boolean;
  children: React.ReactNode;
}) {
  const [pending, start] = useTransition();
  const [fail, setFail] = useState<string | null>(null);
  const t = useDict();
  const [ask, dialog] = useConfirm();
  const run = () =>
    start(async () => {
      try {
        setFail(null);
        const r = await action();
        if (r && r.ok === false) setFail(errorText(t, r.error, r.slot));
      } catch {
        setFail(t.admin.error);
      }
    });
  return (
    <>
      <button
        type="button"
        aria-label={label}
        title={label}
        disabled={pending}
        onClick={() => (confirm ? ask({ text: confirm, yes: label, tone: danger ? "danger" : undefined, onYes: run }) : run())}
        className={cn(
          "group/ib relative isolate inline-flex size-10 items-center justify-center transition-[color,translate] duration-200 hover:-translate-y-0.5 disabled:opacity-50", HIT_40_SQ,
          danger ? "text-rose-hi hover:text-white" : "text-ash hover:text-paper",
        )}
      >
        <SlantBg
          className={cn(
            "border transition-[border-color,background-color] duration-200",
            danger ? "border-rose/50 group-hover/ib:border-rose group-hover/ib:bg-rose" : "border-line-strong group-hover/ib:border-paper/40 group-hover/ib:bg-slate",
            bare && "border-transparent",
          )}
        />
        <span className={cn(pending && "animate-pulse")}>{children}</span>
      </button>
      {fail && !pending && <ErrorNote>{fail}</ErrorNote>}
      {dialog}
    </>
  );
}

export function ErrorNote({ children }: { children?: React.ReactNode }) {
  const t = useDict();
  return (
    <span role="alert" className="in-left inline-flex items-center gap-1 text-xs font-display font-bold text-rose-hi [--d:0s]">
      <TriangleAlert className="size-3.5 shrink-0" aria-hidden />
      {children ?? t.admin.error}
    </span>
  );
}

function Confirm({ open, text, yes, no, tone, onYes, onNo, onClose, children }: { open: boolean; text: string; yes: string; no?: string; tone?: keyof typeof TONES; onYes: () => void; onNo?: () => void; onClose: () => void; children?: React.ReactNode }) {
  const t = useDict();
  return (
    <Popup open={open} onClose={onClose} shadow={6} className="p-5 sm:p-6">
      <PopupTitle className="pr-8 text-base font-display font-black leading-snug text-paper">{text}</PopupTitle>
      {children}
      <div className="mt-5 flex flex-wrap gap-3">
        <Btn
          type="button"
          tone="outline"
          onClick={() => {
            onClose();
            onNo?.();
          }}
        >
          {no ?? t.sched.cancel}
        </Btn>
        <Btn
          type="button"
          tone={tone}
          onClick={() => {
            onClose();
            onYes();
          }}
        >
          {yes}
        </Btn>
      </div>
    </Popup>
  );
}
