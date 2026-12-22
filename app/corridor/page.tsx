import Corridor from "@/components/Corridor";
import { fetchCelebrantPhotos } from "@/lib/supabase-content";

export default async function CorridorPage() {
  const { frames } = await fetchCelebrantPhotos();
  return (
    <main>
      <Corridor initialFrames={frames} />
    </main>
  );
}
