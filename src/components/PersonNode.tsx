// src/components/PersonNode.tsx
import Link from "next/link";
import { Person } from "@/lib/genealogie";

// Rôle de la personne dans le diagramme : décide des couleurs.
// La forme, elle, dépend toujours du sexe : rectangle = homme, ellipse = femme.
export type PersonRole = "pivot" | "partenaire" | "famille";

const COULEURS: Record<
  PersonRole,
  { fond: string; bordure: string; texte: string; texteSecondaire: string }
> = {
  // personne choisie
  pivot: {
    fond: "#EEEDFE",
    bordure: "#534AB7",
    texte: "#3C3489",
    texteSecondaire: "#534AB7",
  },
  // épouse / époux
  partenaire: {
    fond: "#E1F5EE",
    bordure: "#0F6E56",
    texte: "#085041",
    texteSecondaire: "#0F6E56",
  },
  // parents, enfants et autres
  famille: {
    fond: "#F1EFE8",
    bordure: "#5F5E5A",
    texte: "#444441",
    texteSecondaire: "#5F5E5A",
  },
};

// couleur du contour des personnes de la chaîne (schéma de parenté)
const COULEUR_CHAINE = "#E8590C";

type Props = {
  x: number;
  y: number;
  person?: Person | null;
  sexeHint?: "m" | "f";
  width?: number;
  height?: number;
  role?: PersonRole;
  // true = la personne fait partie de la chaîne du lien de parenté
  surligne?: boolean;
};

export default function PersonNode({
  x,
  y,
  person,
  sexeHint,
  width = 260,
  height = 80,
  role = "famille",
  surligne = false,
}: Props) {
  const sexe = person?.sexe ?? sexeHint ?? "m";
  const c = COULEURS[role];

  const nom = (person?.nom ?? "").trim();
  const pere = (person?.nomPere ?? "").trim();
  const gp = (person?.nomGrandPere ?? "").trim();
  const clan = (person?.clan ?? "").trim();

  const topLine = [nom, pere, gp].filter((s) => s.length > 0).join("   ");
  const showTop = topLine.length > 0;
  const showClan = clan.length > 0;

  // personne inconnue (ex. parent absent du fichier) : bordure en pointillés
  const inconnu = !person;
  const dash = inconnu ? "6 4" : undefined;
  const bordure = surligne ? COULEUR_CHAINE : c.bordure;
  const epaisseur = surligne ? 4 : 1;

  const textes = (
    <>
      {showTop && (
        <text
          x={x + width / 2}
          y={y + 30}
          textAnchor="middle"
          fill={c.texte}
          fontWeight={500}
        >
          {topLine}
        </text>
      )}
      {showClan && (
        <text
          x={x + width / 2}
          y={y + 58}
          fontSize="12"
          textAnchor="middle"
          fill={c.texteSecondaire}
        >
          {clan}
        </text>
      )}
    </>
  );

  // forme : rectangle = homme, ellipse = femme
  const forme =
    sexe === "m" ? (
      <rect
        x={x}
        y={y}
        width={width}
        height={height}
        rx={8}
        fill={c.fond}
        stroke={bordure}
        strokeDasharray={dash}
        strokeWidth={epaisseur}
      />
    ) : (
      <ellipse
        cx={x + width / 2}
        cy={y + height / 2}
        rx={width / 2}
        ry={height / 2}
        fill={c.fond}
        stroke={bordure}
        strokeDasharray={dash}
        strokeWidth={epaisseur}
      />
    );

  // personne inconnue : simple dessin, pas de lien
  if (!person) {
    return (
      <g>
        {forme}
        {textes}
      </g>
    );
  }

  // personne connue : toucher le dessin ouvre sa page
  return (
    <Link
      href={`/personne/${encodeURIComponent(person.id)}`}
      aria-label={`Voir la fiche de ${topLine || person.nom}`}
      style={{ cursor: "pointer" }}
    >
      {forme}
      {textes}
    </Link>
  );
}
