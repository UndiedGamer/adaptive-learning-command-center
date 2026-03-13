import clsx from "clsx";

import type { PulseMetric } from "./types";

const trendColors: Record<PulseMetric["trend"], string> = {
	up: "text-emerald-400",
	down: "text-rose-400",
	steady: "text-muted",
};

const trendSymbols: Record<PulseMetric["trend"], string> = {
	up: "▲",
	down: "▼",
	steady: "▬",
};

const overlayGradients: Record<PulseMetric["trend"], string> = {
	up: "from-emerald-400/20 via-emerald-400/10 to-transparent",
	down: "from-rose-400/20 via-rose-400/10 to-transparent",
	steady: "from-primary-500/15 via-primary-500/8 to-transparent",
};

export function MetricTile({ metric }: { metric: PulseMetric }) {
	return (
		<div className="relative overflow-hidden rounded-2xl border border-borderSoft bg-card p-5 shadow-sm transition hover:-translate-y-0.5">
			<div className={clsx("pointer-events-none absolute inset-0 bg-gradient-to-br", overlayGradients[metric.trend])} aria-hidden />
			<p className="relative text-xs font-semibold uppercase tracking-wide text-muted">{metric.label}</p>
			<p className="relative mt-2 text-3xl font-semibold text-foreground">{metric.value}</p>
			{metric.deltaLabel ? (
				<div className={clsx("relative mt-3 text-xs font-semibold", trendColors[metric.trend])}>
					<span aria-hidden>{trendSymbols[metric.trend]}</span> {metric.deltaLabel}
				</div>
			) : null}
		</div>
	);
}
