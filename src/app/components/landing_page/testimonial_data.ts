export interface Testimonial {
  id: number;
  gridArea: string;
  name?: string;
  bio?: string;
  text?: string;
  image?: string;
  defaultHeight: number;
}

/**
 * Real customers' words only, published with their permission. The section stays
 * hidden while this is empty. Positions are box-1 to box-10 (see defaultRowSpans).
 */
export const testimonials: Testimonial[] = [];

// Column definitions: which boxes are in each column (in order from top to bottom)
const columns: Record<number, number[]> = {
  0: [1, 4, 7, 10],    // Left column
  1: [2, 5, 8],        // Middle column
  2: [3, 6, 9, 12],    // Right column
};

// Default row spans for each box (out of 10 rows total)
// Left column (1,4,7,10): 2+3+3+2 = 10
// Middle column (2,5,8): 3+4+3 = 10
// Right column (3,6,9,12): 2+3+3+2 = 10
export const defaultRowSpans: Record<number, number> = {
  1: 2, 2: 3, 3: 2,
  4: 3, 5: 4, 6: 3,
  7: 3, 8: 3, 9: 3,
  10: 2, 12: 2,
};

// Generate grid template areas based on row spans per column
export const generateGridAreas = (rowSpans: Record<number, number>): string => {
  const columnBoxes: string[][] = [[], [], []];

  for (let col = 0; col < 3; col++) {
    const boxesInCol = columns[col];
    let currentRow = 0;

    for (const boxId of boxesInCol) {
      const span = rowSpans[boxId] ?? defaultRowSpans[boxId];
      for (let i = 0; i < span && currentRow < 10; i++) {
        columnBoxes[col][currentRow] = `box-${boxId}`;
        currentRow++;
      }
    }

    // Fill remaining rows with last box if needed
    while (currentRow < 10) {
      columnBoxes[col][currentRow] = columnBoxes[col][currentRow - 1];
      currentRow++;
    }
  }

  // Build the grid template areas string
  const rows: string[] = [];
  for (let row = 0; row < 10; row++) {
    rows.push(`'${columnBoxes[0][row]} ${columnBoxes[1][row]} ${columnBoxes[2][row]}'`);
  }

  return rows.join('\n');
};
