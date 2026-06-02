import GameRoom from "../../../components/GameRoom";

type GamePageProps = {
  params: Promise<{ code: string }>;
};

export default async function GamePage({ params }: GamePageProps) {
  const { code } = await params;
  return <GameRoom code={code} />;
}
