"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  pointerWithin,
  rectIntersection,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";

import { Button } from "@careertrack/ui/components/button";

import { navigateToLogin } from "@/features/auth/lib/session-navigation";

import { findCard, moveCard, replaceCard } from "../lib/board";
import { changeStatus, getBoard } from "../lib/career-client";
import { useRefetchOnFocus } from "../lib/use-refetch-on-focus";
import {
  APPLICATION_STATUSES,
  statusLabels,
  workModeLabels,
  type ApplicationStatus,
  type ApplicationSummary,
  type Board,
  type BoardColumn,
} from "../types";
import { ProgressChip } from "./progress-chip";
import { statusTone } from "../lib/status-tone";
import { ViewSwitch } from "./view-switch";

type LoadState = { kind: "loading" } | { kind: "error"; message: string } | { kind: "ready"; board: Board };

// Pointer first (precise), then rectangles (keyboard dragging has no pointer).
const collision: CollisionDetection = (args) => {
  const hits = pointerWithin(args);
  return hits.length > 0 ? hits : rectIntersection(args);
};

function isStatus(value: unknown): value is ApplicationStatus {
  return typeof value === "string" && (APPLICATION_STATUSES as readonly string[]).includes(value);
}

/**
 * The columns scroll to both screen edges, but the first one starts in line
 * with the heading (76rem, centered). Scroll snapping ignores padding, so the
 * same inset is repeated as scroll padding; without it the first column snaps
 * flush against the left edge.
 */
const BOARD_ROW =
  "-mx-5 flex gap-3 px-5 scroll-px-5 sm:-mx-8 sm:px-[max(2rem,calc((100%-72rem)/2))] sm:scroll-px-[max(2rem,calc((100%-76rem)/2))]";

export function ApplicationsBoard() {
  const [state, setState] = useState<LoadState>({ kind: "loading" });
  const [reloadKey, setReloadKey] = useState(0);
  const [dragging, setDragging] = useState<ApplicationSummary | null>(null);
  const [pending, setPending] = useState<Set<string>>(new Set());
  const [notice, setNotice] = useState<{ message: string; reload: boolean } | null>(null);
  // A drop ends with a click on the card's link; swallow that one click.
  const suppressClick = useRef(false);

  const reload = () => {
    setNotice(null);
    setReloadKey((k) => k + 1);
  };

  useRefetchOnFocus(() => setReloadKey((k) => k + 1), dragging !== null || pending.size > 0);

  useEffect(() => {
    let active = true;
    void getBoard().then((result) => {
      if (!active) return;
      if (result.ok) setState({ kind: "ready", board: result.data });
      else if (result.kind === "unauthenticated") navigateToLogin();
      else setState({ kind: "error", message: result.message });
    });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const sensors = useSensors(
    // A small distance keeps a normal click on a card a click.
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    // On touch, a short press starts dragging so the page still scrolls.
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 6 } }),
    useSensor(KeyboardSensor)
  );

  function onDragStart(event: DragStartEvent) {
    if (state.kind !== "ready") return;
    setDragging(findCard(state.board, String(event.active.id)) ?? null);
    setNotice(null);
  }

  async function onDragEnd(event: DragEndEvent) {
    setDragging(null);
    suppressClick.current = true;
    setTimeout(() => {
      suppressClick.current = false;
    }, 0);

    if (state.kind !== "ready" || !event.over) return;
    const id = String(event.active.id);
    const to = event.over.id;
    const card = findCard(state.board, id);
    if (!card || !isStatus(to) || card.status === to) return;

    // Show the move immediately; undo it if the server refuses.
    const before = state.board;
    setState({ kind: "ready", board: moveCard(before, id, to) });
    setPending((p) => new Set(p).add(id));

    const result = await changeStatus(id, card.version, to);

    setPending((p) => {
      const next = new Set(p);
      next.delete(id);
      return next;
    });

    if (result.ok) {
      setState((current) =>
        current.kind === "ready"
          ? {
              kind: "ready",
              board: replaceCard(current.board, {
                id,
                status: result.data.status,
                version: result.data.version,
                updatedAt: result.data.updatedAt,
              }),
            }
          : current
      );
      return;
    }

    setState((current) => (current.kind === "ready" ? { kind: "ready", board: before } : current));
    if (result.kind === "unauthenticated") {
      navigateToLogin();
    } else if (result.kind === "conflict" || result.kind === "not-found") {
      setNotice({ message: `${card.companyName} was changed elsewhere. Reload to see the latest board.`, reload: true });
    } else {
      setNotice({ message: result.message, reload: false });
    }
  }

  const empty =
    state.kind === "ready" && state.board.columns.every((column) => column.total === 0);

  return (
    <section className="w-full space-y-5 px-5 py-8 sm:px-8">
      <div className="mx-auto flex max-w-[76rem] flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Applications</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Drag a card to another column to change its status. Archived applications are not shown.
          </p>
        </div>
        <ViewSwitch current="board" />
      </div>

      {notice && (
        <div role="alert" className="mx-auto max-w-[76rem] rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          <p>{notice.message}</p>
          {notice.reload && (
            <Button variant="outline" size="sm" className="mt-2" onClick={reload}>
              Reload board
            </Button>
          )}
        </div>
      )}

      {state.kind === "loading" && (
        <div aria-busy="true" className={`${BOARD_ROW} overflow-hidden`}>
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-64 w-72 shrink-0 animate-pulse rounded-2xl bg-muted" />
          ))}
        </div>
      )}

      {state.kind === "error" && (
        <div role="alert" className="mx-auto max-w-[76rem] rounded-2xl border border-destructive/40 bg-destructive/10 p-5 text-sm text-destructive">
          <p>{state.message}</p>
          <Button
            variant="outline"
            size="sm"
            className="mt-3"
            onClick={() => {
              setState({ kind: "loading" });
              reload();
            }}
          >
            Try again
          </Button>
        </div>
      )}

      {empty && (
        <div className="mx-auto max-w-[76rem] rounded-2xl border border-dashed border-border bg-card px-6 py-14 text-center">
          <h3 className="text-lg font-semibold">Your board is empty</h3>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
            Add applications in the list view and they will appear here by status.
          </p>
          <Link href="/applications" className="mt-5 inline-flex h-8 items-center rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground">
            Go to list
          </Link>
        </div>
      )}

      {state.kind === "ready" && !empty && (
        <DndContext
          sensors={sensors}
          collisionDetection={collision}
          onDragStart={onDragStart}
          onDragEnd={(event) => void onDragEnd(event)}
          onDragCancel={() => setDragging(null)}
          accessibility={{
            announcements: {
              onDragStart: ({ active }) => `Picked up ${describe(state.board, String(active.id))}.`,
              onDragOver: ({ over }) => (over && isStatus(over.id) ? `Over ${statusLabels[over.id]}.` : "Not over a column."),
              onDragEnd: ({ over }) => (over && isStatus(over.id) ? `Moved to ${statusLabels[over.id]}.` : "Dropped outside the board."),
              onDragCancel: () => "Move cancelled.",
            },
            screenReaderInstructions: {
              draggable:
                "To move this application, press space or enter, use the arrow keys to reach another column, then press space or enter again. Press escape to cancel.",
            },
          }}
        >
          <div className={`${BOARD_ROW} snap-x snap-mandatory overflow-x-auto pb-4`}>
            {state.board.columns.map((column) => (
              <BoardColumnView
                key={column.status}
                column={column}
                perColumn={state.board.perColumn}
                pending={pending}
                suppressClick={suppressClick}
              />
            ))}
          </div>
          <DragOverlay dropAnimation={null}>{dragging ? <CardBody card={dragging} lifted /> : null}</DragOverlay>
        </DndContext>
      )}
    </section>
  );
}

function describe(board: Board, id: string): string {
  const card = findCard(board, id);
  return card ? `${card.positionTitle} at ${card.companyName}` : "application";
}

function BoardColumnView({
  column,
  perColumn,
  pending,
  suppressClick,
}: {
  column: BoardColumn;
  perColumn: number;
  pending: Set<string>;
  suppressClick: React.RefObject<boolean>;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: column.status });
  const label = statusLabels[column.status];
  const tone = statusTone[column.status];

  return (
    <section
      ref={setNodeRef}
      aria-label={`${label} column, ${column.total} applications`}
      data-column={column.status}
      className={`relative flex w-72 shrink-0 snap-start flex-col overflow-hidden rounded-2xl border bg-muted/40 p-2 pt-3 transition-colors before:absolute before:inset-x-0 before:top-0 before:h-0.5 ${tone.edge} ${
        isOver ? "border-step-current bg-step-current/5" : "border-border"
      }`}
    >
      <header className="flex items-center justify-between px-2 py-1.5">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          <span aria-hidden="true" className={`size-2 rounded-full ${tone.dot}`} />
          {label}
        </h3>
        <span className="rounded-full bg-card px-2 py-0.5 text-xs text-muted-foreground tabular-nums">{column.total}</span>
      </header>

      <ul className="flex min-h-24 flex-1 flex-col gap-2">
        {column.items.map((card) => (
          <DraggableCard key={card.id} card={card} pending={pending.has(card.id)} suppressClick={suppressClick} />
        ))}
        {column.items.length === 0 && (
          <li className="rounded-xl border border-dashed border-border px-3 py-6 text-center text-xs text-muted-foreground">
            Drop here
          </li>
        )}
      </ul>

      {column.total > column.items.length && (
        <p className="px-2 pt-2 text-xs text-muted-foreground">
          Showing the newest {Math.min(perColumn, column.items.length)} of {column.total}. See all in the list view.
        </p>
      )}
    </section>
  );
}

function DraggableCard({
  card,
  pending,
  suppressClick,
}: {
  card: ApplicationSummary;
  pending: boolean;
  suppressClick: React.RefObject<boolean>;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: card.id, disabled: pending });

  return (
    <li
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      data-card={card.id}
      aria-roledescription="draggable application"
      aria-busy={pending || undefined}
      className={`touch-manipulation rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50 ${
        isDragging ? "opacity-40" : ""
      } ${pending ? "animate-pulse" : ""}`}
    >
      <Link
        href={`/applications/${card.id}`}
        draggable={false}
        tabIndex={-1}
        onClick={(event) => {
          if (suppressClick.current) event.preventDefault();
        }}
        className="block"
      >
        <CardBody card={card} />
      </Link>
    </li>
  );
}

function CardBody({ card, lifted = false }: { card: ApplicationSummary; lifted?: boolean }) {
  const meta = [card.location, card.workMode ? workModeLabels[card.workMode] : null].filter(Boolean).join(" · ");
  return (
    <div
      className={`cursor-grab rounded-xl border border-border bg-card p-3 shadow-xs transition-[border-color,box-shadow,transform] active:cursor-grabbing motion-reduce:transition-none ${
        lifted ? "rotate-1 shadow-lg" : "hover:-translate-y-px hover:border-ring/60 hover:shadow-md"
      }`}
    >
      <p className="truncate text-xs text-muted-foreground">{card.companyName}</p>
      <p className="mt-0.5 line-clamp-2 text-sm font-medium">{card.positionTitle}</p>
      {meta && <p className="mt-1 truncate text-xs text-muted-foreground">{meta}</p>}
      {card.progress && (
        <div className="mt-2 flex">
          <ProgressChip progress={card.progress} />
        </div>
      )}
    </div>
  );
}
