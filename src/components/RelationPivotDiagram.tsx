// src/components/RelationPivotDiagram.tsx
import { getAllPersons, resolvePersonId, type Person } from "@/lib/genealogie";
import PersonNode from "./PersonNode";

/* -------------------------------------------------------
   SCHÉMA DU LIEN DE PARENTÉ (ancêtre commun + une branche par personne)
   Gère les demi-frères/sœurs : chaque branche a SON propre conjoint.
------------------------------------------------------- */

type KinSchema = {
  apex: Person; // ancêtre commun le plus proche
  brancheA: Person[]; // de l'enfant de l'apex jusqu'à A (vide si A est l'apex)
  brancheB: Person[]; // de l'enfant de l'apex jusqu'à B (vide si B est l'apex)
  conjointA: Person | null; // l'autre parent au sommet de la branche A
  conjointB: Person | null; // l'autre parent au sommet de la branche B
  memeCouple: boolean; // true = un seul couple au sommet ; false = demi-frères/sœurs
  libelle: string | null;
};

const parIdExact = new Map(getAllPersons().map((p) => [p.id, p]));

/** Tous les ancêtres d'une personne, avec le chemin le plus court [ancêtre, ..., personne] */
function ancetresAvecChemin(id: string): Map<string, string[]> {
  const res = new Map<string, string[]>();
  const queue: string[][] = [[id]];
  while (queue.length) {
    const chemin = queue.shift()!;
    const cur = chemin[0];
    if (res.has(cur)) continue;
    const p = parIdExact.get(cur);
    if (!p) continue;
    res.set(cur, chemin);
    if (p.pereId) queue.push([p.pereId, ...chemin]);
    if (p.mereId) queue.push([p.mereId, ...chemin]);
  }
  return res;
}

function buildKinSchema(fromId: string, toId: string): KinSchema | null {
  const a = resolvePersonId(fromId?.trim());
  const b = resolvePersonId(toId?.trim());
  if (!a || !b || a === b) return null;

  const ancA = ancetresAvecChemin(a);
  const ancB = ancetresAvecChemin(b);

  // Ancêtre commun le plus proche (à distance égale, on préfère le père)
  let best: { id: string; ca: string[]; cb: string[] } | null = null;
  for (const [id, ca] of ancA) {
    const cb = ancB.get(id);
    if (!cb) continue;
    const d = ca.length + cb.length;
    const bestD = best ? best.ca.length + best.cb.length : Infinity;
    const estHomme = parIdExact.get(id)?.sexe === "m";
    if (d < bestD || (d === bestD && estHomme)) best = { id, ca, cb };
  }
  if (!best) return null;

  const apex = parIdExact.get(best.id)!;
  const toPersons = (ids: string[]) =>
    ids.map((i) => parIdExact.get(i)).filter((p): p is Person => !!p);
  const brancheA = toPersons(best.ca.slice(1));
  const brancheB = toPersons(best.cb.slice(1));

  // Le conjoint est l'AUTRE parent de l'enfant de l'apex, calculé pour CHAQUE branche
  const conjointIdDe = (branche: Person[]): string | null | undefined => {
    const enfant = branche[0];
    if (!enfant) return undefined; // pas de branche (lien direct)
    return (apex.sexe === "m" ? enfant.mereId : enfant.pereId) ?? null;
  };
  const idA = conjointIdDe(brancheA);
  const idB = conjointIdDe(brancheB);

  const memeCouple = idA === undefined || idB === undefined || idA === idB;
  const getP = (i?: string | null) => (i ? (parIdExact.get(i) ?? null) : null);

  let libelle: string | null = null;
  if (brancheA.length === 1 && brancheB.length === 1) {
    libelle = memeCouple
      ? "frères et sœurs (même père et même mère)"
      : apex.sexe === "m"
        ? "demi-frères/sœurs de père"
        : "demi-frères/sœurs de mère";
  }

  return {
    apex,
    brancheA,
    brancheB,
    conjointA: getP(idA),
    conjointB: getP(idB),
    memeCouple,
    libelle,
  };
}

/* -------------------------------------------------------
   AFFICHAGE
   - Couple : un CADRE arrondi entoure les deux époux ; les enfants
     descendent du point situé au bas du cadre.
   - Fratrie : barre AU-DESSUS des enfants, alimentée par le point du
     cadre de leurs parents. Un frère et une sœur ne sont jamais encadrés
     ensemble, donc aucune confusion possible avec un couple.
   - Chaque personne descend du mariage de SON père et de SA mère ;
     on ne remonte pas au-dessus de l'ancêtre commun.
------------------------------------------------------- */

const W = 260; // largeur d'un noeud (doit matcher PersonNode)
const H = 80; // hauteur d'un noeud
const GAP = 60; // espace horizontal entre deux noeuds
const ROW = 90; // espace vertical entre deux générations
const PAS = W + GAP;
const CADRE_FOND = "#f1f5f9"; // fond du cadre couple
const CADRE_BORD = "#64748b"; // bord du cadre couple
const CADRE_PAD = 12; // marge entre le cadre et les personnes

type Noeud = {
  x: number;
  y: number;
  person: Person | null;
  sexeHint?: "m" | "f";
};
type Ligne = { x1: number; y1: number; x2: number; y2: number };
type Cadre = { x: number; y: number; w: number; h: number };

export default function RelationPivotDiagram({
  aId,
  bId,
}: {
  aId: string;
  bId: string;
}) {
  const s = buildKinSchema(aId, bId);
  if (!s) {
    return (
      <div className="text-red-600">
        Aucun lien trouvé entre ces deux personnes.
      </div>
    );
  }

  // Personnes de la chaîne : A, B, toutes les personnes entre eux et l'ancêtre commun
  // (leur contour est surligné en couleur)
  const chaine = new Set<string>([
    s.apex.id,
    ...s.brancheA.map((p) => p.id),
    ...s.brancheB.map((p) => p.id),
  ]);

  const noeuds: Noeud[] = [];
  const lignes: Ligne[] = [];
  const points: Array<[number, number]> = [];
  const cadres: Cadre[] = [];
  const autreSexe = (p: Person | null): "m" | "f" =>
    p?.sexe === "m" ? "f" : "m";

  /**
   * Couple : cadre arrondi autour des deux noeuds (xg à gauche, xd à droite).
   * Si une personne appartient à DEUX couples (ex. MOURSAL avec 2 épouses),
   * chaque cadre s'arrête au milieu de cette personne, derrière sa case :
   * on voit deux cadres distincts qui se rejoignent sous elle.
   *   coupeG = le cadre commence au milieu du noeud de gauche
   *   coupeD = le cadre s'arrête au milieu du noeud de droite
   * Renvoie le point au bas du cadre d'où descendent les enfants.
   */
  const mariage = (
    xg: number,
    xd: number,
    y: number,
    { coupeG = false, coupeD = false } = {},
  ): [number, number] => {
    const gauche = coupeG ? xg + W / 2 + 6 : xg - CADRE_PAD;
    const droite = coupeD ? xd + W / 2 - 6 : xd + W + CADRE_PAD;
    cadres.push({
      x: gauche,
      y: y - CADRE_PAD,
      w: droite - gauche,
      h: H + 2 * CADRE_PAD,
    });
    const p: [number, number] = [(xg + xd + W) / 2, y + H + CADRE_PAD];
    points.push(p);
    return p;
  };

  /**
   * Déroule une branche : la 1re personne est déjà placée (centrée en cx, ligne y).
   * Pour chaque génération suivante : on place l'autre parent à côté (vers l'extérieur),
   * on trace leur mariage, puis l'enfant descend du point du mariage.
   */
  const derouler = (
    branche: Person[],
    cx: number,
    y: number,
    cote: "g" | "d",
  ) => {
    for (let i = 1; i < branche.length; i++) {
      const parent = branche[i - 1];
      const enfant = branche[i];
      const conjointId = parent.sexe === "m" ? enfant.mereId : enfant.pereId;
      const conjoint = conjointId ? (parIdExact.get(conjointId) ?? null) : null;

      const xParent = cx - W / 2;
      const xConjoint = cote === "g" ? xParent - PAS : xParent + PAS;
      noeuds.push({
        x: xConjoint,
        y,
        person: conjoint,
        sexeHint: autreSexe(parent),
      });

      const [dx, dy] =
        cote === "g"
          ? mariage(xConjoint, xParent, y)
          : mariage(xParent, xConjoint, y);

      y = y + H + ROW;
      cx = dx;
      lignes.push({ x1: dx, y1: dy, x2: dx, y2: y });
      noeuds.push({ x: cx - W / 2, y, person: enfant });
    }
  };

  /** Place la 1re personne d'une branche sous un point de mariage, puis déroule. */
  const brancheSousPoint = (
    branche: Person[],
    px: number,
    py: number,
    cote: "g" | "d",
  ) => {
    if (!branche.length) return;
    const y = py + ROW;
    lignes.push({ x1: px, y1: py, x2: px, y2: y });
    noeuds.push({ x: px - W / 2, y, person: branche[0] });
    derouler(branche, px, y, cote);
  };

  const y0 = 0; // ancêtre commun + conjoint(s)
  const yEnfants = y0 + H + ROW;

  if (s.memeCouple) {
    // ===== Un seul couple : ancêtre ⚭ conjoint =====
    const conjoint = s.conjointA ?? s.conjointB;
    noeuds.push({ x: 0, y: y0, person: s.apex });
    noeuds.push({
      x: PAS,
      y: y0,
      person: conjoint,
      sexeHint: autreSexe(s.apex),
    });
    const [dx, dy] = mariage(0, PAS, y0);

    if (s.brancheA.length && s.brancheB.length) {
      // Fratrie : barre noire AU-DESSUS des enfants (pas de point)
      const cxA = dx - PAS / 2;
      const cxB = dx + PAS / 2;
      const barreY = yEnfants - 30;
      lignes.push(
        { x1: dx, y1: dy, x2: dx, y2: barreY },
        { x1: cxA, y1: barreY, x2: cxB, y2: barreY },
        { x1: cxA, y1: barreY, x2: cxA, y2: yEnfants },
        { x1: cxB, y1: barreY, x2: cxB, y2: yEnfants },
      );
      noeuds.push({ x: cxA - W / 2, y: yEnfants, person: s.brancheA[0] });
      noeuds.push({ x: cxB - W / 2, y: yEnfants, person: s.brancheB[0] });
      derouler(s.brancheA, cxA, yEnfants, "g");
      derouler(s.brancheB, cxB, yEnfants, "d");
    } else {
      // Lien direct (ex. grand-père -> petit-fils)
      brancheSousPoint(
        s.brancheA.length ? s.brancheA : s.brancheB,
        dx,
        dy,
        "d",
      );
    }
  } else {
    // ===== Demi-frères/sœurs : conjointA ⚭ ancêtre ⚭ conjointB =====
    // Deux cadres séparés qui se rejoignent sous l'ancêtre commun.
    const xA = 0;
    const xApex = PAS;
    const xB = 2 * PAS;
    noeuds.push({
      x: xA,
      y: y0,
      person: s.conjointA,
      sexeHint: autreSexe(s.apex),
    });
    noeuds.push({ x: xApex, y: y0, person: s.apex });
    noeuds.push({
      x: xB,
      y: y0,
      person: s.conjointB,
      sexeHint: autreSexe(s.apex),
    });

    const [ax, ay] = mariage(xA, xApex, y0, { coupeD: true });
    const [bx, by] = mariage(xApex, xB, y0, { coupeG: true });
    brancheSousPoint(s.brancheA, ax, ay, "g");
    brancheSousPoint(s.brancheB, bx, by, "d");
  }

  // ===== Zone occupée (viewBox) =====
  const pad = 20;
  const minX =
    Math.min(...noeuds.map((n) => n.x), ...cadres.map((c) => c.x)) - pad;
  const maxX =
    Math.max(...noeuds.map((n) => n.x + W), ...cadres.map((c) => c.x + c.w)) +
    pad;
  const minY = Math.min(y0, ...cadres.map((c) => c.y)) - pad;
  const maxY = Math.max(...noeuds.map((n) => n.y + H)) + pad;
  const viewW = maxX - minX;
  const viewH = maxY - minY;

  return (
    <div className="w-full border rounded-xl bg-white">
      {s.libelle && (
        <p className="px-4 pt-3 text-sm">
          Ce sont des <strong>{s.libelle}</strong>.
        </p>
      )}

      <svg
        viewBox={`${minX} ${minY} ${viewW} ${viewH}`}
        preserveAspectRatio="xMidYMin meet"
        className="block mx-auto"
        style={{ width: "100%", maxWidth: viewW, height: "auto" }}
      >
        {/* Cadres des couples (dessinés en premier, en arrière-plan) */}
        {cadres.map((c, i) => (
          <rect
            key={`c${i}`}
            x={c.x}
            y={c.y}
            width={c.w}
            height={c.h}
            rx={16}
            fill={CADRE_FOND}
            fillOpacity={0.6}
            stroke={CADRE_BORD}
            strokeWidth={1.5}
          />
        ))}
        {lignes.map((l, i) => (
          <line
            key={`l${i}`}
            x1={l.x1}
            y1={l.y1}
            x2={l.x2}
            y2={l.y2}
            stroke="black"
            strokeWidth={1.5}
          />
        ))}
        {points.map(([cx, cy], i) => (
          <circle key={`p${i}`} cx={cx} cy={cy} r={4} fill="black" />
        ))}
        {noeuds.map((n, i) => (
          <PersonNode
            key={`n${i}`}
            x={n.x}
            y={n.y}
            person={n.person}
            sexeHint={n.sexeHint}
            width={W}
            height={H}
            surligne={!!n.person && chaine.has(n.person.id)}
          />
        ))}
      </svg>

      {/* ===== Légende ===== */}
      <div className="flex flex-wrap gap-6 px-4 pb-3 text-sm">
        <span className="flex items-center gap-2">
          <svg width="44" height="18">
            <rect
              x="1"
              y="1"
              width="42"
              height="14"
              rx="5"
              fill={CADRE_FOND}
              stroke={CADRE_BORD}
              strokeWidth="1.5"
            />
            <circle cx="22" cy="15" r="3" fill="black" />
          </svg>
          Couple (mariage)
        </span>
        <span className="flex items-center gap-2">
          <svg width="44" height="16">
            <line
              x1="2"
              y1="4"
              x2="42"
              y2="4"
              stroke="black"
              strokeWidth="1.5"
            />
            <line
              x1="2"
              y1="4"
              x2="2"
              y2="15"
              stroke="black"
              strokeWidth="1.5"
            />
            <line
              x1="42"
              y1="4"
              x2="42"
              y2="15"
              stroke="black"
              strokeWidth="1.5"
            />
          </svg>
          Frères et sœurs (mêmes parents)
        </span>
        <span className="flex items-center gap-2">
          <svg width="20" height="16">
            <line
              x1="10"
              y1="0"
              x2="10"
              y2="16"
              stroke="black"
              strokeWidth="1.5"
            />
          </svg>
          Filiation (parent → enfant)
        </span>
      </div>
    </div>
  );
}
