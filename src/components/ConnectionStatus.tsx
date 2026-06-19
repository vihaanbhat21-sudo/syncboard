"use client";

import type { ConnectionStatus as Status } from "@/hooks/useBoardSocket";

const CONFIG: Record<
  Status,
  { label: string; dot: string; text: string; pulse: boolean }
> = {
  connected: {
    label: "Connected",
    dot: "bg-emerald-400",
    text: "text-emerald-300",
    pulse: false,
  },
  connecting: {
    label: "Connecting…",
    dot: "bg-amber-400",
    text: "text-amber-300",
    pulse: true,
  },
  reconnecting: {
    label: "Reconnecting…",
    dot: "bg-amber-400",
    text: "text-amber-300",
    pulse: true,
  },
};

export function ConnectionStatus({ status }: { status: Status }) {
  const cfg = CONFIG[status];
  return (
    <div
      className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-sm font-medium"
      role="status"
      aria-live="polite"
    >
      <span className="relative flex h-2.5 w-2.5">
        {cfg.pulse && (
          <span
            className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${cfg.dot}`}
          />
        )}
        <span
          className={`relative inline-flex h-2.5 w-2.5 rounded-full ${cfg.dot}`}
        />
      </span>
      <span className={cfg.text}>{cfg.label}</span>
    </div>
  );
}
