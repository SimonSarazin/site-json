/**
 * Normalise une entrée de `results` de `directoryproposal` en carte d'annuaire.
 * Fonction PURE — c'est la frontière : au-delà, l'UI ne voit plus jamais la
 * forme du backend, ce qui rend la bascule d'endpoint invisible pour elle.
 *
 * Le backend pré-calcule `name` / `descriptionStr` / `tags` / `image` / `funds` /
 * `user_count` / `interrest_count` (`Aap::parsePropositionData`).
 *
 * ⚠️ Ces champs sont un CHEMIN RAPIDE, pas un contrat : ils sont calculés APRÈS
 * la projection `fields` et depuis `answers.aapStep1` **en dur**. Sur une capture
 * à projection étroite, ou sur un AAC dont l'étape de dépôt n'est pas la
 * première, ils reviennent vides — sans la moindre erreur. D'où le repli
 * systématique sur `answers.<étape résolue>.<question résolue>`.
 *
 * Ce que le backend fournit et qu'on ne recalcule PAS : `interrest_count`, et
 * `user_count` tant que `fields.users` n'est pas configuré.
 *
 * ⚠️ `user_count` n'est PAS le nombre de membres du commun : le backend y met la
 * taille de `links.contributors`. Le vivier de membres, lui, dépend de la
 * PLATEFORME (`links.cae` sur la fédé des CAE, `links.tls` sur les tiers-lieux),
 * et un même commun peut être porté par deux AAC avec des chiffres différents.
 * D'où le rôle `users`, dont le chemin est libre — cf. `readField`.
 */
import { getEntityId, toSafeInt } from "@/modules/cagnotte/utils/dataTransform";
import type { AacCardFieldRef, AacCardFields } from "./resolveAacCardFields";
import { readUsageAnswer, type AacUsageAnswer } from "./aacUsage";
import { readCommunAddress, type AacCommunAddress } from "./communAddress";
import { resolveAnswerAuthorId } from "./answerAuthor";
import { isPrivateCommun } from "./communVisibility";

type Rec = Record<string, unknown>;

const rec = (v: unknown): Rec =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Rec) : {};
const toStr = (v: unknown): string => (typeof v === "string" ? v : "");

// Entiers : `toSafeInt`, le lecteur UNIQUE des montants sur un document (cf.
// `cagnotte/utils/dataTransform`). Un `parseInt(String(v))` local lisait 1 sur
// `"1 500,00"` — et `depense[].price` arrive en chaîne sur 178 réponses, en
// booléen sur 75, à `null` sur 200 : espaces et virgule sont absorbés, bool et
// `null` valent 0, et le préfixe numérique reste celui d'`intval()`.

/**
 * Secondes Unix, depuis les TROIS formes que ce champ prend selon la source :
 *
 *  - `Date` — ce que rend le SDK. `ApiClient._transformData` normalise chaque
 *    entrée de `results`, et `created`/`updated` sont dans ses `_dateFields` ;
 *  - `number` — la forme de fil, et celle des fixtures ;
 *  - `{sec, usec}` — la forme Mongo héritée, que porte encore `modified`.
 *
 * ⚠️ Ne PAS remplacer par `toSafeInt` seul : sur une `Date` (un objet), il rend
 * `0`. Les tris par date deviendraient inertes, sans erreur.
 */
const toEpochSeconds = (v: unknown): number => {
  if (v instanceof Date) {
    const ms = v.getTime();
    return Number.isFinite(ms) ? Math.trunc(ms / 1000) : 0;
  }
  if (v && typeof v === "object") return toSafeInt((v as Rec).sec);
  return toSafeInt(v);
};

/** Flottant tolérant, calqué sur `floatval()`. */
const toFloat = (v: unknown): number => {
  const n = parseFloat(String(v ?? ""));
  return Number.isFinite(n) ? n : 0;
};

/**
 * Mongo rend indifféremment `{}` ou `[]` pour une collection vide, et une map
 * à clés numériques là où un tableau est attendu. On accepte les trois.
 */
function toArray(v: unknown): unknown[] {
  if (Array.isArray(v)) return v;
  if (v && typeof v === "object") return Object.values(v as Rec);
  return [];
}

/** Liste de chaînes tolérante : tableau, map, ou chaîne unique. */
function toStringList(v: unknown): string[] {
  if (typeof v === "string") return v.trim() ? [v.trim()] : [];
  return toArray(v)
    .map((x) => toStr(x).trim())
    .filter(Boolean);
}

/** Jumeau de `resolveFileUrl` de `coform/components/ReadOnlyUploaderGallery`. */
function absoluteUrl(baseUrl: string, src: string): string {
  if (!src) return src;
  if (/^(https?:)?\/\//i.test(src) || src.startsWith("data:")) return src;
  return src.startsWith("/") ? `${baseUrl}${src}` : `${baseUrl}/${src}`;
}

/** Les extensions que `ReadOnlyUploaderGallery` tient pour des images. */
const IMAGE_PATH = /\.(jpe?g|png|gif|webp|svg|bmp)$/i;

/** Vignette générique du backend (`getPropositionThumbnail` sans image) : vaut absence d'image. */
function isDefaultThumbnail(path: string): boolean {
  return /\/thumbnail-default\.jpg$/.test(path);
}

/**
 * Premier visuel d'une réponse `uploader`, dans les formes que le champ écrit :
 *
 *  - tableau de chemins ou d'objets `{docPath}` — le format de travail ;
 *  - objet legacy `{updateDate, files}`, `files` étant une map `{docId: docPath}`
 *    ou un tableau. SANS `files`, les documents ne sont pas dans la réponse
 *    (ils vivent dans la collection `documents`) : rien à lire ici, c'est la
 *    vignette pré-calculée qui les connaît ;
 *  - une chaîne nue, quand l'override de config vise un champ texte.
 *
 * Seuls les chemins à extension d'image comptent : un uploader porte aussi des
 * PDF, et le legacy (`allImages`) filtre de même.
 */
function firstImagePath(v: unknown): string {
  if (typeof v === "string") return v.trim();
  const files = rec(v).files !== undefined ? rec(v).files : v;
  return (
    toArray(files)
      .map((f) => (typeof f === "string" ? f : toStr(rec(f).docPath)).trim())
      .find((p) => IMAGE_PATH.test(p.split("?")[0])) ?? ""
  );
}

/**
 * Lit un champ résolu sur le document brut, dans le monde que sa référence
 * désigne : `answers.<stepKey>.<id>` pour une réponse, `<id>` à la RACINE quand
 * la référence n'a pas d'étape (champ pré-calculé par le backend).
 */
export function readField(source: unknown, ref: Pick<AacCardFieldRef, "stepKey" | "id"> | null): unknown {
  if (!ref) return undefined;
  const doc = rec(source);
  if (ref.stepKey !== null) return rec(rec(doc.answers)[ref.stepKey])[ref.id];
  // Racine : profondeur libre (`links.cae`), donc on descend segment par segment.
  return ref.id
    .split(".")
    .reduce<unknown>(
      (node, key) => (Array.isArray(node) ? node[Number(key)] : rec(node)[key]),
      doc
    );
}

/** Une dépense telle que le backend la réduit : montant cible + montants financés. */
export interface AacFund {
  price: number;
  financers: number[];
}

/** Projet lié d'un commun ; `name` et `slug` à `null` s'il n'est pas résolu. */
export interface AacCommunProject {
  id: string;
  name: string | null;
  slug: string | null;
}

/** Ce que consomme la carte. Aucune forme du backend ne transparaît ici. */
export interface AacCommunCard {
  id: string;
  title: string;
  /** `false` quand le backend n'a pas trouvé de titre → l'UI met son libellé. */
  hasTitle: boolean;
  description: string;
  tags: string[];
  /** Mots-clés du chemin configuré (`fields.keywords`), sans repli backend. */
  keywords: string[];
  maturity: string | null;
  /** URL absolue, ou `null` ⇒ l'UI met SON placeholder. */
  imageUrl: string | null;
  funds: AacFund[];
  totalRequested: number;
  totalFunded: number;
  /** Non borné : le financé PEUT dépasser le demandé (dépense revue à la baisse). */
  progressPercent: number;
  /**
   * Une demande de cofinancement est EN COURS : un montant est demandé, ou
   * déjà collecté. Pilote le libellé « Collecté sur cofinancement en cours » /
   * « Pas de demande de cofinancement en cours » et l'affichage de la jauge.
   *
   * ⚠️ Pas `totalFunded > 0` : une collecte qui vient d'ouvrir (8 400 € demandés,
   * rien de versé) est précisément le commun à mettre en avant, et elle
   * s'affichait « sans demande ». Le collecté entre aussi dans la condition
   * parce que 275 lignes en base portent un `price` booléen ou `null` (⇒ 0) :
   * masquer ce qu'elles ont déjà collecté serait une régression.
   */
  hasFundingRequest: boolean;
  /** Membres du chemin configuré (`fields.users`), sinon `user_count` backend. */
  usersCount: number;
  interestCount: number;
  /**
   * Retenu dans l'annuaire DU CONTEXTE courant.
   *
   * `null` ⇒ INDÉCIDABLE, donc pas de badge : aucune question `choose` résolue,
   * ou aucun contexte identifié — on ne sait pas où regarder. Une réponse sans
   * étape d'évaluation n'est PAS ce cas-là : l'absence d'entrée vaut « non
   * sélectionné » (règle du backend), donc `false`.
   */
  isSelected: boolean | null;
  /** Commun privé (`preferences.private`) : le serveur ne le liste qu'à ses ayants droit. */
  isPrivate: boolean;
  /** Usage catégorisé — alimente le filtre « Filtrer par besoins ». */
  usage: AacUsageAnswer;
  /** Adresse du commun (filtre « Commune ») ; `null` sans `directory.fields.adresse` ou sans réponse. */
  address: AacCommunAddress | null;
  /** Projet lié, lu sur `answer.project.id` (cf. doc/34 §9 n°13) ; `null` sans projet. */
  project: AacCommunProject | null;
  /**
   * Qui a DÉPOSÉ le commun, pas l'entité d'affichage : c'est le gate du bouton de suppression
   * dans l'annuaire. `undefined` quand la source ne le porte pas (compte temporaire, projection
   * allégée) — l'auteur ne se voit alors pas proposer la suppression, repli sûr.
   */
  authorId?: string;
  /** Horodatages Unix en SECONDES, `0` si absents. Servent au tri. */
  createdAt: number;
  updatedAt: number;
}

export interface ParseAacAnswerOptions {
  fields: AacCardFields;
  /** Id du contexte costum, pour lire `choose[contextId].value`. */
  contextId?: string | null;
  /** Base des URLs d'upload. */
  baseUrl?: string;
  /** Force la question d'usage, sinon repérée par sa forme `{list, sublist}`. */
  usageId?: string | null;
  /** Bloc annexe `projects` de `directoryproposal` (id → `{name, slug}`) ; sans entrée, projet non résolu. */
  projects?: unknown;
}

/** Le libellé que le backend pose quand `answers.aapStep1.titre` est absent. */
const BACKEND_NO_TITLE = "(No title)";

export function parseAacAnswer(
  raw: unknown,
  { fields, contextId, baseUrl = "", usageId, projects }: ParseAacAnswerOptions
): AacCommunCard {
  const a = rec(raw);
  const answers = rec(a.answers);

  const id = toStr(rec(a._id).$id) || toStr(a._id) || toStr(a.id);

  // Titre : pré-calculé, sinon la question résolue.
  const preTitle = toStr(a.name).trim();
  const rawTitle =
    preTitle && preTitle !== BACKEND_NO_TITLE
      ? preTitle
      : toStr(readField(a, fields.title)).trim();

  // Description et tags : le legacy privilégie la question sur le pré-calculé,
  // parce que la carte affiche un champ précis, pas le premier venu.
  const fromQuestionDesc = toStr(readField(a, fields.description)).trim();
  const description = fromQuestionDesc || toStr(a.descriptionStr).trim();

  const fromQuestionTags = toStringList(readField(a, fields.tags));
  const tags = fromQuestionTags.length > 0 ? fromQuestionTags : toStringList(a.tags);

  const maturityRaw = readField(a, fields.maturity);
  const maturity = toStr(maturityRaw).trim() || null;

  // Budget. `funds` est déjà filtré `include` par le backend ; en repli on lit
  // `depense[]` brut, qui porte encore des objets `financer` — ET les lignes
  // clôturées (`include: false`, ce qu'écrit la clôture d'un palier). Le filtre
  // s'applique aux deux chemins, pour qu'ils rendent le MÊME montant : sans
  // lui, un palier clôturé restait compté dans la demande dès que le backend
  // n'avait rien pré-calculé (projection étroite, étape de dépôt ≠ `aapStep1`).
  const funds: AacFund[] = (
    toArray(a.funds).length > 0
      ? toArray(a.funds)
      : toArray(readField(a, fields.depense))
  )
    .map(rec)
    .filter((dep) => dep.include !== false)
    .map((dep) => ({
      // `price` seul : aucun chemin d'écriture ne pose `priceInt` sur un document
      // (0 stocké sur 2 803 réponses), et `targetAmount` n'y a jamais existé.
      price: toSafeInt(dep.price),
      financers: toArray(dep.financer).map((f) =>
        typeof f === "number" || typeof f === "string" ? toFloat(f) : toFloat(rec(f).amount)
      ),
    }));

  const totalRequested = funds.reduce((s, f) => s + f.price, 0);
  const totalFunded = funds.reduce(
    (s, f) => s + f.financers.reduce((t, x) => t + x, 0),
    0
  );

  // `max(total, 1)` reproduit la garde du legacy : une dépense à 0 ne divise
  // jamais par zéro. Le résultat n'est PAS plafonné — un sur-financement doit
  // rester visible (« 5 500 € sur 5 000 € »).
  const progressPercent = Math.trunc((totalFunded / Math.max(totalRequested, 1)) * 100);

  // Visuel : la question résolue d'abord — c'est elle que l'override de config
  // désigne, et c'est la seule lecture qui tienne quand l'étape de dépôt n'est
  // pas `aapStep1` (`getPropositionThumbnail` cherche `aapStep1.image` en dur).
  // Puis la vignette pré-calculée, qui reste le seul repli pour une réponse
  // legacy dont les fichiers ne sont pas dans `answers`.
  const backendThumb = toStr(a.image).trim();
  const imagePath =
    firstImagePath(readField(a, fields.image)) || (isDefaultThumbnail(backendThumb) ? "" : backendThumb);
  const imageUrl = imagePath ? absoluteUrl(baseUrl, imagePath) : null;

  // Membres. Chemin configuré ⇒ on compte ses entrées, **sans repli** : « 0
  // membre sur CETTE plateforme » est une réponse juste, alors que retomber sur
  // `user_count` afficherait le compte de contributeurs — voire celui de l'autre
  // AAC porteur du même commun.
  const usersCount = fields.users
    ? toArray(readField(a, fields.users)).length
    : toSafeInt(a.user_count);

  // Badge « En attente ».
  //
  // L'ABSENCE d'entrée vaut « non sélectionné » — c'est la règle du backend
  // (`Aap.php:1190-1193`), et c'est le cas de l'immense majorité des réponses :
  // 244 des 297 de l'appel tiers-lieux n'ont aucune clé `choose`. Une réponse
  // qui n'a même pas d'étape d'évaluation n'est donc pas « indécidable », elle
  // est simplement en attente.
  //
  // `null` reste réservé à ce qu'on ne peut VRAIMENT pas savoir : aucune
  // question `choose` résolue, ou aucun contexte identifié — sans l'un des deux
  // on ne sait pas où regarder. Le composant n'affiche alors pas de badge.
  //
  // ⚠️ Si une projection (`fields`) est un jour envoyée à `directoryproposal`,
  // elle DOIT inclure le chemin de `choose` : sans lui, chaque commun
  // s'afficherait « en attente ». Aucun appelant n'en passe aujourd'hui.
  const chooseRef = fields.choose;
  let isSelected: boolean | null = null;
  if (chooseRef && contextId) {
    const choose = rec(readField(a, chooseRef));
    isSelected = toStr(rec(choose[contextId]).value) === "selected";
  }

  // Bloc brut : objet indexé par id, ou `[]` s'il est vide.
  const projectId = getEntityId(rec(a.project).id).trim();
  const projectInfo = rec(rec(projects)[projectId]);
  const project: AacCommunProject | null = projectId
    ? {
        id: projectId,
        name: toStr(projectInfo.name).trim() || null,
        slug: toStr(projectInfo.slug).trim() || null,
      }
    : null;

  return {
    id,
    title: rawTitle,
    hasTitle: rawTitle !== "",
    description,
    tags,
    keywords: toStringList(readField(a, fields.keywords)),
    maturity,
    imageUrl,
    funds,
    totalRequested,
    totalFunded,
    progressPercent,
    hasFundingRequest: totalRequested > 0 || totalFunded > 0,
    usersCount,
    interestCount: toSafeInt(a.interrest_count),
    isSelected,
    isPrivate: isPrivateCommun(a),
    // L'usage vit dans l'étape de DÉPÔT, celle que porte `fields.title` — jamais
    // une clé d'étape en dur.
    usage: readUsageAnswer(answers[fields.title?.stepKey ?? mainStepKey(answers)], usageId),
    // Lue par `readField` : le chemin configuré peut viser n'importe quelle étape.
    address: readCommunAddress(readField(a, fields.adresse)),
    project,
    // Jamais `a.user` en premier : selon la route, ce champ porte l'entité d'AFFICHAGE, pas
    // le déposant. `resolveAnswerAuthorId` applique la règle — `userId` d'abord.
    authorId: resolveAnswerAuthorId(a as Parameters<typeof resolveAnswerAuthorId>[0]),
    createdAt: toEpochSeconds(a.created),
    updatedAt: toEpochSeconds(a.updated),
  };
}

/** Première étape présente — le repli quand aucun champ n'a été résolu. */
function mainStepKey(answers: Rec): string {
  return Object.keys(answers)[0] ?? "";
}
