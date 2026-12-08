/**
 * Product analytics (Amplitude): the visitor's journey from the landing page to the payment, to see
 * where they leave. Page views, clicks and sessions come from the SDK's autocapture; these are the
 * product moments the app sends itself (client/src/lib/analytics.ts, and the payment from the server,
 * server/lib/analytics.ts). Keep the names stable: Amplitude's charts are built on them.
 */
export const ANALYTICS_EVENTS = {
  /**
   * A screen of the onboarding is shown: `step` (its label for charts, "04 social-proof": the number on
   * two digits keeps a sort as text in order), `step_id`, `step_type`, `step_number`, `step_count`.
   */
  onboardingStepViewed: "Onboarding Step Viewed",
  /** The last screen of the onboarding is passed: `step_count`. */
  onboardingCompleted: "Onboarding Completed",
  /** A new account, signed in for the first time: `method` (email, google). */
  accountCreated: "Account Created",
  /** The paywall is opened (its promise screen, or the offers when already seen). */
  paywallViewed: "Paywall Viewed",
  /** The offers and the checkout are shown. */
  paywallOffersViewed: "Paywall Offers Viewed",
  /** An offer is picked: `offer`. */
  offerSelected: "Offer Selected",
  /** The visitor enters Whop's checkout (focus inside its frame): `offer`. */
  checkoutStarted: "Checkout Started",
  /** A new subscription grants access (Whop webhook, sent by the server). */
  subscriptionStarted: "Subscription Started",
} as const;

export type AnalyticsEvent = (typeof ANALYTICS_EVENTS)[keyof typeof ANALYTICS_EVENTS];

/**
 * The events the server sends (server/lib/analytics.ts): they have no page, so no domain to tell the
 * production site's from development's (the others carry `[Amplitude] Page Domain`).
 */
export const SERVER_EVENTS: readonly string[] = [ANALYTICS_EVENTS.subscriptionStarted];

/** The page views of the SDK's autocapture, their path ("/" for the landing page) and their domain. */
export const PAGE_VIEWED_EVENT = "[Amplitude] Page Viewed";
export const PAGE_PATH_PROPERTY = "[Amplitude] Page Path";
export const PAGE_DOMAIN_PROPERTY = "[Amplitude] Page Domain";

/**
 * The production site: only its visits are measured (client/src/lib/analytics.ts), and the admin
 * counts only its landing page's views (server/admin/onboarding.ts), not those of localhost or of a
 * tunnel during development.
 */
export const ANALYTICS_DOMAIN = "makesaas.app";

/**
 * Robots that render pages (search engines, scanners, previews) run the SDK like a browser: their
 * visits are left out, in the browser (isRobotUserAgent) and in the admin's figures (the names and
 * outdated versions below, on Amplitude's `os`: "HeadlessChrome 150", "Edge 12", "Chrome 79").
 */
export const ROBOT_BROWSER_NAMES = ["Headless", "bot", "Bot", "crawler", "Crawler", "spider", "Spider"];

/** The desktop browsers whose old versions robots borrow, as Amplitude names them ("Chrome 117"). */
export type DesktopBrowser = "Chrome" | "Edge" | "Firefox";
export const DESKTOP_BROWSERS: DesktopBrowser[] = ["Chrome", "Edge", "Firefox"];

const RELEASE_CYCLE_MS = 28 * 24 * 60 * 60 * 1000;
/** A known release of each: they ship a major version every 4 weeks (Edge follows Chrome's numbers). */
const KNOWN_RELEASES = {
  chrome: { version: 120, at: Date.UTC(2023, 11, 5) },
  firefox: { version: 121, at: Date.UTC(2023, 11, 19) },
};
/** Two years of releases: desktop browsers update themselves, so nobody browses with an older one. */
const OUTDATED_AFTER_RELEASES = 26;

/**
 * The oldest version of a desktop browser still counted as a visitor's: an older one is a robot
 * borrowing its name (Chrome 133 at the end of 2026). Computed from the release cycle, so that it
 * follows the versions without being updated.
 */
export function oldestUsedVersion(browser: DesktopBrowser, now = Date.now()): number {
  const known = browser === "Firefox" ? KNOWN_RELEASES.firefox : KNOWN_RELEASES.chrome;
  return known.version + Math.floor((now - known.at) / RELEASE_CYCLE_MS) - OUTDATED_AFTER_RELEASES;
}

/** Robots naming themselves in their user agent (Googlebot, HeadlessChrome, Lighthouse...). */
const ROBOT_USER_AGENT = /bot\/|googlebot|bingbot|adsbot|crawler|spider|slurp|headless|lighthouse|pingdom|facebookexternalhit|google-/i;

/**
 * Whether a user agent is a robot's: one naming itself, or a desktop browser older than anyone
 * uses (Chrome 79, "Edge 12": a Chrome 42 inside). Phones and tablets are never judged on their
 * version: old devices keep old browsers.
 */
export function isRobotUserAgent(userAgent: string, now = Date.now()): boolean {
  if (ROBOT_USER_AGENT.test(userAgent)) return true;
  if (/mobi|android|iphone|ipad|ipod/i.test(userAgent)) return false;
  const chrome = /Chrome\/(\d+)/.exec(userAgent);
  if (chrome) return Number(chrome[1]) < oldestUsedVersion("Chrome", now);
  const firefox = /Firefox\/(\d+)/.exec(userAgent);
  return firefox ? Number(firefox[1]) < oldestUsedVersion("Firefox", now) : false;
}

export type FunnelStep = {
  /** An event of the app, or autocapture's page view. */
  event: AnalyticsEvent | typeof PAGE_VIEWED_EVENT;
  label: string;
  /** Only the events whose property has this value. */
  where?: { property: string; value: string };
};

/** The landing page's views: the first step of the admin's funnel, counted apart from the others. */
export const LANDING_STEP: FunnelStep = { event: PAGE_VIEWED_EVENT, label: "Landing vue", where: { property: PAGE_PATH_PROPERTY, value: "/" } };

/**
 * The funnel of the admin's Onboarding page (/admin/onboarding, read from Amplitude by
 * server/admin/onboarding.ts), in order: the landing page's views, then from the onboarding's first
 * screen to the subscription. The landing page is counted on its own: the steps after it count every
 * visitor who started the onboarding, also those who came straight to /onboarding (a link to it,
 * "S'inscrire"), whom a funnel starting at the landing page would leave out of every step.
 */
export const ONBOARDING_FUNNEL: FunnelStep[] = [
  LANDING_STEP,
  { event: ANALYTICS_EVENTS.onboardingStepViewed, label: "Début de l'onboarding", where: { property: "step_number", value: "1" } },
  { event: ANALYTICS_EVENTS.accountCreated, label: "Compte créé" },
  { event: ANALYTICS_EVENTS.onboardingCompleted, label: "Onboarding terminé" },
  { event: ANALYTICS_EVENTS.paywallViewed, label: "Paywall vu" },
  { event: ANALYTICS_EVENTS.paywallOffersViewed, label: "Offres vues" },
  { event: ANALYTICS_EVENTS.checkoutStarted, label: "Paiement commencé" },
  { event: ANALYTICS_EVENTS.subscriptionStarted, label: "Abonné" },
];

/**
 * The funnel's steps after the onboarding's end (the paywall, its offers, the checkout, the
 * subscription): the admin's step-by-step list shows them after the onboarding's screens.
 */
export const AFTER_ONBOARDING_STEPS = ONBOARDING_FUNNEL.slice(
  ONBOARDING_FUNNEL.findIndex((step) => step.event === ANALYTICS_EVENTS.onboardingCompleted) + 1,
);

/** Prefix of the user properties holding the onboarding answers (`onboarding_experience`...). */
export const ONBOARDING_PROPERTY_PREFIX = "onboarding_";
