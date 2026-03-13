import type { MomentumEntry } from "./types";

export function MomentumCarousel({ leaders }: { leaders: MomentumEntry[] }) {
	return (
		<section className="relative overflow-hidden rounded-3xl border border-borderSoft bg-card p-6 shadow-sm backdrop-blur">
			<div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-emerald-400/18 via-emerald-400/10 to-transparent" aria-hidden />
			<div className="relative flex items-center justify-between">
				<div>
					<p className="text-xs font-semibold uppercase tracking-wide text-emerald-500 dark:text-emerald-200">Momentum watch</p>
					<h3 className="text-lg font-semibold text-foreground">Learners gaining traction</h3>
				</div>
				<span className="text-xs text-muted">Change in accuracy last 3 sessions</span>
			</div>

			<div className="relative mt-5 grid gap-3 sm:grid-cols-2">
				{leaders.map((leader) => (
					<div key={leader.id} className="relative overflow-hidden rounded-2xl border border-borderSoft bg-surfaceMuted p-4 transition hover:border-borderStrong">
						<div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-emerald-400/18 via-transparent to-transparent" aria-hidden />
						<p className="relative text-sm font-semibold text-foreground">{leader.name}</p>
						<p className="relative mt-1 text-xs text-muted">{leader.summary}</p>
						<p className="relative mt-3 inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-200">
							▲ {Math.round(leader.change * 100)} pts momentum
						</p>
					</div>
				))}
			</div>
		</section>
	);
}
