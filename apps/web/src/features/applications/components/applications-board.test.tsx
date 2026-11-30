/** @vitest-environment jsdom */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";

// jsdom has no layout, so real dragging cannot be simulated. The board's own
// logic lives in onDragEnd: capture it from DndContext and call it directly.
const dnd = vi.hoisted(() => ({ onDragEnd: null as null | ((e: unknown) => Promise<void> | void) }));
vi.mock("@dnd-kit/core", () => ({
  DndContext: ({ children, onDragEnd }: { children: ReactNode; onDragEnd: (e: unknown) => void }) => {
    dnd.onDragEnd = onDragEnd;
    return <div>{children}</div>;
  },
  DragOverlay: () => null,
  KeyboardSensor: {},
  PointerSensor: {},
  TouchSensor: {},
  pointerWithin: () => [],
  rectIntersection: () => [],
  useSensor: () => ({}),
  useSensors: () => [],
  useDroppable: () => ({ setNodeRef: () => {}, isOver: false }),
  useDraggable: () => ({ attributes: {}, listeners: {}, setNodeRef: () => {}, isDragging: false }),
}));

const api = vi.hoisted(() => ({ getBoard: vi.fn(), changeStatus: vi.fn() }));
vi.mock("../lib/career-client", () => api);

const navigateToLogin = vi.fn();
vi.mock("@/features/auth/lib/session-navigation", () => ({ navigateToLogin: () => navigateToLogin() }));

import { ApplicationsBoard } from "./applications-board";

const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

function card(id: string, company: string, status: string, extra: Record<string, unknown> = {}) {
  return {
    id,
    companyName: company,
    positionTitle: "Backend Engineer",
    status,
    archived: false,
    version: 2,
    updatedAt: "2026-11-30T00:00:00Z",
    progress: null,
    ...extra,
  };
}

const STATUSES = ["WISHLIST", "APPLIED", "IN_PROCESS", "OFFER", "ACCEPTED", "REJECTED", "WITHDRAWN"];

function board(columns: Record<string, { total: number; items: unknown[] }>) {
  return {
    ok: true,
    data: {
      perColumn: 50,
      columns: STATUSES.map((status) => ({ status, total: columns[status]?.total ?? 0, items: columns[status]?.items ?? [] })),
    },
  };
}

function column(status: string) {
  return document.querySelector(`[data-column="${status}"]`) as HTMLElement;
}

async function drop(id: string, over: string | null) {
  await act(async () => {
    await dnd.onDragEnd!({ active: { id }, over: over ? { id: over } : null });
  });
}

beforeEach(() => {
  api.getBoard.mockResolvedValue(
    board({
      APPLIED: {
        total: 60,
        items: [
          card(A, "Bank B", "APPLIED", { progress: { kind: "ACTIVE", stepName: "HR interview", stepIndex: 1, done: 1, total: 3 } }),
        ],
      },
      IN_PROCESS: { total: 1, items: [card(B, "Startup C", "IN_PROCESS", { progress: { kind: "STOPPED", stepName: "Coding test", stepIndex: 0, done: 0, total: 2 } })] },
    })
  );
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("ApplicationsBoard", () => {
  it("shows seven status columns with totals, cards and step progress", async () => {
    render(<ApplicationsBoard />);

    expect(await screen.findByText("Bank B")).toBeInTheDocument();
    expect(document.querySelectorAll("[data-column]")).toHaveLength(7);
    expect(within(column("APPLIED")).getByText("60")).toBeInTheDocument();
    expect(within(column("APPLIED")).getByText("HR interview · 1/3")).toBeInTheDocument();
    expect(within(column("IN_PROCESS")).getByText("Stopped at Coding test")).toBeInTheDocument();
    expect(within(column("APPLIED")).getByText(/Showing the newest 1 of 60/)).toBeInTheDocument();
    expect(within(column("APPLIED")).getByRole("link")).toHaveAttribute("href", `/applications/${A}`);
  });

  it("moves a card immediately and saves the status with the card's version", async () => {
    let resolve!: (v: unknown) => void;
    api.changeStatus.mockReturnValue(new Promise((r) => (resolve = r)));
    render(<ApplicationsBoard />);
    await screen.findByText("Bank B");

    const pendingDrop = drop(A, "OFFER");

    // Optimistic: already in Offer before the server answers.
    await waitFor(() => expect(within(column("OFFER")).getByText("Bank B")).toBeInTheDocument());
    expect(within(column("APPLIED")).getByText("59")).toBeInTheDocument();
    expect(api.changeStatus).toHaveBeenCalledWith(A, 2, "OFFER");

    resolve({ ok: true, data: { ...card(A, "Bank B", "OFFER"), version: 3 } });
    await pendingDrop;
    expect(within(column("OFFER")).getByText("Bank B")).toBeInTheDocument();
  });

  it("puts the card back and explains when the application changed elsewhere", async () => {
    api.changeStatus.mockResolvedValue({ ok: false, kind: "conflict", message: "changed" });
    render(<ApplicationsBoard />);
    await screen.findByText("Bank B");

    await drop(A, "OFFER");

    expect(within(column("APPLIED")).getByText("Bank B")).toBeInTheDocument();
    expect(within(column("OFFER")).queryByText("Bank B")).not.toBeInTheDocument();
    expect(within(column("APPLIED")).getByText("60")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("Bank B was changed elsewhere");

    api.getBoard.mockResolvedValue(board({ OFFER: { total: 1, items: [card(A, "Bank B", "OFFER")] } }));
    await act(async () => screen.getByRole("button", { name: "Reload board" }).click());
    await waitFor(() => expect(within(column("OFFER")).getByText("Bank B")).toBeInTheDocument());
  });

  it("ignores drops outside a column or on the same column", async () => {
    render(<ApplicationsBoard />);
    await screen.findByText("Bank B");

    await drop(A, null);
    await drop(A, "APPLIED");
    await drop(A, "NOT_A_STATUS");

    expect(api.changeStatus).not.toHaveBeenCalled();
    expect(within(column("APPLIED")).getByText("Bank B")).toBeInTheDocument();
  });

  it("shows an empty state when there are no active applications", async () => {
    api.getBoard.mockResolvedValue(board({}));
    render(<ApplicationsBoard />);

    expect(await screen.findByText("Your board is empty")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Go to list" })).toHaveAttribute("href", "/applications");
  });

  it("redirects to login when the session has ended", async () => {
    api.getBoard.mockResolvedValue({ ok: false, kind: "unauthenticated", message: "x" });
    render(<ApplicationsBoard />);

    await waitFor(() => expect(navigateToLogin).toHaveBeenCalled());
  });
});
