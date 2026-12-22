export type FrameData = {
  id?: string;
  title: string; date: string; note: string;
  w: number; h: number; x: number; y: number; from: string; to: string; picture: string;
};

type FrameContent = Pick<FrameData, "title" | "date" | "note" | "picture"> & {
  portrait: boolean;
};

export const GAP = 900; // distance between frames on the z axis

function memory(
  title: string,
  picture: string,
  note: string,
  date = "MEMORY",
  portrait = false,
): FrameContent {
  return {
    title,
    date,
    note,
    picture: `/memories/${picture}`,
    portrait,
  };
}

const contents: FrameContent[] = [
  {
    title: "A Family Man",
    date: "FAMILY",
    note: "A steady presence and a source of strength for his family.",
    picture: "/memories/family-man-card.jpg",
    portrait: false,
  },
  {
    title: "A Devoted Husband",
    date: "PARTNERSHIP",
    note: "A partner through every season of life.",
    picture: "/memories/husband.JPG",
    portrait: true,
  },
  {
    title: "A Life of Praise & Prayer",
    date: "MINISTRY",
    note: "Serving and guiding his community with faith.",
    picture: "/memories/pastor.jpg",
    portrait: false,
  },
  {
    title: "A Passionate Sportsman",
    date: "SPORT",
    note: "Bringing energy, commitment, and spirit to the game.",
    picture: "/memories/sportsman.jpg",
    portrait: false,
  },
  {
    title: "A Playful Father",
    date: "FAMILY",
    note: "Sharing laughter, fun, and precious moments with his family.",
    picture: "/memories/A fun father.jpg",
    portrait: true,
  },
  {
    title: "Wing Commander",
    date: "SERVICE",
    note: "Honoring his dedication and service as a soldier.",
    picture: "/memories/solider.jpg",
    portrait: true,
  },
  memory("CSO", "CSO.jpg.jpeg", "A dignified portrait that reflects a lifetime of purpose."),
  memory("The Distinguished Gentleman", "M1.jpg.jpeg", "A confident presence, carrying himself with quiet elegance.", "LEADERSHIP", true),
  memory("Leadership with Grace", "M2.jpg.jpeg", "A portrait of purpose, confidence, and enduring leadership.", "LEADERSHIP", true),
  memory("A Life Rooted in Faith", "M3.jpg.jpeg", "A praise-and-prayer-filled life, grounded in faith and service.", "FAITH"),
  memory("A Legacy of Service", "M4.jpg.jpeg", "Honored for the wisdom and example he shares with others.", "HONOR", true),
  memory("Grace, Strength & Wisdom", "M5.jpg.jpeg", "A gracious spirit reflected in every season of life.", "GRACE", true),
  memory("Father", "Father.jpg", "A father's love shines brightest among the family he cherishes.", "FAMILY"),
];

const positions = [
  { x: -300, y: -20 },
  { x: 200, y: 50 },
  { x: -180, y: 70 },
  { x: 0, y: 0 },
  { x: 250, y: -30 },
  { x: -240, y: 20 },
  { x: 170, y: -45 },
  { x: -120, y: 35 },
  { x: 280, y: 45 },
  { x: -260, y: -35 },
  { x: 80, y: 65 },
  { x: -30, y: -55 },
];

const colors = [
  { from: "#2a2d3a", to: "#1b1d27" },
  { from: "#33302a", to: "#1d1c1a" },
  { from: "#35292f", to: "#1d1a1e" },
  { from: "#3a3226", to: "#1f1b15" },
  { from: "#30362f", to: "#1b211c" },
  { from: "#30362b", to: "#1a1d18" },
  { from: "#2d303a", to: "#1a1c24" },
  { from: "#34302d", to: "#201b18" },
];

export function buildFrameFromPhoto(
  input: {
    id?: string;
    title: string;
    category: string;
    note: string;
    picture: string;
    isPortrait: boolean;
  },
  index: number,
): FrameData {
  return {
    id: input.id,
    title: input.title,
    date: input.category,
    note: input.note,
    picture: input.picture,
    w: input.isPortrait ? 260 : 340,
    h: input.isPortrait ? 340 : 255,
    ...positions[index % positions.length],
    ...colors[index % colors.length],
  };
}

export const frames: FrameData[] = contents.map(({ portrait, ...content }, index) =>
  buildFrameFromPhoto(
    {
      title: content.title,
      category: content.date,
      note: content.note,
      picture: content.picture,
      isPortrait: portrait,
    },
    index,
  ),
);
