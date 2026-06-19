"use client";

import { useEffect, useRef, useState } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { Card } from "@/lib/types";

interface KanbanCardProps {
  card: Card;
  onEdit: (id: string, title: string) => void;
  onDelete: (id: string) => void;
}

export function KanbanCard({ card, onEdit, onDelete }: KanbanCardProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(card.title);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: card.id, disabled: editing });

  useEffect(() => {
    if (editing) {
      setDraft(card.title);
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [editing, card.title]);

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  function commit() {
    const next = draft.trim();
    if (next && next !== card.title) {
      onEdit(card.id, next);
    }
    setEditing(false);
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`group rounded-lg border border-white/10 bg-slate-800/80 p-3 shadow-sm transition-shadow ${
        isDragging
          ? "opacity-60 shadow-lg ring-2 ring-blue-400/50"
          : "hover:border-white/20 hover:shadow-md"
      }`}
    >
      {editing ? (
        <textarea
          ref={inputRef}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              commit();
            }
            if (e.key === "Escape") {
              e.preventDefault();
              setEditing(false);
            }
          }}
          rows={2}
          maxLength={280}
          className="w-full resize-none rounded-md border border-blue-400/40 bg-slate-900 px-2 py-1.5 text-sm text-slate-100 outline-none focus:ring-2 focus:ring-blue-400/40"
        />
      ) : (
        <div className="flex items-start gap-2">
          {/* Drag handle */}
          <button
            {...attributes}
            {...listeners}
            aria-label="Drag card"
            className="mt-0.5 cursor-grab touch-none text-slate-500 transition-colors hover:text-slate-300 active:cursor-grabbing"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
              <circle cx="9" cy="6" r="1.6" />
              <circle cx="15" cy="6" r="1.6" />
              <circle cx="9" cy="12" r="1.6" />
              <circle cx="15" cy="12" r="1.6" />
              <circle cx="9" cy="18" r="1.6" />
              <circle cx="15" cy="18" r="1.6" />
            </svg>
          </button>

          <p className="min-w-0 flex-1 whitespace-pre-wrap break-words text-sm leading-snug text-slate-100">
            {card.title}
          </p>

          <div className="flex shrink-0 gap-1 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
            <button
              onClick={() => setEditing(true)}
              aria-label="Edit card"
              className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-slate-100"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 20h9" />
                <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
              </svg>
            </button>
            <button
              onClick={() => onDelete(card.id)}
              aria-label="Delete card"
              className="rounded p-1 text-slate-400 hover:bg-red-500/20 hover:text-red-300"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M3 6h18" />
                <path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2" />
                <path d="M19 6v14a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V6" />
              </svg>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
