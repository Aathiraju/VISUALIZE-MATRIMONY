import { MatchProfileView } from "./match-profile-view";

// "View profile" from a Liked-you film card: the backend profile behind that film.
export default async function LikedProfilePage({ params }: { params: Promise<{ jobId: string }> }) {
  const { jobId } = await params;
  return <MatchProfileView jobId={jobId} />;
}
