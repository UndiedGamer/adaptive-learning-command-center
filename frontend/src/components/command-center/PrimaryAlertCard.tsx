"use client";

import clsx from "clsx";

import type { PrimaryAlert } from "./types";

const overlayGradients: Record<PrimaryAlert["status"], string> = {
	critical: "from-rose-500/20 via-rose-500/10 to-transparent",
	warning: "from-amber-400/20 via-amber-400/10 to-transparent",
	info: "from-sky-500/20 via-sky-500/10 to-transparent",
};

const badgeStyles: Record<PrimaryAlert["status"], string> = {
	critical: "bg-rose-400",
	warning: "bg-amber-300",
	info: "bg-sky-400",
};

export function PrimaryAlertCard({ alert }: { alert: PrimaryAlert | null }) {
	if (!alert) {
		return (
			<section className="relative overflow-hidden rounded-3xl border border-borderStrong bg-card p-6 shadow-lg backdrop-blur">
				<div className="pointer-events-none absolute inset-0 bg-hero-radial opacity-50" aria-hidden />
				<div className="relative flex items-center gap-3 text-sm text-muted">
					<span className="inline-flex h-2 w-2 rounded-full bg-emerald-400" aria-hidden />
					All systems stable. No critical alerts.
				</div>
			</section>
		);
	}

	return (
		<section className="relative overflow-hidden rounded-3xl border border-borderStrong bg-card p-6 shadow-lg transition-transform hover:-translate-y-0.5">
			<div className={clsx("pointer-events-none absolute inset-0 bg-gradient-to-br", overlayGradients[alert.status])} aria-hidden />
			<div className="relative flex items-center justify-between">
				<div className="flex items-center gap-3">
					<span className={clsx("inline-flex h-3 w-3 rounded-full", badgeStyles[alert.status])} aria-hidden />
					<p className="text-xs font-semibold uppercase tracking-wide text-muted">Live Alert</p>
				</div>
				<span className="text-xs text-muted">Last updated just now</span>
			</div>
			<div className="relative mt-3 space-y-2">
				<h2 className="text-2xl font-semibold leading-tight text-foreground">{alert.title}</h2>
				<p className="text-sm leading-relaxed text-muted">{alert.description}</p>
			</div>
			{alert.actionLabel ? (
				<button
					type="button"
					className="relative mt-5 inline-flex items-center gap-2 rounded-full border border-borderSoft bg-surfaceMuted px-4 py-2 text-xs font-semibold uppercase tracking-wide text-foreground transition hover:border-borderStrong hover:shadow-sm"
				>
					{alert.actionLabel}
				</button>
			) : null}
		</section>
	);
}
