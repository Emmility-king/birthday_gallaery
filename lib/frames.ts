export type FrameData = {
  title: string; date: string; note: string;
  w: number; h: number; x: number; y: number; from: string; to: string; picture: string;
};

export const GAP = 900; // distance between frames on the z axis

export const frames: FrameData[] = [
  { title: "Candlelight Sparkler", date: "01 · 2018", note: "The first night we stayed up past the last train.", w: 340, h: 240, x: -300, y: -20, from: "#2a2d3a", to: "#1b1d27", picture: "/memories/candlelight.jpg" },
  { title: "Lanterns in Kyoto", date: "03 · 2023", note: "Paper light along the river in Gion.", w: 260, h: 330, x: 200, y: 50, from: "#33302a", to: "#1d1c1a", picture: "/memories/kyoto.jpg" },
  { title: "Peonies in Bloom", date: "05 · 2019", note: "A market stall, an armful of pink.", w: 320, h: 230, x: -180, y: 70, from: "#35292f", to: "#1d1a1e", picture: "/memories/peonies.jpg" },
  { title: "Candlelit Dinner", date: "12 · 2020", note: "Home cooking in our first small kitchen.", w: 280, h: 340, x: 260, y: -40, from: "#2d2f3a", to: "#191b24", picture: "/memories/dinner.jpg" },
  { title: "Harbour at Dusk", date: "07 · 2021", note: "Ferry lights coming on across the bay.", w: 360, h: 240, x: -260, y: 30, from: "#23303a", to: "#161d25", picture: "/memories/harbour.jpg" },
  { title: "Winter Window", date: "01 · 2022", note: "Snow, tea, and a book we never finished.", w: 270, h: 330, x: 160, y: -30, from: "#2b2f38", to: "#181b22", picture: "/memories/winter.jpg" },
  { title: "Twilight Over Amalfi", date: "02 · 2024", note: "The last light on the terraces.", w: 330, h: 250, x: 0, y: 0, from: "#3a3226", to: "#1f1b15", picture: "/memories/amalfi.jpg" },
  { title: "Sunday at the Museum", date: "09 · 2018", note: "We missed the train home and stayed to watch the paintings.", w: 350, h: 220, x: -220, y: -50, from: "#302c36", to: "#1c1b22", picture: "/memories/museum.jpg" },
  { title: "Rain on Montmartre", date: "10 · 2019", note: "One small umbrella and every blue hour in Paris.", w: 260, h: 340, x: 230, y: 40, from: "#27313c", to: "#171c24", picture: "/memories/rain.jpg" },
  { title: "The Blue Swimming Pool", date: "06 · 2021", note: "Long afternoons and the scent of sunscreen.", w: 310, h: 250, x: -160, y: 60, from: "#243945", to: "#18232a", picture: "/memories/pool.jpg" },
  { title: "Kitchen After Midnight", date: "11 · 2022", note: "Dessert on the counter and music in the dark.", w: 280, h: 320, x: 190, y: -20, from: "#37302b", to: "#211e1b", picture: "/memories/kitchen.jpg" },
  { title: "Wildflowers by the Road", date: "08 · 2023", note: "A pocket full of stems from the drive north.", w: 340, h: 230, x: -260, y: 20, from: "#30362b", to: "#1a1d18", picture: "/memories/wildflowers.jpg" },
  { title: "The Garden at Dawn", date: "04 · 2024", note: "Coffee before the city woke and the birds began.", w: 250, h: 340, x: 210, y: 30, from: "#30362f", to: "#1b211c", picture: "/memories/garden.jpg" },
  { title: "Last Train Home", date: "12 · 2024", note: "Sleepless, smiling, with the whole week still ahead.", w: 330, h: 260, x: 0, y: -10, from: "#322d3a", to: "#1d1a22", picture: "/memories/train.jpg" },
];
