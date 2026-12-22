import Timeline from "@/components/Timeline";
import { fetchCelebrantPhotos } from "@/lib/supabase-content";

export default async function TimelinePage() {
  const { frames } = await fetchCelebrantPhotos();
  return <Timeline initialFrames={frames} />;
}
