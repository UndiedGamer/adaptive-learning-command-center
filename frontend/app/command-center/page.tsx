"use client";

import { AtRiskLearnersPanel } from "@/components/command-center/AtRiskLearnersPanel";
import { HotTopicHeatmap } from "@/components/command-center/HotTopicHeatmap";
import { MetricTile } from "@/components/command-center/MetricTile";
import { MomentumCarousel } from "@/components/command-center/MomentumCarousel";
import { PrimaryAlertCard } from "@/components/command-center/PrimaryAlertCard";
import { VelocitySparkline } from "@/components/command-center/VelocitySparkline";
import type { CohortPulseSnapshot } from "@/components/command-center/types";
import { useCohortPulse } from "@/hooks/useCohortPulse";
import { useCohortPulseRealtime } from "@/hooks/useCohortPulseRealtime";

const mockSnapshot: CohortPulseSnapshot = {
	generatedAt: new Date().toISOString(),
	primaryAlert: {
		status: "critical",
		title: "Geometry mastery dipped below 45%",
		description: "Five learners struggled on the latest concept check. Consider launching the Geometry Rescue protocol for small-group reteach.",
		actionLabel: "Open intervention toolkit",
	},
	metrics: [
		{ label: "Active learners", value: "18", deltaLabel: "+4 vs 10m", trend: "up" },
		{ label: "Avg accuracy", value: "72%", deltaLabel: "-6 pts", trend: "down" },
		{ label: "Hints dispensed", value: "41", deltaLabel: "+9", trend: "up" },
		{ label: "Sessions logged", value: "56", deltaLabel: "Stable", trend: "steady" },
	],
	atRiskLearners: [
		{ id: 1, name: "Rahul", cluster: "Foundations", accuracy: 0.41, streak: "3 struggles" },
		{ id: 2, name: "Aisha", cluster: "Conceptual", accuracy: 0.47, streak: "2 struggles" },
		{ id: 3, name: "Maya", cluster: "Applied", accuracy: 0.5, streak: "Needs review" },
	],
	topicHotspots: [
		{ topic: "Geometry · Angles", struggleRate: 0.62, change: 0.18 },
		{ topic: "Fractions · Comparison", struggleRate: 0.48, change: 0.04 },
		{ topic: "Measurement · Volume", struggleRate: 0.37, change: -0.06 },
	],
	momentumLeaders: [
		{ id: 10, name: "Diego", change: 0.12, summary: "Climbed 12 pts after targeted hints" },
		{ id: 11, name: "Linh", change: 0.09, summary: "Maintained 3-session accuracy streak" },
	],
	velocitySeries: Array.from({ length: 12 }).map((_, index) => ({
		timestamp: `${index * 5}m`,
		sessions: 10 + Math.round(Math.sin(index / 2) * 4 + index * 0.8),
	})),
};


export default function CommandCenterPage() {
	const { snapshot, isLoading, isError } = useCohortPulse();
	const { status: realtimeStatus } = useCohortPulseRealtime();
	const data = snapshot ?? mockSnapshot;

	return (
		<div className="relative min-h-screen overflow-hidden bg-background text-foreground">
			<div className="pointer-events-none absolute inset-0 bg-hero-conic opacity-70" aria-hidden />
			<div className="pointer-events-none absolute inset-x-0 top-0 h-[420px] bg-gradient-to-b from-primary-500/25 via-primary-500/5 to-transparent" aria-hidden />
			<header className="relative border-b border-borderStrong bg-surfaceMuted px-6 py-6 backdrop-blur">
				<div className="mx-auto flex w-full max-w-6xl flex-col gap-3 md:flex-row md:items-end md:justify-between">
					<div>
						<p className="text-xs font-semibold uppercase tracking-[0.4em] text-muted">Cohort Pulse</p>
						<h1 className="text-4xl font-semibold tracking-tight">Command Center</h1>
					</div>
					<div className="flex items-center gap-4 text-xs text-muted">
						<span className="inline-flex items-center gap-2 rounded-full border border-borderSoft bg-surfaceMuted px-3 py-1 font-semibold">
							<span className="flex h-2 w-2 animate-pulse rounded-full bg-emerald-400" aria-hidden />
							Live feed
							<span className="text-[0.65rem] uppercase tracking-[0.25em] text-muted">
								{realtimeStatus === "open"
									? "streaming"
									: realtimeStatus === "connecting"
										? "syncing"
										: realtimeStatus === "error"
											? "fallback"
											: "idle"}
							</span>
						</span>
						{isLoading ? (
							<span>Updating…</span>
						) : (
							<span>Updated {new Date(data.generatedAt).toLocaleTimeString()}</span>
						)}
					</div>
				</div>
			</header>

			<main className="relative mx-auto flex w-full max-w-6xl flex-col gap-8 px-6 py-10">
				{isError ? (
					<div className="rounded-3xl border border-rose-400/50 bg-gradient-to-br from-rose-500/15 via-rose-500/10 to-transparent p-6 text-rose-900 shadow-lg dark:text-rose-100">
						<p className="text-sm font-semibold">We lost the live feed.</p>
						<p className="mt-1 text-xs text-rose-700 dark:text-rose-200/80">
							Trying again automatically. Displaying cached snapshot.
						</p>
					</div>
				) : null}

				<PrimaryAlertCard alert={data.primaryAlert} />

				<section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
					{data.metrics.map((metric: CohortPulseSnapshot["metrics"][number]) => (
						<MetricTile key={metric.label} metric={metric} />
					))}
				</section>

				<section className="grid gap-6 xl:grid-cols-5">
					<div className="xl:col-span-2">
						<AtRiskLearnersPanel learners={data.atRiskLearners} />
					</div>
					<div className="grid gap-6 xl:col-span-3">
						<HotTopicHeatmap topics={data.topicHotspots} />
						<MomentumCarousel leaders={data.momentumLeaders} />
					</div>
				</section>

				<VelocitySparkline series={data.velocitySeries} />
			</main>
		</div>
	);
}
