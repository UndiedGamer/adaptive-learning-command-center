import clsx from "clsx";
import type { ReactNode } from "react";

interface StatCardProps {
	title: string;
	value: string;
	subtitle?: string;
	icon?: ReactNode;
	variant?: "default" | "accent";
}

export function StatCard({ title, value, subtitle, icon, variant = "default" }: StatCardProps) {
	return (
		<div
			className={clsx(
				"group relative overflow-hidden rounded-2xl border border-border bg-card p-5 shadow-sm transition hover:shadow-lg",
				variant === "accent" && "border-primary/30 bg-gradient-to-br from-primaryHighlight via-card to-card"
			)}
		>
			<div className="pointer-events-none absolute inset-0 opacity-0 transition group-hover:opacity-100" aria-hidden>
				<div className="absolute -inset-32 bg-hero-conic blur-3xl" />
			</div>
			<div className="flex items-start justify-between gap-4">
				<div>
					<div className="text-xs font-semibold uppercase tracking-[0.2em] text-muted">{title}</div>
					<div className="mt-2 font-display text-3xl font-semibold text-foreground">{value}</div>
				</div>
				{icon ? <div className="text-2xl transition group-hover:scale-110" aria-hidden>{icon}</div> : null}
			</div>
			{subtitle ? <div className="mt-3 text-sm text-muted">{subtitle}</div> : null}
		</div>
	);
}
