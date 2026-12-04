// src/components/FamilyDiagram.tsx
import { getPersonById, getUnionsOf } from "@/lib/genealogie";
import PersonNode from "./PersonNode";

export default function FamilyDiagram({ focusId }: { focusId: string }) {
  const person = getPersonById(focusId);
  if (!person) return <div>Personne introuvable</div>;

  const father = person.pereId ? getPersonById(person.pereId) : null;
  const mother = person.mereId ? getPersonById(person.mereId) : null;

  const unions = getUnionsOf(person.id);
  const n = unions.length;

  // --- couleur des lignes et des points d'union ---
  const LINE = "#888780";

  // --- dimensions des noeuds (doivent matcher PersonNode) ---
  const nodeW = 260;
  const nodeH = 80;

  // --- couloirs des unions (une ligne par épouse/époux, à gauche du pivot) ---
  // L'union 1 utilise le couloir le plus proche du pivot,
  // les suivantes se décalent vers la gauche : les lignes ne se croisent jamais.
  const leftMargin = 40;
  const laneGap = 30;
  const innerLaneX = leftMargin + Math.max(0, n - 1) * laneGap;
  const laneX = (i: number) => leftMargin + (n - 1 - i) * laneGap;

  // --- colonnes : tronc des enfants, enfants, partenaires ---
  const trunkX = innerLaneX + 70; // point d'union + tronc des enfants
  const childX = trunkX + 40; // rectangles des enfants
  const partnerX = childX + 60; // rectangles des partenaires

  // --- pivot ---
  const focusX = innerLaneX + 60;
  const focusCenterX = focusX + nodeW / 2;

  // --- ascendance (parents + mariage), centrée sur le pivot ---
  const parentsY = 40;
  const parentsGapX = 60;
  const fatherX = focusCenterX - parentsGapX / 2 - nodeW;
  const motherX = focusCenterX + parentsGapX / 2;

  const fatherCenterX = fatherX + nodeW / 2;
  const motherCenterX = motherX + nodeW / 2;

  const parentsUnionY = parentsY + nodeH + 15;
  const focusY = parentsUnionY + 40;

  // --- descendance : un bloc par union, empilés verticalement ---
  const partnerGapY = 50; // espace avant chaque partenaire
  const childrenOffsetY = 30; // espace entre le partenaire et son 1er enfant
  const childGapY = nodeH + 20; // espace entre deux enfants

  let cursorY = focusY + nodeH + partnerGapY;

  const blocks = unions.map((u, i) => {
    const enfants = u.enfants ?? [];

    const partnerY = cursorY;
    const marriageY = partnerY + nodeH / 2;
    const childrenStartY = partnerY + nodeH + childrenOffsetY;

    const lastChildY =
      enfants.length > 0
        ? childrenStartY + (enfants.length - 1) * childGapY
        : null;

    const blockBottomY =
      lastChildY !== null ? lastChildY + nodeH : partnerY + nodeH;
    cursorY = blockBottomY + partnerGapY;

    // point de départ sur le bord gauche du pivot :
    // l'union 1 part le plus bas, les suivantes de plus en plus haut
    const startY = focusY + nodeH - ((i + 1) * nodeH) / (n + 1);

    return {
      u,
      i,
      enfants,
      partnerY,
      marriageY,
      childrenStartY,
      lastChildY,
      startY,
      lane: laneX(i),
    };
  });

  const contentBottomY = n > 0 ? cursorY - partnerGapY : focusY + nodeH;

  // --- zone réellement occupée par le dessin (viewBox) ---
  const padding = 20;

  const minX = Math.min(fatherX, n > 0 ? leftMargin : focusX) - padding;
  const minY = parentsY - padding;

  const maxX =
    Math.max(motherX + nodeW, focusX + nodeW, n > 0 ? partnerX + nodeW : 0) +
    padding;

  const viewW = maxX - minX;
  const viewH = contentBottomY + padding - minY;

  const partnerSexHint = person.sexe === "m" ? "f" : "m";

  return (
    <div
      style={{
        width: "100%",
        border: "1px solid #e5e7eb",
        borderRadius: 12,
      }}
    >
      <svg
        viewBox={`${minX} ${minY} ${viewW} ${viewH}`}
        preserveAspectRatio="xMidYMin meet"
        style={{
          width: "100%",
          maxWidth: viewW,
          height: "auto",
          display: "block",
          margin: "0 auto",
        }}
      >
        {/* ===== PARENTS (toujours visibles, même vides) ===== */}
        <PersonNode
          x={fatherX}
          y={parentsY}
          person={father}
          sexeHint="m"
          width={nodeW}
          height={nodeH}
        />
        <PersonNode
          x={motherX}
          y={parentsY}
          person={mother}
          sexeHint="f"
          width={nodeW}
          height={nodeH}
        />

        {/* ===== Mariage des parents + lien vers le pivot ===== */}
        <line
          x1={fatherCenterX}
          y1={parentsY + nodeH}
          x2={fatherCenterX}
          y2={parentsUnionY}
          stroke={LINE}
        />
        <line
          x1={motherCenterX}
          y1={parentsY + nodeH}
          x2={motherCenterX}
          y2={parentsUnionY}
          stroke={LINE}
        />
        <line
          x1={fatherCenterX}
          y1={parentsUnionY}
          x2={motherCenterX}
          y2={parentsUnionY}
          stroke={LINE}
        />
        <circle cx={focusCenterX} cy={parentsUnionY} r={4} fill={LINE} />
        <line
          x1={focusCenterX}
          y1={parentsUnionY}
          x2={focusCenterX}
          y2={focusY}
          stroke={LINE}
        />

        {/* ===== PERSONNE PIVOT ===== */}
        <PersonNode
          x={focusX}
          y={focusY}
          person={person}
          width={nodeW}
          height={nodeH}
          role="pivot"
        />

        {/* ===== UNIONS : chaque partenaire relié directement au rectangle du pivot ===== */}
        {blocks.map((b) => (
          <g key={b.i}>
            {/* Ligne propre à cette union : pivot -> couloir -> partenaire */}
            <polyline
              points={`${focusX},${b.startY} ${b.lane},${b.startY} ${b.lane},${b.marriageY} ${partnerX},${b.marriageY}`}
              fill="none"
              stroke={LINE}
            />

            {/* Point d'union du couple */}
            <circle cx={trunkX} cy={b.marriageY} r={4} fill={LINE} />

            {/* Partenaire (forme visible même si inconnu) */}
            <PersonNode
              x={partnerX}
              y={b.partnerY}
              person={b.u.partner ?? null}
              sexeHint={partnerSexHint}
              width={nodeW}
              height={nodeH}
              role="partenaire"
            />

            {/* Tronc des enfants, depuis le point d'union du couple */}
            {b.lastChildY !== null && (
              <line
                x1={trunkX}
                y1={b.marriageY}
                x2={trunkX}
                y2={b.lastChildY + nodeH / 2}
                stroke={LINE}
              />
            )}

            {/* Enfants raccordés au tronc */}
            {b.enfants.map((e, j) => {
              const childY = b.childrenStartY + j * childGapY;
              const childMidY = childY + nodeH / 2;

              return (
                <g key={e.id}>
                  <line
                    x1={trunkX}
                    y1={childMidY}
                    x2={childX}
                    y2={childMidY}
                    stroke={LINE}
                  />
                  <PersonNode
                    x={childX}
                    y={childY}
                    person={e}
                    width={nodeW}
                    height={nodeH}
                  />
                </g>
              );
            })}
          </g>
        ))}
      </svg>
    </div>
  );
}
