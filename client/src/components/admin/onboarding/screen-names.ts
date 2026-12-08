import { AFTER_ONBOARDING_STEPS, ANALYTICS_EVENTS } from "@shared/analytics";
import { ONBOARDING_STEPS, type OnboardingStep } from "@/components/onboarding/steps";

const STEPS_BY_ID = new Map(ONBOARDING_STEPS.map((step) => [step.id, step]));

/** Screens without a title of their own (client/src/components/onboarding/steps.tsx), by type. */
const NAMES_BY_TYPE: Partial<Record<OnboardingStep["type"], string>> = {
  "social-proof": "Preuve sociale",
  account: "Création du compte",
  "founder-profile": "Profil d'entrepreneur",
  potential: "Son potentiel",
  method: "La méthode",
  future: "Son futur",
  stories: "Témoignages",
  curve: "Courbe de progression",
  "one-thing": "Une seule chose",
  pact: "Le pacte",
  "coach-chat": "Discussion avec Gus",
  projection: "Projection",
  chat: "Échange avec Gus",
  features: "Ce que fait l'app",
  build: "Construction du plan",
};

/** What kind of screen a step is, for the admin. */
const KINDS_BY_TYPE: Record<OnboardingStep["type"], string> = {
  "single-choice": "Question à un choix",
  "multi-choice": "Question à plusieurs choix",
  slider: "Curseur",
  wheel: "Roue",
  text: "Réponse écrite",
  loading: "Chargement avec questions",
  build: "Plan avec questions",
  message: "Écran d'explication",
  chat: "Échange avec Gus",
  statement: "Phrase seule",
  features: "Présentation de l'app",
  "social-proof": "Écran sans question",
  account: "Création du compte",
  "founder-profile": "Écran sans question",
  potential: "Écran sans question",
  method: "Écran sans question",
  future: "Écran sans question",
  stories: "Écran sans question",
  curve: "Écran sans question",
  "one-thing": "Écran sans question",
  pact: "Écran sans question",
  "coach-chat": "Échange avec Gus",
  projection: "Écran sans question",
};

/** A title as plain text: no `**bold**`, no line breaks, the visitor's answers as "…". */
export const plainTitle = (title: string) =>
  title
    .replace(/\*\*/g, "")
    .replace(/\{\w+\}/g, "…")
    .replace(/\s*\n\s*/g, " ")
    .trim();

/** What a screen of the onboarding shows, for the admin: its title, or what kind of screen it is. */
export function screenName(stepId: string): string {
  const step = STEPS_BY_ID.get(stepId);
  if (!step) return stepId;
  if ("title" in step && typeof step.title === "string") return plainTitle(step.title);
  return NAMES_BY_TYPE[step.type] ?? stepId;
}

/** What kind of screen it is ("Question à un choix", "Écran sans question"); null for a step no longer in the onboarding. */
export function screenKind(stepId: string): string | null {
  const step = STEPS_BY_ID.get(stepId);
  return step ? KINDS_BY_TYPE[step.type] : null;
}

/** What each step after the onboarding counts (AFTER_ONBOARDING_STEPS), by its event, for the admin. */
const AFTER_STEP_DESCRIPTIONS: Record<string, string> = {
  [ANALYTICS_EVENTS.paywallViewed]: "La page d'abonnement ouverte : sa promesse, ou ses offres si elle a déjà été vue.",
  [ANALYTICS_EVENTS.paywallOffersViewed]: "Les offres affichées, avec le paiement Whop sous elles.",
  [ANALYTICS_EVENTS.checkoutStarted]: "Un clic dans le formulaire de paiement Whop.",
  [ANALYTICS_EVENTS.subscriptionStarted]: "Le paiement reçu par Whop : l'abonnement ouvre l'app.",
};

/** What a step after the onboarding counts (`step`: its index in AFTER_ONBOARDING_STEPS). */
export function afterStepDescription(step: number): string | null {
  const event = AFTER_ONBOARDING_STEPS[step]?.event;
  return (event && AFTER_STEP_DESCRIPTIONS[event]) || null;
}
