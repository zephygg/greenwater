"use client";

import Link from "next/link";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { clock, ZONE_LABEL } from "@/lib/format";
import { complianceRate } from "@/lib/stats";
import { formatOutlier } from "@/lib/units";
import { useGreenhouse } from "./provider";

export function AlertsScreen() {
  const { data } = useGreenhouse();
  if (!data) return null;

  const { settings, outliers, current } = data;
  const activeAlerts = data.currentOutliers ?? [];
  const pastAlerts = outliers.filter((item) => item.recordedAt !== current.recordedAt);
  const uniqueParameters = new Set(outliers.map((item) => item.parameter)).size;
  const inRangePct = complianceRate(data.history, settings);

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Live out-of-range alerts and historical anomalies evaluated against your active greenhouse settings.
      </p>

      <section className="grid grid-cols-3 gap-2 rounded-3xl bg-card p-3.5 ring-1 ring-border">
        <div className="px-1">
          <p className="text-[11px] text-muted-foreground">Active now</p>
          <p className={`font-display mt-0.5 text-xl tabular-nums ${activeAlerts.length > 0 ? "text-amber" : "text-leaf"}`}>
            {activeAlerts.length}
          </p>
        </div>
        <div className="px-1">
          <p className="text-[11px] text-muted-foreground">Sensors affected</p>
          <p className="font-display mt-0.5 text-xl tabular-nums">{uniqueParameters}</p>
        </div>
        <div className="px-1">
          <p className="text-[11px] text-muted-foreground">8d in-range</p>
          <p className="font-display mt-0.5 text-xl tabular-nums">{inRangePct}%</p>
        </div>
      </section>

      {/* Active Right Now Section */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-medium tracking-wider text-muted-foreground uppercase">Active Right Now</h2>
          <div className="flex gap-1.5">
            <Button asChild variant="outline" size="sm">
              <Link href="/devices">Devices</Link>
            </Button>
            <Button asChild variant="ghost" size="sm">
              <Link href="/settings">Thresholds</Link>
            </Button>
          </div>
        </div>

        {activeAlerts.length === 0 ? (
          <div className="flex items-center gap-2.5 rounded-3xl bg-card p-4 text-sm ring-1 ring-border">
            <CheckCircle2 className="size-4 shrink-0 text-leaf" />
            <span>All 8 sensors are currently inside safe limits.</span>
          </div>
        ) : (
          <ul className="space-y-2">
            {activeAlerts.map((item) => {
              const fmt = formatOutlier(item, settings.units);
              return (
                <li
                  key={`active-${item.recordedAt}-${item.parameter}`}
                  className="rounded-3xl bg-[#3a2412] p-4 ring-1 ring-amber"
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="size-4 text-amber" />
                      <h3 className="text-sm font-semibold">{item.parameter}</h3>
                    </div>
                    <p className="font-display text-2xl tabular-nums">
                      {fmt.valueText}
                      <span className="ml-1 font-sans text-sm text-amber/80">{fmt.unitText}</span>
                    </p>
                  </div>
                  <p className="mt-1 text-sm text-amber">{fmt.noteText}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Current reading · {clock(item.recordedAt)} · {ZONE_LABEL}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Historical Log Section */}
      <div className="space-y-2">
        <h2 className="text-xs font-medium tracking-wider text-muted-foreground uppercase">
          Historical Outlier Log ({pastAlerts.length})
        </h2>
        {pastAlerts.length === 0 ? (
          <p className="rounded-3xl bg-card p-4 text-sm ring-1 ring-border">
            No past readings outside the current thresholds.
          </p>
        ) : (
          <ul className="space-y-2">
            {pastAlerts.map((item) => {
              const fmt = formatOutlier(item, settings.units);
              return (
                <li key={`${item.recordedAt}-${item.parameter}`} className="rounded-3xl bg-card p-4 ring-1 ring-amber/60">
                  <div className="flex items-baseline justify-between gap-3">
                    <h3 className="text-sm font-semibold">{item.parameter}</h3>
                    <p className="font-display text-2xl tabular-nums">
                      {fmt.valueText}
                      <span className="ml-1 font-sans text-sm text-muted-foreground">{fmt.unitText}</span>
                    </p>
                  </div>
                  <p className="mt-1 text-sm text-amber">{fmt.noteText}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {clock(item.recordedAt)} · {ZONE_LABEL}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
