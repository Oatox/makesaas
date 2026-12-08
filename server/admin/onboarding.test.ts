import { describe, expect, test } from "bun:test";
import {
  AFTER_ONBOARDING_STEPS,
  ANALYTICS_DOMAIN,
  ANALYTICS_EVENTS,
  isRobotUserAgent,
  LANDING_STEP,
  oldestUsedVersion,
  ONBOARDING_FUNNEL,
  PAGE_DOMAIN_PROPERTY,
  PAGE_PATH_PROPERTY,
  PAGE_VIEWED_EVENT,
} from "@shared/analytics";
import type { DeviceCounts } from "@shared/admin";
import {
  afterStepDevicesQueries,
  afterStepQuery,
  answersQuery,
  costQueue,
  deviceKind,
  globsBelow,
  humanVisitors,
  IN_APP_BROWSERS,
  periodRange,
  queryCost,
  readAfterOnboarding,
  readAfterStepDevices,
  readAnswers,
  readDevices,
  readFunnel,
  readScreens,
  readStepTimes,
  readVisitors,
  screenTimeQuery,
  statsQueries,
} from "./onboarding";

describe("readFunnel", () => {
  test("gives the landing page its own count, then each step its users from the onboarding, in order", () => {
    const counts = [120, 80, 60, 55, 40, 12, 5];
    const steps = readFunnel({ data: [{ cumulativeRaw: counts, cumulative: [], events: [] }] }, 300);
    expect(steps.map((s) => s.users)).toEqual([300, ...counts]);
    expect(steps.map((s) => s.label)).toEqual(ONBOARDING_FUNNEL.map((s) => s.label));
    expect(ONBOARDING_FUNNEL[0]).toBe(LANDING_STEP);
  });

  test("keeps every visitor who started the onboarding, even more than the landing page's", () => {
    const steps = readFunnel({ data: [{ cumulativeRaw: [11, 7, 6, 6, 6, 1, 0] }] }, 9);
    expect(steps.slice(0, 2).map((s) => s.users)).toEqual([9, 11]);
  });

  test("counts zero when Amplitude has no data", () => {
    expect(readFunnel({ data: [] }, 0).every((s) => s.users === 0)).toBe(true);
  });

  test("rejects an answer in another shape", () => {
    expect(() => readFunnel({ data: { cumulativeRaw: [] } }, 0)).toThrow();
  });
});

/** A segmentation answer with these groups and visitors. */
const answer = (groups: [string | number | (string | number)[], number][]) => ({
  data: { seriesLabels: groups.map(([label]) => label), seriesCollapsed: groups.map(([, value]) => [{ value }]) },
});
const none = answer([]);
const devices = (counts: Partial<DeviceCounts>): DeviceCounts => ({ desktop: 0, tablet: 0, "in-app": 0, mobile: 0, ...counts });

describe("deviceKind", () => {
  test("tells the browser inside an app first, whatever the device", () => {
    expect(deviceKind("Apple iPhone", "Google 447")).toBe("in-app");
    expect(deviceKind("Apple iPhone", "Mobile Safari UI/WKWebView 17")).toBe("in-app");
    expect(deviceKind("Android", "Chrome Mobile WebView 120")).toBe("in-app");
    expect(deviceKind("Apple iPhone", "TikTok 32")).toBe("in-app");
  });

  test("then tablets, computers and phones", () => {
    expect(deviceKind("Apple iPad", "Mobile Safari 17")).toBe("tablet");
    expect(deviceKind("Windows", "Chrome 156")).toBe("desktop");
    expect(deviceKind("Mac", "Safari 18")).toBe("desktop");
    expect(deviceKind("Apple iPhone", "Chrome Mobile iOS 158")).toBe("mobile");
    expect(deviceKind("Android", "Chrome Mobile 158")).toBe("mobile");
    expect(deviceKind("(none)", "Mobile Safari 26")).toBe("mobile");
    expect(deviceKind("(none)", "Firefox 161")).toBe("desktop");
  });
});

describe("readScreens", () => {
  test("orders the screens by position and adds up the branches of a position", () => {
    const screens = readScreens(
      answer([
        [[0, "10 analyse"], 40],
        [[0, "06 pq-jamais"], 30],
        [[0, "01 age"], 100],
        [[0, "06 pq-vendu"], 12],
      ]),
      none,
      none,
    );
    expect(screens).toEqual([
      { number: 1, variants: [{ stepId: "age", users: 100 }], users: 100, devices: devices({}) },
      {
        number: 6,
        variants: [
          { stepId: "pq-jamais", users: 30 },
          { stepId: "pq-vendu", users: 12 },
        ],
        users: 42,
        devices: devices({}),
      },
      { number: 10, variants: [{ stepId: "analyse", users: 40 }], users: 40, devices: devices({}) },
    ]);
  });

  test("reads plain labels and leaves out events without the label", () => {
    const screens = readScreens(answer([["(none)", 9], ["02 profil", 7]]), none, none);
    expect(screens).toEqual([{ number: 2, variants: [{ stepId: "profil", users: 7 }], users: 7, devices: devices({}) }]);
  });

  test("counts each position's visitors per kind of device, the branches added up", () => {
    const screens = readScreens(
      answer([
        [[0, "01 age"], 10],
        [[0, "06 pq-jamais"], 5],
        [[0, "06 pq-vendu"], 3],
      ]),
      answer([
        [[0, "01 age; Windows"], 4],
        [[0, "01 age; Apple iPhone"], 3],
        [[0, "01 age; Apple iPad"], 1],
        [[0, "06 pq-jamais; Android"], 2],
        [[0, "06 pq-vendu; Apple iPhone"], 1],
        [[0, "(none); Windows"], 9],
      ]),
      answer([
        [[0, "01 age"], 2],
        [[0, "06 pq-vendu"], 2],
      ]),
    );
    expect(screens.map((s) => s.devices)).toEqual([
      devices({ desktop: 4, mobile: 3, tablet: 1, "in-app": 2 }),
      devices({ mobile: 3, "in-app": 2 }),
    ]);
  });
});

describe("readStepTimes", () => {
  test("gives the time from each step to the next in seconds, without the whole funnel's", () => {
    const times = readStepTimes({ data: [{ medianTransTimes: [8000, 3500, 4000], cumulativeRaw: [11, 10, 10] }] });
    expect(times).toEqual([3.5, 4]);
  });

  test("has no time where nobody went on", () => {
    expect(readStepTimes({ data: [{ medianTransTimes: [-1, 2500, -1] }] })).toEqual([2.5, null]);
    expect(readStepTimes({ data: [] })).toEqual([]);
  });
});

describe("readAnswers", () => {
  test("reads each value picked and the visitors who answered, from the last series", () => {
    const stat = readAnswers(
      "frustrations",
      answer([
        [[0, "(none)"], 11],
        [[0, "e_avance"], 4],
        [[0, "e_argent"], 7],
        [0, 10],
      ]),
    );
    expect(stat).toEqual({
      key: "frustrations",
      respondents: 10,
      values: [
        { value: "e_argent", users: 7 },
        { value: "e_avance", users: 4 },
      ],
    });
  });

  test("has no answers when nobody answered", () => {
    expect(readAnswers("action", answer([[[0, "(none)"], 7], [0, 0]]))).toEqual({ key: "action", respondents: 0, values: [] });
    expect(readAnswers("action", answer([[0, 0]]))).toEqual({ key: "action", respondents: 0, values: [] });
  });
});

describe("answersQuery", () => {
  test("groups every onboarding event by the answer's user property, then counts those who have one", () => {
    const query = answersQuery(30, "profil", new Date("2026-11-25T09:07:00Z"));
    const first = JSON.parse(query.find(([key]) => key === "e")![1]);
    const second = JSON.parse(query.find(([key]) => key === "e2")![1]);

    // The screens and the end of the onboarding: an answer to the last screens only reaches the end.
    expect(first.event_type).toBe("_all");
    expect(first.filters[0]).toMatchObject({ subprop_key: "step_count", subprop_op: "greater" });
    expect(first.group_by).toEqual([{ type: "user", value: "gp:onboarding_profil" }]);
    expect(second.group_by).toBeUndefined();
    expect(second.filters.at(-1)).toEqual({
      subprop_type: "user",
      subprop_key: "gp:onboarding_profil",
      subprop_op: "is not",
      subprop_value: ["(none)"],
    });
  });
});

describe("screenTimeQuery", () => {
  const events = (query: [string, string][]) => query.filter(([key]) => key === "e").map(([, value]) => JSON.parse(value));

  test("follows a screen to the next position, in order", () => {
    const query = screenTimeQuery(7, 6, false, new Date("2026-11-25T09:07:00Z"));
    const [screen, next] = events(query);
    expect([screen.event_type, next.event_type]).toEqual([ANALYTICS_EVENTS.onboardingStepViewed, ANALYTICS_EVENTS.onboardingStepViewed]);
    expect([screen.filters[0].subprop_value[0], next.filters[0].subprop_value[0]]).toEqual(["6", "7"]);
    expect(query).toContainEqual(["mode", "ordered"]);
  });

  test("follows the last screen to the end of the onboarding, the landing page to its first screen", () => {
    expect(events(screenTimeQuery(7, 34, true)).map((event) => event.event_type)).toEqual([
      ANALYTICS_EVENTS.onboardingStepViewed,
      ANALYTICS_EVENTS.onboardingCompleted,
    ]);
    const [landing, first] = events(screenTimeQuery(7, 0, false));
    expect(landing.event_type).toBe(PAGE_VIEWED_EVENT);
    expect(landing.filters[0]).toMatchObject({ subprop_key: PAGE_PATH_PROPERTY, subprop_value: ["/"] });
    expect(first.filters[0].subprop_value).toEqual(["1"]);
  });
});

describe("readVisitors", () => {
  test("reads the single series of a query without group-by", () => {
    expect(readVisitors(answer([[0, 19]]))).toBe(19);
    expect(readVisitors(none)).toBe(0);
  });
});

describe("readDevices", () => {
  test("sorts the visitors by device type and browser", () => {
    const counts = readDevices(
      answer([
        [[0, "Windows; Chrome 117"], 3],
        [[0, "Apple iPhone; Chrome Mobile iOS 158"], 4],
        [[0, "Apple iPhone; Google 447"], 2],
        [[0, "Mac; Chrome 158"], 1],
      ]),
    );
    expect(counts).toEqual(devices({ desktop: 4, mobile: 4, "in-app": 2 }));
  });
});

describe("afterStepQuery", () => {
  const now = new Date("2026-11-25T09:07:00Z");
  const param = (query: [string, string][], name: string) => JSON.parse(query.find(([key]) => key === name)![1]);
  const events = (query: [string, string][]) => query.filter(([key]) => key === "e").map(([, value]) => JSON.parse(value));
  const productionSite = { subprop_type: "event", subprop_key: PAGE_DOMAIN_PROPERTY, subprop_op: "is", subprop_value: [ANALYTICS_DOMAIN] };

  test("counts the visitors of a step the browser sends on the production site, in all or by device", () => {
    expect(AFTER_ONBOARDING_STEPS.map((step) => step.event)).toEqual([
      ANALYTICS_EVENTS.paywallViewed,
      ANALYTICS_EVENTS.paywallOffersViewed,
      ANALYTICS_EVENTS.checkoutStarted,
      ANALYTICS_EVENTS.subscriptionStarted,
    ]);
    const query = afterStepQuery(30, 0, now);
    expect(query.path).toBe("/events/segmentation");
    const total = param(query.params, "e");
    expect(total.event_type).toBe(ANALYTICS_EVENTS.paywallViewed);
    expect(total.group_by).toBeUndefined();
    // The production site's, then the freshness filter, which keeps every event of the step.
    expect(total.filters).toEqual([productionSite, expect.objectContaining({ subprop_key: "step", subprop_op: "is not" })]);

    const [byDevice, ...more] = afterStepDevicesQueries(30, 0, now);
    expect(more).toEqual([]);
    expect(param(byDevice.params, "e").group_by).toEqual([
      { type: "user", value: "device_type" },
      { type: "user", value: "os" },
    ]);
  });

  // A payment tested through a tunnel sent "Subscription Started" from the development server.
  test("counts the subscription, sent by the server, through a payment started on the production site", () => {
    const query = afterStepQuery(30, 3, now);
    expect(query.path).toBe("/funnels");
    const [checkout, subscription] = events(query.params);
    expect(checkout.event_type).toBe(ANALYTICS_EVENTS.checkoutStarted);
    expect(checkout.filters).toContainEqual(productionSite);
    expect(subscription.event_type).toBe(ANALYTICS_EVENTS.subscriptionStarted);
    expect(subscription.filters).not.toContainEqual(productionSite);

    const [outsideApps, insideApps] = afterStepDevicesQueries(30, 3, now);
    expect(outsideApps.params).toContainEqual(["g", "device_type"]);
    expect(param(outsideApps.params, "s")).toEqual([...humanVisitors(now), { prop: "os", op: "does not contain", values: IN_APP_BROWSERS }]);
    expect(param(insideApps.params, "s")).toEqual([...humanVisitors(now), { prop: "os", op: "contains", values: IN_APP_BROWSERS }]);
    expect(insideApps.params.find(([key]) => key === "g")).toBeUndefined();
  });

  test("changes from one computation to the next, leaves the robots out, fits Amplitude's limit at 30 days", () => {
    const later = new Date("2026-11-25T10:37:00Z");
    expect(afterStepQuery(30, 1, later)).not.toEqual(afterStepQuery(30, 1, now));
    expect(afterStepQuery(30, 3, later)).not.toEqual(afterStepQuery(30, 3, now));
    expect(param(afterStepQuery(7, 2, now).params, "s")).toEqual(humanVisitors(now));
    // 29 days × (segment + robots) × (1 event, + 2 group-bys × 4 by device).
    expect(queryCost("/events/segmentation", afterStepQuery(30, 2, now).params)).toBe(29 * 2 * 1);
    expect(queryCost("/events/segmentation", afterStepDevicesQueries(30, 2, now)[0].params)).toBe(29 * 2 * 9);
    // A funnel of 2 steps: 2 each.
    expect(queryCost("/funnels", afterStepQuery(30, 3, now).params)).toBe(29 * 2 * 4);
  });
});

describe("readAfterStepDevices", () => {
  test("adds up the funnel's groups outside in-app browsers, then those inside them", () => {
    const outsideApps = {
      data: [
        { groupValue: "Apple iPhone", cumulativeRaw: [3, 1] },
        { groupValue: "Windows", cumulativeRaw: [2, 2] },
        { groupValue: "Android", cumulativeRaw: [1, 0] },
      ],
    };
    const insideApps = { data: [{ cumulativeRaw: [4, 1] }] };
    expect(readAfterStepDevices(3, [outsideApps, insideApps])).toEqual(devices({ mobile: 1, desktop: 2, "in-app": 1 }));
  });

  test("reads a step the browser sends as the landing page's devices", () => {
    expect(readAfterStepDevices(0, [answer([[[0, "Apple iPhone; Google 447"], 2]])])).toEqual(devices({ "in-app": 2 }));
  });
});

describe("readAfterOnboarding", () => {
  test("gives each step its visitors and the median time to the next one, from the funnel", () => {
    // The whole funnel's time, then each step's from the one before: start → account → end → paywall
    // → offers (4 s) → checkout (1 min) → subscription (nobody yet).
    const funnel = { data: [{ cumulativeRaw: [9, 8, 7, 7, 6, 2, 0], medianTransTimes: [600000, 1, 2, 3, 4000, 60000, -1] }] };
    // The subscription: those of the checkout (3) who subscribed (1).
    const visitors = [answer([[0, 8]]), answer([[0, 6]]), answer([[0, 3]]), { data: [{ cumulativeRaw: [3, 1] }] }];
    expect(readAfterOnboarding(funnel, visitors)).toEqual([
      { label: "Paywall vu", users: 8, medianSeconds: 4 },
      { label: "Offres vues", users: 6, medianSeconds: 60 },
      { label: "Paiement commencé", users: 3, medianSeconds: null },
      { label: "Abonné", users: 1, medianSeconds: null },
    ]);
  });
});

describe("statsQueries", () => {
  // Amplitude serves the same query from its cache for up to 2 hours: each computation must be a new query.
  test("changes both queries from one computation to the next, within the same day", () => {
    const morning = statsQueries(30, new Date("2026-11-25T09:07:00Z"));
    const later = statsQueries(30, new Date("2026-11-25T10:37:00Z"));
    for (const key of ["funnel", "screens", "screensOutsideApps", "screensInsideApps", "landingTotal", "landing"] as const) {
      expect(later[key]).not.toEqual(morning[key]);
    }
  });

  test("splits the screens between in-app browsers and the others, by device type outside apps", () => {
    const queries = statsQueries(7, new Date("2026-11-25T09:07:00Z"));
    const param = (query: [string, string][], name: string) => JSON.parse(query.find(([key]) => key === name)![1]);

    const humans = humanVisitors(new Date("2026-11-25T09:07:00Z"));
    expect(param(queries.screensOutsideApps, "s")).toEqual([...humans, { prop: "os", op: "does not contain", values: IN_APP_BROWSERS }]);
    expect(param(queries.screensOutsideApps, "e").group_by).toEqual([
      { type: "event", value: "step" },
      { type: "user", value: "device_type" },
    ]);
    expect(param(queries.screensInsideApps, "s")).toEqual([...humans, { prop: "os", op: "contains", values: IN_APP_BROWSERS }]);
    expect(param(queries.screensInsideApps, "e").group_by).toEqual([{ type: "event", value: "step" }]);
    expect(param(queries.landing, "e")).toMatchObject({
      event_type: PAGE_VIEWED_EVENT,
      group_by: [
        { type: "user", value: "device_type" },
        { type: "user", value: "os" },
      ],
    });
  });

  test("counts the landing page's visitors apart: the funnel does not require them", () => {
    const { funnel, landingTotal } = statsQueries(7, new Date("2026-11-25T09:07:00Z"));
    const events = funnel.filter(([key]) => key === "e").map(([, value]) => JSON.parse(value));
    expect(events.map((event) => event.event_type)).not.toContain(PAGE_VIEWED_EVENT);
    expect(events).toHaveLength(ONBOARDING_FUNNEL.length - 1);

    const landing = JSON.parse(landingTotal.find(([key]) => key === "e")![1]);
    expect(landing.event_type).toBe(PAGE_VIEWED_EVENT);
    expect(landing.filters[0]).toEqual({ subprop_type: "event", subprop_key: PAGE_PATH_PROPERTY, subprop_op: "is", subprop_value: ["/"] });
    // Only the production site's: not localhost nor a tunnel during development.
    expect(landing.filters[1]).toEqual({
      subprop_type: "event",
      subprop_key: PAGE_DOMAIN_PROPERTY,
      subprop_op: "is",
      subprop_value: [ANALYTICS_DOMAIN],
    });
    expect(landing.group_by).toBeUndefined();
  });

  test("leaves the robots out of every figure", () => {
    const now = new Date("2026-11-25T09:07:00Z");
    const queries = statsQueries(7, now);
    const segment = (query: [string, string][]) => JSON.parse(query.find(([key]) => key === "s")![1]);
    for (const query of Object.values(queries)) expect(segment(query)).toEqual(expect.arrayContaining(humanVisitors(now)));
    expect(segment(screenTimeQuery(7, 0, false, now))).toEqual(humanVisitors(now));
    expect(segment(answersQuery(7, "profil", now))).toEqual(humanVisitors(now));
  });

  test("keeps every onboarding screen: the first one in the funnel, all of them by label", () => {
    const { funnel, screens } = statsQueries(7, new Date("2026-11-25T09:07:00Z"));
    const first = JSON.parse(funnel[0][1]);
    expect(first.event_type).toBe(ANALYTICS_EVENTS.onboardingStepViewed);
    expect(first.filters[0]).toMatchObject({ subprop_key: "step_number", subprop_op: "is", subprop_value: ["1"] });
    // The last filter excludes a label no screen has ("NN id").
    expect(first.filters.at(-1)).toMatchObject({ subprop_key: "step", subprop_op: "is not" });
    expect(first.filters.at(-1).subprop_value[0]).not.toMatch(/^\d+ \S+$/);
    // Every labeled screen of the production site.
    const screenFilters: { subprop_key: string; subprop_op: string }[] = JSON.parse(screens[0][1]).filters;
    expect(screenFilters.filter((f) => f.subprop_key === "step").every((f) => f.subprop_op === "is not")).toBe(true);
  });

  // The browser sent development's events (localhost, a tunnel) before it stopped measuring them.
  test("leaves development out of every figure, but the server's events", () => {
    const now = new Date("2026-11-25T09:07:00Z");
    const events = (query: [string, string][]) => query.filter(([key]) => /^e\d*$/.test(key)).map(([, value]) => JSON.parse(value));
    const queries = [
      ...Object.values(statsQueries(30, now)),
      ...AFTER_ONBOARDING_STEPS.flatMap((_, step) => [afterStepQuery(30, step, now), ...afterStepDevicesQueries(30, step, now)].map((query) => query.params)),
      screenTimeQuery(30, 0, false, now),
      screenTimeQuery(30, 6, false, now),
      screenTimeQuery(30, 34, true, now),
      answersQuery(30, "profil", now),
    ];
    const productionSite = { subprop_type: "event", subprop_key: PAGE_DOMAIN_PROPERTY, subprop_op: "is", subprop_value: [ANALYTICS_DOMAIN] };
    for (const event of queries.flatMap(events)) {
      if (event.event_type === ANALYTICS_EVENTS.subscriptionStarted) expect(event.filters ?? []).not.toContainEqual(productionSite);
      else expect(event.filters).toContainEqual(productionSite);
    }
  });
});

describe("queryCost", () => {
  const now = new Date("2026-12-07T17:00:00Z");

  // Amplitude answered "Exceeded concurrent limit with query of cost 2492" for this one.
  test("costs the 90-day funnel as Amplitude counted it", () => {
    expect(queryCost("/funnels", statsQueries(90, now).funnel)).toBe(2492);
  });

  test("counts each condition of the segment, each event and 4 per group-by", () => {
    const queries = statsQueries(30, now);
    // 29 days × (segment + robots + in-app browsers) × (1 event + 2 group-bys × 4).
    expect(queryCost("/events/segmentation", queries.screensOutsideApps)).toBe(29 * 3 * 9);
    expect(queryCost("/events/segmentation", queries.landingTotal)).toBe(29 * 2 * 1);
    // Two events, the first grouped by the answer.
    expect(queryCost("/events/segmentation", answersQuery(90, "profil", now))).toBe(89 * 2 * 6);
  });

  test("counts a shorter period as 7 days, and a query at least 10", () => {
    expect(queryCost("/events/segmentation", statsQueries(7, now).landingTotal)).toBe(7 * 2 * 1);
    const bare: [string, string][] = [["e", JSON.stringify({ event_type: "x" })], ["start", "20261207"], ["end", "20261207"]];
    expect(queryCost("/events/segmentation", bare)).toBe(10);
  });

  test("keeps the default 30-day page within Amplitude's limit, query by query, as the queue runs them", () => {
    const costs = Object.entries(statsQueries(30, now)).map(([name, params]) => queryCost(name === "funnel" ? "/funnels" : "/events/segmentation", params));
    // The first two together went over it: the page failed on opening.
    expect(costs[0] + costs[1]).toBeGreaterThan(1000);
    expect(Math.max(...costs)).toBeLessThanOrEqual(1000);
  });
});

describe("costQueue", () => {
  const gate = () => {
    let open!: () => void;
    const opened = new Promise<void>((resolve) => (open = resolve));
    return { opened, open };
  };
  const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

  test("runs queries together while their costs fit, then in the order asked", async () => {
    const inTurn = costQueue(1000);
    const started: string[] = [];
    const gates = { a: gate(), b: gate(), c: gate(), d: gate() };
    const run = (name: keyof typeof gates, cost: number) =>
      inTurn(cost, async () => {
        started.push(name);
        await gates[name].opened;
        return name;
      });

    const all = Promise.all([run("a", 300), run("b", 600), run("c", 600), run("d", 100)]);
    await settle();
    // c would go over the budget, and d waits behind it.
    expect(started).toEqual(["a", "b"]);

    gates.a.open();
    await settle();
    expect(started).toEqual(["a", "b"]);

    gates.b.open();
    await settle();
    expect(started).toEqual(["a", "b", "c", "d"]);

    gates.c.open();
    gates.d.open();
    expect(await all).toEqual(["a", "b", "c", "d"]);
  });

  test("runs a query costing more than the budget alone", async () => {
    const inTurn = costQueue(1000);
    const started: string[] = [];
    const gates = { big: gate(), small: gate() };
    const run = (name: keyof typeof gates, cost: number) =>
      inTurn(cost, async () => {
        started.push(name);
        await gates[name].opened;
      });

    const all = Promise.all([run("big", 2492), run("small", 14)]);
    await settle();
    expect(started).toEqual(["big"]);

    gates.big.open();
    await settle();
    expect(started).toEqual(["big", "small"]);
    gates.small.open();
    await all;
  });

  test("frees the query's cost when it fails", async () => {
    const inTurn = costQueue(1000);
    await expect(inTurn(900, async () => Promise.reject(new Error("refused")))).rejects.toThrow("refused");
    expect(await inTurn(900, async () => "ran")).toBe("ran");
  });
});

/** Amplitude's glob match, whole value: `?` one character, `*` any, `[0-2]` a range. */
const globMatches = (glob: string, value: string) =>
  new RegExp(`^${glob.replace(/[.+^${}()|\\]/g, "\\$&").replace(/\?/g, ".").replace(/\*/g, ".*")}$`).test(value);

describe("globsBelow", () => {
  const below = (n: number, value: number) => globsBelow(n).some((glob) => globMatches(glob, String(value)));

  test("matches every whole number below the limit, and none from it", () => {
    for (const n of [10, 100, 120, 133, 211]) {
      for (let value = 1; value < 400; value++) expect([n, value, below(n, value)]).toEqual([n, value, value < n]);
    }
  });

  test("writes the shortest globs", () => {
    expect(globsBelow(133)).toEqual(["?", "??", "1[0-2]?", "13[0-2]"]);
    expect(globsBelow(120)).toEqual(["?", "??", "1[0-1]?"]);
    expect(globsBelow(211)).toEqual(["?", "??", "1??", "20?", "210"]);
  });
});

describe("humanVisitors", () => {
  // The browsers of the landing page's visitors in Amplitude at the end of November 2026.
  const isRobot = (os: string) => humanVisitors(new Date("2026-12-01T12:00:00Z"))[0].values.some((glob) => globMatches(glob, os));

  test("leaves out the robots: outdated desktop browsers and those naming themselves", () => {
    for (const os of ["Chrome 117", "Edge 12", "Chrome 79", "Firefox 109", "HeadlessChrome 150", "Googlebot 2"]) {
      expect([os, isRobot(os)]).toEqual([os, true]);
    }
  });

  test("keeps the visitors, on phones whatever their version", () => {
    const visitors = ["Chrome 158", "Chrome 156", "Edge 158", "Firefox 161", "Chrome Mobile 136", "Chrome Mobile iOS 158"];
    for (const os of [...visitors, "Mobile Safari 18", "Mobile Safari 26", "Google 447", "Safari 18"]) {
      expect([os, isRobot(os)]).toEqual([os, false]);
    }
  });
});

// The browser's side of the same rule (client/src/lib/analytics.ts), on user agents.
describe("isRobotUserAgent", () => {
  const now = Date.UTC(2026, 11, 1);
  const windows = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko)";

  test("follows the browsers' versions: two years of releases", () => {
    expect(oldestUsedVersion("Chrome", now)).toBe(133);
    expect(oldestUsedVersion("Firefox", now)).toBe(133);
    expect(oldestUsedVersion("Chrome", Date.UTC(2027, 11, 1))).toBe(146);
  });

  test("tells the robots: outdated desktop browsers and those naming themselves", () => {
    const robots = [
      `${windows} Chrome/42.0.2311.135 Safari/537.36 Edge/12.246`,
      `${windows} Chrome/79.0.3945.130 Safari/537.36`,
      `${windows} Chrome/117.0.0.0 Safari/537.36`,
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:109.0) Gecko/20100101 Firefox/109.0",
      "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/150.0.0.0 Safari/537.36",
      "Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
    ];
    for (const userAgent of robots) expect([userAgent, isRobotUserAgent(userAgent, now)]).toEqual([userAgent, true]);
  });

  test("keeps the visitors, phones whatever their browser's version", () => {
    const visitors = [
      `${windows} Chrome/158.0.0.0 Safari/537.36`,
      `${windows} Chrome/158.0.0.0 Safari/537.36 Edg/158.0.0.0`,
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:161.0) Gecko/20100101 Firefox/161.0",
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15",
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
      "Mozilla/5.0 (Linux; Android 9; SM-G960F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/110.0.0.0 Mobile Safari/537.36",
      "Mozilla/5.0 (Linux; Android 12; CUBOT P60) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Mobile Safari/537.36",
    ];
    for (const userAgent of visitors) expect([userAgent, isRobotUserAgent(userAgent, now)]).toEqual([userAgent, false]);
  });
});

describe("periodRange", () => {
  test("covers the given number of days, today included", () => {
    expect(periodRange(7, new Date("2026-11-25T08:00:00Z"))).toEqual({ start: "20261119", end: "20261125" });
  });
});
