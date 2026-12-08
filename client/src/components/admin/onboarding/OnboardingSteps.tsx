import { Fragment, useState } from "react";
import type { AdminOnboardingStats, DeviceCounts, OnboardingStatsPeriod } from "@shared/admin";
import { formatCount, formatRate } from "@/components/revenue/stats";
import { cn } from "@/lib/utils";
import { screenName } from "./screen-names";
import { StepDrawer } from "./StepDrawer";

/** How many of the biggest drops are flagged, among those losing at least MIN_FLAGGED_LOSS of the step before. */
const FLAGGED_DROPS = 3;
const MIN_FLAGGED_LOSS = 0.1;

/**
 * A row of the list: the landing page, then each position of the onboarding (its screens: one, or its
 * branches), then each step after it (the paywall, its offers, the checkout, the subscription).
 */
export type StepRow = {
  key: string;
  kind: "landing" | "screen" | "after";
  /** The screen's position in the onboarding; null for the landing page and the steps after it. */
  number: number | null;
  names: string[];
  users: number;
  /** Per kind of device; null for a step after the onboarding, read when its drawer opens. */
  devices: DeviceCounts | null;
  variants: { stepId: string; name: string; users: number }[];
  /** A step after the onboarding: its index in AFTER_ONBOARDING_STEPS, and the median time from it to the next one. */
  after: { step: number; medianSeconds: number | null } | null;
};

type StepsStats = Pick<AdminOnboardingStats, "landing" | "screens" | "afterOnboarding">;

function stepRows({ landing, screens, afterOnboarding }: StepsStats): StepRow[] {
  return [
    {
      key: "landing",
      kind: "landing",
      number: null,
      names: ["Landing"],
      users: landing.users,
      devices: landing.devices,
      variants: [],
      after: null,
    },
    ...screens.map((screen): StepRow => {
      const variants = screen.variants.map((variant) => ({ ...variant, name: screenName(variant.stepId) }));
      return {
        key: `screen-${screen.number}`,
        kind: "screen",
        number: screen.number,
        names: variants.map((variant) => variant.name),
        users: screen.users,
        devices: screen.devices,
        variants,
        after: null,
      };
    }),
    ...afterOnboarding.map(
      (stat, step): StepRow => ({
        key: `after-${step}`,
        kind: "after",
        number: null,
        names: [stat.label],
        users: stat.users,
        devices: null,
        variants: [],
        after: { step, medianSeconds: stat.medianSeconds },
      }),
    ),
  ];
}

/**
 * The rows that lose the most visitors compared with the row before (in visitors, not %): their index
 * → rank. A small share lost is left out, however many visitors: one visitor in ten is noise.
 */
function biggestDrops(rows: StepRow[]): Map<number, number> {
  const drops = rows
    .map((row, index) => ({ index, before: index > 0 ? rows[index - 1].users : 0, lost: index > 0 ? rows[index - 1].users - row.users : 0 }))
    .filter((drop) => drop.lost > 0 && drop.lost / drop.before >= MIN_FLAGGED_LOSS)
    // As many visitors lost: the bigger share first.
    .sort((a, b) => b.lost - a.lost || b.lost / b.before - a.lost / a.before)
    .slice(0, FLAGGED_DROPS);
  return new Map(drops.map((drop, rank) => [drop.index, rank + 1]));
}

function StepLabel({ row }: { row: StepRow }) {
  return (
    <span className="flex min-w-0 items-baseline gap-2 text-sm" title={row.names.join(" / ")}>
      <span className="w-5 shrink-0 text-xs font-medium tabular-nums text-muted-foreground">
        {row.number !== null ? String(row.number).padStart(2, "0") : ""}
      </span>
      <span className="truncate">{row.names[0]}</span>
      {row.names.length > 1 && (
        <span className="shrink-0 text-xs text-muted-foreground">
          +{row.names.length - 1} variante{row.names.length > 2 ? "s" : ""}
        </span>
      )}
    </span>
  );
}

/**
 * The landing page, every screen of the onboarding, then the steps after it up to the subscription, in
 * order: the visitors who reached it (a bar against the landing page's) and the share of the step
 * before who did; the biggest drops in red. A click on a step opens it in a drawer (StepDrawer): who
 * left there, the time spent on it, its answers, its figures per kind of device.
 */
export function OnboardingSteps({ days, ...props }: StepsStats & { days: OnboardingStatsPeriod }) {
  const rows = stepRows(props);
  const drops = biggestDrops(rows);
  const first = rows[0].users || Math.max(...rows.map((row) => row.users), 0);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const found = rows.findIndex((row) => row.key === openKey);
  const open = found >= 0 ? found : null;

  return (
    <>
      <section className="card-3d p-5 sm:p-6" aria-labelledby="onboarding-steps-title">
        <h2 id="onboarding-steps-title" className="text-base font-semibold">
          Étape par étape
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Les visiteurs arrivés à chaque étape, de la landing à l'abonnement, et la part de ceux de l'étape d'avant. Les
          plus grosses chutes sont en rouge. Clique sur une étape pour voir son détail : le temps passé, les réponses, les
          appareils.
        </p>

        {props.screens.length === 0 && rows[0].users === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">Aucun écran vu sur cette période.</p>
        ) : (
          <ol className="mt-4 space-y-0.5">
            {rows.map((row, index) => {
              const previous = rows[index - 1];
              const isSelected = index === open;
              const flagged = drops.has(index);
              const startsAfter = row.kind === "after" && previous?.kind !== "after";

              return (
                <Fragment key={row.key}>
                  {startsAfter && (
                    <li
                      role="presentation"
                      className="px-2 pb-1 pt-4 text-xs font-medium uppercase tracking-wide text-muted-foreground"
                    >
                      Après l'onboarding
                    </li>
                  )}
                  <li>
                    <button
                      type="button"
                      onClick={() => setOpenKey(row.key)}
                      aria-haspopup="dialog"
                      className={cn(
                        "grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 rounded-lg px-2 py-2 text-left transition-colors",
                        "sm:grid-cols-[minmax(0,15rem)_minmax(0,1fr)_5rem] sm:py-2.5",
                        "hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        isSelected && "bg-muted/60",
                      )}
                    >
                      <span className="col-start-1 row-start-1 min-w-0">
                        <StepLabel row={row} />
                      </span>
                      <span className="col-span-2 col-start-1 row-start-2 h-2 overflow-hidden rounded-full bg-muted sm:col-span-1 sm:col-start-2 sm:row-start-1">
                        <span
                          className={cn(
                            "block h-full rounded-full transition-colors",
                            isSelected ? "bg-foreground" : "bg-muted-foreground/45",
                          )}
                          style={{ width: `${first ? Math.min((row.users / first) * 100, 100) : 0}%` }}
                        />
                      </span>
                      <span className="col-start-2 row-start-1 text-right sm:col-start-3">
                        <span className="block text-sm font-medium tabular-nums">{formatCount(row.users)}</span>
                        {previous && (
                          <span
                            className={cn(
                              "block text-xs tabular-nums",
                              flagged ? "font-semibold text-destructive" : "text-muted-foreground",
                            )}
                          >
                            {previous.users ? formatRate(row.users / previous.users) : "—"}
                          </span>
                        )}
                      </span>
                    </button>
                  </li>
                </Fragment>
              );
            })}
          </ol>
        )}
      </section>

      <StepDrawer
        days={days}
        rows={rows}
        index={open}
        drops={drops}
        onIndexChange={(index) => setOpenKey(index === null ? null : rows[index].key)}
      />
    </>
  );
}
