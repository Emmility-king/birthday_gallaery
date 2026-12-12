export type FrameData = {
  title: string; date: string; note: string;
  w: number; h: number; x: number; y: number; from: string; to: string; picture: string;
};

export const GAP = 900; // distance between frames on the z axis

export const frames: FrameData[] = [
  { title: "A Family Man", date: "FAMILY", note: "A steady presence and a source of strength for his family.", w: 340, h: 255, x: -300, y: -20, from: "#2a2d3a", to: "#1b1d27", picture: "/memories/family-man-card.jpg" },
  { title: "A Devoted Husband", date: "PARTNERSHIP", note: "A partner through every season of life.", w: 260, h: 340, x: 200, y: 50, from: "#33302a", to: "#1d1c1a", picture: "/memories/husband.JPG" },
  { title: "A Faithful Pastor", date: "MINISTRY", note: "Serving and guiding his community with faith.", w: 340, h: 255, x: -180, y: 70, from: "#35292f", to: "#1d1a1e", picture: "/memories/pastor.jpg" },
  { title: "A Passionate Sportsman", date: "SPORT", note: "Bringing energy, commitment, and spirit to the game.", w: 340, h: 255, x: 0, y: 0, from: "#3a3226", to: "#1f1b15", picture: "/memories/sportsman.jpg" },
  { title: "A Playful Father", date: "FAMILY", note: "Sharing laughter, fun, and precious moments with his family.", w: 260, h: 340, x: 250, y: -30, from: "#30362f", to: "#1b211c", picture: "/memories/A fun father.jpg" },
  { title: "A Proud Soldier", date: "SERVICE", note: "Honoring his dedication and service as a soldier.", w: 260, h: 340, x: -240, y: 20, from: "#30362b", to: "#1a1d18", picture: "/memories/solider.jpg" },
];
