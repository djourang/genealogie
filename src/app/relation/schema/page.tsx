// src/app/relation/schema/page.tsx
// Page serveur : les données sont lues sur le serveur,
// seul le schéma (déjà dessiné) est envoyé au navigateur.
import Container from "@/components/site/Container";
import { Card, LinkButton } from "@/components/ui/ui";
import { getPersonById, formatNomComplet } from "@/lib/genealogie";
import RelationPivotDiagram from "@/components/RelationPivotDiagram";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

function readParam(value: string | string[] | undefined) {
  const v = Array.isArray(value) ? value[0] : value;
  return (v ?? "").trim();
}

export default async function SchemaPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const sp = await searchParams;

  const aId = readParam(sp.aId);
  const bId = readParam(sp.bId);

  const personA = aId ? getPersonById(aId) : null;
  const personB = bId ? getPersonById(bId) : null;

  let content: React.ReactNode;

  if (!aId || !bId) {
    // 1) Paramètres manquants
    content = (
      <Card className="max-w-3xl mx-auto p-4">
        <div className="text-sm text-red-600">
          Deux personnes valides sont requises (paramètres <code>aId</code> et{" "}
          <code>bId</code> dans l’URL).
        </div>
      </Card>
    );
  } else if (!personA || !personB) {
    // 2) Personne introuvable
    content = (
      <Card className="max-w-3xl mx-auto p-4">
        <div className="text-sm text-red-600">
          Personne introuvable pour ces identifiants.
        </div>
      </Card>
    );
  } else {
    // 3) Vue unique : schéma pivot
    content = (
      <Card className="max-w-5xl mx-auto p-4 space-y-4">
        <div className="text-sm text-gray-700">
          Lien de parenté entre{" "}
          <span className="font-semibold">{formatNomComplet(personA)}</span> et{" "}
          <span className="font-semibold">{formatNomComplet(personB)}</span>.
        </div>

        <RelationPivotDiagram aId={aId} bId={bId} />
      </Card>
    );
  }

  return (
    <main className="py-10">
      <Container>
        <div className="space-y-6">
          <div className="flex items-center justify-between gap-3">
            <h1 className="text-2xl font-bold">Schéma du lien de parenté</h1>
            <LinkButton href="/relation">← Retour</LinkButton>
          </div>

          {content}
        </div>
      </Container>
    </main>
  );
}
