import { describe, expect, it } from "vitest";

import type { ApplicationStatus, Board } from "../types";
import { findCard, moveCard, replaceCard } from "./board";

function card(id: string, status: ApplicationStatus) {
  return {
    id,
    companyName: `Co ${id}`,
    positionTitle: "Backend",
    status,
    archived: false,
    version: 0,
    updatedAt: "2026-11-30T00:00:00Z",
    progress: null,
  };
}

const ID = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;

function board(): Board {
  return {
    perColumn: 50,
    columns: [
      { status: "APPLIED", total: 5, items: [card(ID(1), "APPLIED"), card(ID(2), "APPLIED")] },
      { status: "OFFER", total: 1, items: [card(ID(3), "OFFER")] },
    ],
  };
}

describe("board helpers", () => {
  it("moves a card to the top of the target column and adjusts both totals", () => {
    const next = moveCard(board(), ID(2), "OFFER");

    expect(next.columns[0].total).toBe(4);
    expect(next.columns[0].items.map((c) => c.id)).toEqual([ID(1)]);
    expect(next.columns[1].total).toBe(2);
    expect(next.columns[1].items.map((c) => c.id)).toEqual([ID(2), ID(3)]);
    expect(findCard(next, ID(2))?.status).toBe("OFFER");
  });

  it("does nothing for a drop on the same column or an unknown card", () => {
    const b = board();
    expect(moveCard(b, ID(1), "APPLIED")).toBe(b);
    expect(moveCard(b, ID(9), "OFFER")).toBe(b);
  });

  it("never mutates the board it was given (needed to roll back)", () => {
    const b = board();
    const snapshot = JSON.stringify(b);
    moveCard(b, ID(1), "OFFER");
    expect(JSON.stringify(b)).toBe(snapshot);
  });

  it("replaces a card's fields wherever it is", () => {
    const next = replaceCard(board(), { id: ID(3), version: 4 });
    expect(findCard(next, ID(3))?.version).toBe(4);
    expect(findCard(next, ID(3))?.companyName).toBe(`Co ${ID(3)}`);
  });
});
