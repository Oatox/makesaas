import { Clapperboard, Disc3, Lightbulb, Rocket, TrendingUp, type LucideIcon } from "lucide-react";

/**
 * Marketing tools, in the admin (/admin/marketing) and public (/marketing, no account needed): each
 * one opens at <that page>/<id>.
 * A tool is a standalone page under client/public/tools, embedded in an iframe. To add one, drop its
 * files there and add an entry here. The fake onboardings share a character who yells what to do on
 * each screen (client/public/tools/voices: his lines in cast.js, their audio made by `bun run voices`). Inside the tool, posting { type: "marketing-tool:home" } to the
 * parent window (e.g. on Escape) brings the visitor back to the list.
 */
export type MarketingTool = {
  id: string;
  title: string;
  description: string;
  icon: LucideIcon;
  /** Page of the tool, under client/public (bump `v` when its files change: they can be cached). */
  src: string;
};

export const MARKETING_TOOLS: MarketingTool[] = [
  {
    id: "roulette",
    title: "La roue du destin",
    description: "Une roue (ou un rouleau) à faire tourner en live ou en vidéo. Résultat imposable en secret.",
    icon: Disc3,
    src: "/tools/roulette/index.html?mode=wheel&v=3",
  },
  {
    id: "onboarding",
    title: "Le faux onboarding",
    description:
      "Passions, temps, banque et objectif, puis le site qui se crée sous tes yeux et les paiements qui tombent. À filmer : une star qui te dit quoi faire, Mbappé, Macron, Tibo InShape, Dora, SNCF Simone… (G, P ou le menu pour changer), araignée sur l'écran (A), écran tourné comme un téléphone (T).",
    icon: Rocket,
    src: "/tools/onboarding/index.html?v=22",
  },
  {
    id: "onboarding-potentiel",
    title: "Le faux onboarding 2 : ton potentiel",
    description:
      "Objectif, paiements, échéance, sans te montrer, marketing, puis le potentiel chiffré et le site qui se crée sous tes yeux. Touches 1 à 4 pour répondre, idée suivante (I), une star qui te dit quoi faire (G, P), araignée (A), écran tourné (T).",
    icon: TrendingUp,
    src: "/tools/onboarding-potentiel/index.html?v=12",
  },
  {
    id: "onboarding-idee",
    title: "Le faux onboarding 3 : ton idée",
    description:
      "Ce que tu aimes, ton objectif, l'idée trouvée (les noms qui défilent, puis sa carte), son prompt, Claude qui construit le site dans son chat, puis le site qui défile pendant que les paiements tombent. Entrée pour avancer, une star qui te dit quoi faire (G, P), araignée (A), écran tourné (T).",
    icon: Lightbulb,
    src: "/tools/onboarding-idee/index.html?v=14",
  },
  {
    id: "onboarding-marketing",
    title: "Le faux onboarding 3 bis : ton marketing",
    description:
      "Le 3, puis ton marketing qui se génère : les vidéos TikTok de ton idée qui se créent sur son compte, puis, publiées, leurs vues qui s'envolent. Entrée pour avancer, une star qui te dit quoi faire (G, P), araignée (A), écran tourné (T).",
    icon: Clapperboard,
    src: "/tools/onboarding-idee/index.html?marketing&v=14",
  },
];

export const getMarketingTool = (id: string) => MARKETING_TOOLS.find((tool) => tool.id === id);
