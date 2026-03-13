import type { AtRiskLearner } from "./types";

export function AtRiskLearnersPanel({ learners }: { learners: AtRiskLearner[] }) {
	return (
		<section className="relative overflow-hidden rounded-3xl border border-borderSoft bg-card p-6 shadow-sm backdrop-blur">
			<div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-rose-500/15 via-transparent to-rose-500/5" aria-hidden />
			<div className="relative flex items-center justify-between">
				<div>
					<p className="text-xs font-semibold uppercase tracking-wide text-rose-500 dark:text-rose-200">At-risk cohort</p>
					<h3 className="text-lg font-semibold text-foreground">{learners.length || "No"} learners need attention</h3>
				</div>
				<span className="text-xs text-muted">Sorted by lowest accuracy</span>
			</div>

			<ul className="relative mt-4 space-y-3">
				{learners.map((learner) => (
					<li
						key={learner.id}
						className="relative flex items-center justify-between overflow-hidden rounded-2xl border border-borderSoft bg-surfaceMuted px-4 py-3 transition hover:border-borderStrong"
					>
							<div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-rose-500/15 via-transparent to-transparent" aria-hidden />
							<div className="relative">
								<p className="text-sm font-semibold text-rose-600 dark:text-rose-100">{learner.name}</p>
								<p className="text-xs text-rose-500/80 dark:text-rose-100/70">
								{learner.cluster} cluster · {learner.streak}
							</p>
							</div>
							<div className="relative text-right">
								<p className="text-sm font-semibold text-foreground">{Math.round(learner.accuracy * 100)}%</p>
							<button
								type="button"
									className="mt-1 text-xs font-semibold text-rose-500 transition hover:text-rose-400 dark:text-rose-200 dark:hover:text-rose-100"
							>
								View profile →
							</button>
						</div>
					</li>
				))}
			</ul>
		</section>
	);
}
