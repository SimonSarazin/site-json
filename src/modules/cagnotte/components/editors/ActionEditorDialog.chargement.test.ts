import { describe, expect, it } from "vitest";
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

/**
 * La modale d'action, montée par l'AAC, la cagnotte et compact, ne tire pas le module comment en
 * statique : le fil n'arrive que par l'import différé de la section « Commentaires ». Graphe des
 * imports statiques lu dans les sources ; un import de type ou un `import()` ne compte pas.
 */

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");
const FIELDS = "modules/cagnotte/components/sections/parts/actionFields";
const relatif = (fichier: string) => path.relative(SRC, fichier).split(path.sep).join("/");

function importsDe(fichier: string): string[] {
  const source = ts.createSourceFile(fichier, readFileSync(fichier, "utf8"), ts.ScriptTarget.Latest, false, ts.ScriptKind.TSX);
  const out: string[] = [];
  for (const instruction of source.statements) {
    if (ts.isImportDeclaration(instruction) && !instruction.importClause?.isTypeOnly) {
      out.push((instruction.moduleSpecifier as ts.StringLiteral).text);
    }
    if (ts.isExportDeclaration(instruction) && instruction.moduleSpecifier && !instruction.isTypeOnly) {
      out.push((instruction.moduleSpecifier as ts.StringLiteral).text);
    }
  }
  return out;
}

/** Le fichier du dépôt qu'un import désigne ; `null` pour un paquet. */
function fichierDe(depuis: string, importe: string): string | null {
  const base = importe.startsWith("@/") ? path.join(SRC, importe.slice(2))
    : importe.startsWith(".") ? path.resolve(path.dirname(depuis), importe)
    : null;
  if (base === null) return null;
  const candidats = [base, `${base}.ts`, `${base}.tsx`, path.join(base, "index.ts"), path.join(base, "index.tsx")];
  return candidats.find((candidat) => existsSync(candidat) && statSync(candidat).isFile()) ?? null;
}

function fermeture(entree: string): string[] {
  const vus = new Set<string>();
  const aVoir = [entree];
  while (aVoir.length > 0) {
    const fichier = aVoir.pop()!;
    if (vus.has(fichier)) continue;
    vus.add(fichier);
    if (!/\.tsx?$/.test(fichier)) continue;
    for (const importe of importsDe(fichier)) {
      const cible = fichierDe(fichier, importe);
      if (cible !== null) aVoir.push(cible);
    }
  }
  return [...vus].map(relatif);
}

describe("graphe statique de la modale d'action", () => {
  const graphe = fermeture(path.join(SRC, "modules/cagnotte/components/editors/ActionEditorDialog.tsx"));

  it("passe par la section « Commentaires » et son import différé", () => {
    expect(graphe).toContain(`${FIELDS}/ActionCommentsSection.tsx`);
    expect(graphe).toContain(`${FIELDS}/actionCommentThreadChunk.ts`);
    expect(readFileSync(path.join(SRC, `${FIELDS}/actionCommentThreadChunk.ts`), "utf8")).toContain(
      'lazy(() => import("./ActionCommentThread"))',
    );
    expect(graphe).toContain(`${FIELDS}/actionCommentDraftsChunk.ts`);
    expect(readFileSync(path.join(SRC, `${FIELDS}/actionCommentDraftsChunk.ts`), "utf8")).toContain(
      'lazy(() => import("./ActionCommentDrafts"))',
    );
  });

  it("ne tire ni le fil de l'action ni aucun fichier du module comment", () => {
    expect(graphe).not.toContain(`${FIELDS}/ActionCommentThread.tsx`);
    expect(graphe).not.toContain(`${FIELDS}/ActionCommentDrafts.tsx`);
    expect(graphe.filter((fichier) => fichier.startsWith("modules/comment/"))).toEqual([]);
  });
});
