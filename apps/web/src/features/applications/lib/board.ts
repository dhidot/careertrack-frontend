import type { ApplicationStatus, ApplicationSummary, Board } from "../types";

export function findCard(board: Board, id: string): ApplicationSummary | undefined {
  for (const column of board.columns) {
    const card = column.items.find((item) => item.id === id);
    if (card) return card;
  }
  return undefined;
}

/**
 * Optimistically moves a card to the top of another column and adjusts both
 * totals. Returns the same board when the card is missing or already there.
 * The previous board is kept by the caller to roll back if the server says no.
 */
export function moveCard(board: Board, id: string, to: ApplicationStatus): Board {
  const card = findCard(board, id);
  if (!card || card.status === to) return board;

  const moved: ApplicationSummary = { ...card, status: to };
  return {
    ...board,
    columns: board.columns.map((column) => {
      if (column.status === card.status) {
        return {
          ...column,
          total: Math.max(0, column.total - 1),
          items: column.items.filter((item) => item.id !== id),
        };
      }
      if (column.status === to) {
        return { ...column, total: column.total + 1, items: [moved, ...column.items] };
      }
      return column;
    }),
  };
}

/** Replaces a card (e.g. with the server's new version) wherever it is. */
export function replaceCard(board: Board, updated: Partial<ApplicationSummary> & { id: string }): Board {
  return {
    ...board,
    columns: board.columns.map((column) => ({
      ...column,
      items: column.items.map((item) => (item.id === updated.id ? { ...item, ...updated } : item)),
    })),
  };
}
