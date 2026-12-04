// src/app/personne/[id]/page.tsx
// Page serveur : la fiche est calculée sur le serveur,
// seul le schéma (déjà dessiné) est envoyé au navigateur.
import Link from "next/link";
import FamilyDiagram from "@/components/FamilyDiagram";
import { getPersonById } from "@/lib/genealogie";

export default async function PersonSchemaPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const idUrl = decodeURIComponent(id ?? "").trim();

  const person = idUrl ? getPersonById(idUrl) : undefined;

  return (
    <main className="p-6 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Schéma</h1>
        <Link className="underline" href="/personne">
          ← Retour
        </Link>
      </div>

      {!idUrl ? (
        <div className="text-red-600">Paramètre [id] non reçu.</div>
      ) : !person ? (
        <div className="text-red-600">
          Personne introuvable pour cet ID ({idUrl}). Vérifie que l’ID
          correspond bien à un ID du fichier personnes.json.
        </div>
      ) : (
        // on passe l'id réel du fichier (et non celui de l'adresse)
        <FamilyDiagram focusId={person.id} />
      )}
    </main>
  );
}
