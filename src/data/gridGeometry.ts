export const GRID_ROWS = 20;

export interface PageBlockGrid {
  col: 1 | 2;
  row: number;
  colSpan: 1 | 2;
  rowSpan: number;
}

export interface GridPositionedBlock {
  id: string;
  grid?: PageBlockGrid;
}

export const clampGrid = (grid: Partial<PageBlockGrid>): PageBlockGrid => {
  const colSpan: 1 | 2 = grid.colSpan === 1 ? 1 : 2;
  const col: 1 | 2 = colSpan === 2 ? 1 : grid.col === 2 ? 2 : 1;
  const rowSpan = Math.max(1, Math.min(GRID_ROWS, Math.round(grid.rowSpan || 1)));
  const maxRow = GRID_ROWS - rowSpan + 1;
  const row = Math.max(1, Math.min(maxRow, Math.round(grid.row || 1)));
  return { col, row, colSpan, rowSpan };
};

export const gridsOverlap = (a: PageBlockGrid, b: PageBlockGrid): boolean => {
  const aColEnd = a.col + a.colSpan - 1;
  const bColEnd = b.col + b.colSpan - 1;
  const colsOverlap = a.col <= bColEnd && b.col <= aColEnd;

  const aRowEnd = a.row + a.rowSpan - 1;
  const bRowEnd = b.row + b.rowSpan - 1;
  const rowsOverlap = a.row <= bRowEnd && b.row <= aRowEnd;

  return colsOverlap && rowsOverlap;
};

export const findFirstFreeGridSlot = <T extends GridPositionedBlock>(
  blocks: T[],
  colSpan: 1 | 2,
  rowSpan: number,
  excludeBlockId?: string,
  preferredCol?: 1 | 2,
  preferredRow?: number
): PageBlockGrid => {
  const spanC: 1 | 2 = colSpan === 1 ? 1 : 2;
  const spanR = Math.max(1, Math.min(GRID_ROWS, Math.round(rowSpan || 1)));
  const others = blocks.filter((b) => b.id !== excludeBlockId && b.grid);

  if (preferredRow && preferredRow >= 1) {
    const startCol: 1 | 2 = spanC === 2 ? 1 : preferredCol || 1;
    const candidate = clampGrid({
      col: startCol,
      row: preferredRow,
      colSpan: spanC,
      rowSpan: spanR,
    });
    if (!others.some((o) => o.grid && gridsOverlap(candidate, o.grid))) {
      return candidate;
    }
  }

  for (let row = 1; row <= GRID_ROWS - spanR + 1; row++) {
    const colCandidates: (1 | 2)[] =
      spanC === 2 ? [1] : preferredCol === 2 ? [2, 1] : [1, 2];
    for (const col of colCandidates) {
      const candidate = clampGrid({ col, row, colSpan: spanC, rowSpan: spanR });
      if (!others.some((o) => o.grid && gridsOverlap(candidate, o.grid))) {
        return candidate;
      }
    }
  }

  return clampGrid({
    col: 1,
    row: GRID_ROWS - spanR + 1,
    colSpan: spanC,
    rowSpan: spanR,
  });
};

export const sortBlocksByGrid = <T extends GridPositionedBlock>(blocks: T[]): T[] => {
  return [...blocks].sort((a, b) => {
    const ga = a.grid || { col: 1, row: 1, colSpan: 2, rowSpan: 1 };
    const gb = b.grid || { col: 1, row: 1, colSpan: 2, rowSpan: 1 };
    if (ga.row !== gb.row) return ga.row - gb.row;
    return ga.col - gb.col;
  });
};

export const normalizeBlocksGrid = <T extends GridPositionedBlock>(blocks: T[]): T[] => {
  const placed: T[] = [];
  for (const block of blocks) {
    const rawGrid = clampGrid(block.grid || { col: 1, row: 1, colSpan: 2, rowSpan: 1 });
    const hasCollision = placed.some((p) => p.grid && gridsOverlap(rawGrid, p.grid));
    const finalGrid = hasCollision
      ? findFirstFreeGridSlot(
          placed,
          rawGrid.colSpan,
          rawGrid.rowSpan,
          undefined,
          rawGrid.col,
          rawGrid.row
        )
      : rawGrid;
    placed.push({ ...block, grid: finalGrid });
  }
  return sortBlocksByGrid(placed);
};

export const placeBlockOnGrid = <T extends GridPositionedBlock>(
  blocks: T[],
  blockId: string,
  targetGrid: PageBlockGrid
): T[] => {
  const cleanTarget = clampGrid(targetGrid);
  const moving = blocks.find((b) => b.id === blockId);
  if (!moving) return normalizeBlocksGrid(blocks);

  const others = blocks.filter((b) => b.id !== blockId);
  const fixedMoving: T = { ...moving, grid: cleanTarget };

  const placed: T[] = [fixedMoving];
  for (const other of sortBlocksByGrid(others)) {
    const og = clampGrid(other.grid || { col: 1, row: 1, colSpan: 2, rowSpan: 1 });
    if (placed.some((p) => p.grid && gridsOverlap(og, p.grid))) {
      const slot = findFirstFreeGridSlot(
        placed,
        og.colSpan,
        og.rowSpan,
        undefined,
        og.col,
        og.row
      );
      placed.push({ ...other, grid: slot });
    } else {
      placed.push({ ...other, grid: og });
    }
  }
  return sortBlocksByGrid(placed);
};

export const compactBlocksSideBySide = <T extends GridPositionedBlock>(blocks: T[]): T[] => {
  const ordered = sortBlocksByGrid(blocks);
  const placed: T[] = [];
  for (const block of ordered) {
    const g = clampGrid(block.grid || { col: 1, row: 1, colSpan: 2, rowSpan: 1 });
    const slot = findFirstFreeGridSlot(placed, g.colSpan, g.rowSpan);
    placed.push({ ...block, grid: slot });
  }
  return sortBlocksByGrid(placed);
};
