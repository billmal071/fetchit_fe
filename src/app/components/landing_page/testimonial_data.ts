export interface Testimonial {
  id: number;
  gridArea: string;
  name?: string;
  bio?: string;
  text?: string;
  image?: string;
  defaultHeight: number;
}

export const testimonials: Testimonial[] = [
  {
    id: 1,
    gridArea: "box-1",
    defaultHeight: 200,
  },
  {
    id: 2,
    gridArea: "box-2",
    name: "Sarah Okeke",
    bio: "Boutique Owner (User)",
    text: "Fetchit has saved me so much time. I run a boutique and barely have time to go to the market, so using a personal shopper through Fetchit has been a game changer. They get exactly what I request, no drama, no delay. I honestly can't function without it anymore.",
    image: "/Profile.svg",
    defaultHeight: 400,
  },
  {
    id: 3,
    gridArea: "box-3",
    defaultHeight: 200,
  },
  {
    id: 4,
    gridArea: "box-4",
    name: "Linda Martins",
    bio: "Working mom (User)",
    text: "I used Fetchit to get home essentials and hire a cleaner, and I was shocked at how smooth everything was. The handyman arrived on time, completed the job neatly, and the updates on the app kept me relaxed. This app feels like having a personal assistant.",
    image: "/Profile1.svg",
    defaultHeight: 400,
  },
  {
    id: 5,
    gridArea: "box-5",
    name: "Chidi Uche",
    bio: "Student (User)",
    text: "Fetchit has genuinely transformed the way I run my business. Managing a boutique means my day is packed from morning till night — between customers, inventory, and online orders, I barely have time to breathe, let alone visit the market. Using a personal shopper on Fetchit has been a complete game changer for me.They understand exactly what I need, pick quality items, and deliver everything right on time no stress, no drama, no back-and-forth. It feels like having a reliable assistant who just gets me Honestly, Fetchit has saved me hours every week and helped me stay more focused on my customers. At this point, I don't think I can function without it anymore.",
    image: "/Profile2.svg",
    defaultHeight: 600,
  },
  {
    id: 6,
    gridArea: "box-6",
    name: "Ruth Adewale",
    bio: "Personal Shopper",
    text: "I've been a shopper with Fetchit for months, and it's been an amazing experience. I get steady requests, good earnings, and the platform protects both me and the customers. It feels great working with a system that values its partners.",
    image: "/Profile3.svg",
    defaultHeight: 400,
  },
  {
    id: 7,
    gridArea: "box-7",
    name: "Emeka Johnson",
    bio: "Electrician (Handyman Partner)",
    text: "Joining Fetchit increased my income and connected me to real clients who need my services. The app makes everything organized — from job notifications to payments. It has truly helped me grow my business professionally.",
    image: "/Profile4.svg",
    defaultHeight: 400,
  },
  {
    id: 8,
    gridArea: "box-8",
    name: "Ibrahim Musa",
    bio: "Delivery Rider",
    text: "Before Fetchit, I struggled with consistent work. Now I deliver items every day and get paid on time. The routes are clear, the customers are friendly, and the team is very supportive. Fetchit really changed my hustle for the better",
    image: "/Profile5.svg",
    defaultHeight: 400,
  },
  {
    id: 9,
    gridArea: "box-9",
    name: "Daniel Nwosu",
    bio: "Technical Support Specialist (User)",
    text: "What I love most about Fetchit is the reliability. Whether I need someone to fix something at home or run errands, the experience is always consistent. Zero stress, fair pricing, and great customer support. Highly recommend.",
    image: "/Profile6.svg",
    defaultHeight: 400,
  },
  {
    id: 10,
    gridArea: "box-10",
    defaultHeight: 200,
  },
  {
    id: 12,
    gridArea: "box-12",
    defaultHeight: 200,
  },
];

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
