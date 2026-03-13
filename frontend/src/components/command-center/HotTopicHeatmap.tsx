import clsx from "clsx";

import type { TopicHotspot } from "./types";

export function HotTopicHeatmap({ topics }: { topics: TopicHotspot[] }) {
	return (
		<section className="relative overflow-hidden rounded-3xl border border-borderSoft bg-card p-6 shadow-sm backdrop-blur">
			<div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-amber-400/20 via-amber-300/10 to-transparent" aria-hidden />
			<div className="relative flex items-center justify-between">
				<div>
					<p className="text-xs font-semibold uppercase tracking-wide text-amber-500 dark:text-amber-200">Topic heat</p>
					<h3 className="text-lg font-semibold text-foreground">Where learners are struggling</h3>
				</div>
				<span className="text-xs text-muted">Struggle rate vs. last pulse</span>
			</div>

			<ul className="relative mt-4 space-y-3">
				{topics.map((topic) => (
					<li key={topic.topic} className="relative space-y-2 overflow-hidden rounded-2xl border border-borderSoft bg-surfaceMuted p-4">
						<div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-amber-400/15 via-transparent to-transparent" aria-hidden />
						<div className="relative flex items-center justify-between text-sm font-semibold text-foreground">
							<span>{topic.topic}</span>
							<span>{Math.round(topic.struggleRate * 100)}%</span>
						</div>
						<div className="relative h-2.5 w-full overflow-hidden rounded-full bg-background">
							<div
								className={clsx(
									"h-full rounded-full",
									topic.change >= 0 ? "bg-rose-400" : "bg-emerald-400"
								)}
								style={{ width: `${Math.min(topic.struggleRate * 100, 100)}%` }}
							/>
						</div>
						<p className="relative text-xs text-muted">
							{topic.change >= 0 ? "▲" : "▼"} {Math.abs(topic.change * 100).toFixed(1)} pts over last 15 minutes
						</p>
					</li>
				))}
			</ul>
		</section>
	);
}
