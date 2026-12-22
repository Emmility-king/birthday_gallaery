import LettersWall from "@/components/LettersWall";
import { fetchBirthdayLetters } from "@/lib/supabase-content";

export default async function LetterPage() {
  const { featured, wishes } = await fetchBirthdayLetters();
  return <LettersWall featured={featured} initialWishes={wishes} />;
}
