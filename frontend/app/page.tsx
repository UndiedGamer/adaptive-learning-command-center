"use client";

import Link from "next/link";
import { useMemo } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { fetchLearners } from "@/api/learners";
import { fetchSessions } from "@/api/sessions";
import { ClusterDistribution } from "@/components/dashboard/ClusterDistribution";
import { StatCard } from "@/components/dashboard/StatCard";
import { formatDate, formatDuration, formatPercent } from "@/lib/format";
import { useCohortPulseRealtime } from "@/hooks/useCohortPulseRealtime";

export default function DashboardPage() {
	useCohortPulseRealtime();
	const {
		data: learners = [],
		isLoading: learnersLoading,
		isError: learnersError,
	} = useQuery({
		queryKey: ["learners"],
		queryFn: fetchLearners,
		staleTime: 5_000,
		refetchInterval: 5_000,
		placeholderData: keepPreviousData,
		refetchOnWindowFocus: false,
	});

	const {
		data: recentSessions = [],
		isLoading: sessionsLoading,
		isError: sessionsError,
	} = useQuery({
		queryKey: ["sessions", { limit: 6 }],
		queryFn: () => fetchSessions({ limit: 6 }),
		staleTime: 5_000,
		refetchInterval: 5_000,
		placeholderData: keepPreviousData,
		refetchOnWindowFocus: false,
	});

	const stats = useMemo(() => {
		if (!learners.length) {
			return {
				totalLearners: 0,
				avgAccuracy: "–",
				supportingCluster: 0,
				clusterData: [] as { cluster: string; value: number }[],
			};
		}

		const totalLearners = learners.length;
		const accuracies = learners
			.map((learner) => learner.last_accuracy ?? 0)
			.filter((value) => value > 0);
		const avgAccuracy = accuracies.length
			? formatPercent(accuracies.reduce((sum, value) => sum + value, 0) / accuracies.length, 1)
			: "–";

		const clusterCounts = new Map<string, number>();
		for (const learner of learners) {
			const cluster = learner.last_cluster ?? "unprofiled";
			clusterCounts.set(cluster, (clusterCounts.get(cluster) ?? 0) + 1);
		}

		const clusterData = Array.from(clusterCounts.entries()).map(([cluster, value]) => ({
			cluster,
			value,
		}));

		return {
			totalLearners,
			avgAccuracy,
			clusterData,
			supportingCluster: clusterCounts.get("struggling") ?? 0,
		};
	}, [learners]);

	return (
		<main className="space-y-10">
			<section className="relative overflow-hidden rounded-3xl border border-border bg-card p-8 shadow-glow">
				<div className="pointer-events-none absolute inset-0">
					<div className="absolute -inset-32 bg-hero-conic opacity-70 blur-3xl" />
					<div className="absolute bottom-0 right-0 h-48 w-48 rounded-full bg-primaryHighlight blur-3xl" />
				</div>
				<div className="relative flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
					<div className="space-y-4">
						<p className="text-xs font-semibold uppercase tracking-[0.35em] text-primary-500">
							Adaptive Learning Studio
						</p>
						<h1 className="font-display text-3xl font-semibold text-foreground sm:text-4xl">
							Personalization Control Center
						</h1>
						<p className="max-w-2xl text-sm text-muted sm:text-base">
							Run diagnostics on learner progress, surface the right resources, and log learning sessions in one place.
						</p>
					</div>
					<Link
						href="/learners"
						className="relative inline-flex items-center gap-2 rounded-full bg-primary-600 px-5 py-2 text-sm font-semibold text-white shadow-lg shadow-primary/30 transition hover:-translate-y-0.5 hover:bg-primary-500"
					>
						Manage learners →
					</Link>
				</div>
			</section>

			<section>
				<h2 className="text-lg font-semibold text-foreground">Live indicators</h2>
				<p className="text-sm text-muted">Snapshot of current learner performance and support needs.</p>
				<div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
					<StatCard
						title="Active learners"
						value={learnersLoading ? "…" : String(stats.totalLearners)}
						subtitle="Learners tracked in the past 24 hours"
						icon="👥"
					/>
					<StatCard
						title="Average accuracy"
						value={learnersLoading ? "…" : stats.avgAccuracy}
						subtitle="Rolling average across last completed session"
						icon="🎯"
					/>
					<StatCard
						title="Support-intensive learners"
						value={learnersLoading ? "…" : String(stats.supportingCluster)}
						subtitle="Currently flagged as struggling"
						icon="🛟"
					/>
					<StatCard
						title="Recent sessions logged"
						value={sessionsLoading ? "…" : String(recentSessions.length)}
						subtitle="Past few activities across the cohort"
						icon="🗓️"
					/>
				</div>
			</section>

			<section className="grid gap-6 lg:grid-cols-2">
				<div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
					<div className="flex items-center justify-between">
						<h3 className="text-base font-semibold text-foreground">Cluster distribution</h3>
						<span className="text-xs font-medium uppercase tracking-wide text-muted">
							Profiles
						</span>
					</div>
					<div className="mt-4">
						{learnersLoading ? (
							<div className="flex h-64 items-center justify-center text-muted">Loading…</div>
						) : stats.clusterData.length ? (
							<ClusterDistribution data={stats.clusterData} />
						) : (
							<div className="flex h-64 items-center justify-center text-muted">
								No profiles yet
							</div>
						)}
					</div>
				</div>

				<div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
					<div className="flex items-center justify-between">
						<h3 className="text-base font-semibold text-foreground">Recent sessions</h3>
						<Link href="/sessions" className="text-sm font-semibold text-primary-500 hover:text-primary-400">
							View all
						</Link>
					</div>
					<div className="mt-4 overflow-x-auto">
						<table className="min-w-full divide-y divide-borderSoft text-left text-sm">
							<thead className="text-xs uppercase tracking-wide text-muted">
								<tr>
									<th className="px-3 py-2">Learner</th>
									<th className="px-3 py-2">Content</th>
									<th className="px-3 py-2">Score</th>
									<th className="px-3 py-2">Time</th>
									<th className="px-3 py-2">Logged</th>
								</tr>
							</thead>
							<tbody className="divide-y divide-borderSoft text-muted">
								{sessionsLoading ? (
									<tr>
										<td colSpan={5} className="px-3 py-6 text-center text-muted">
											Loading…
										</td>
									</tr>
								) : sessionsError ? (
									<tr>
										<td colSpan={5} className="px-3 py-6 text-center text-rose-400">
											Failed to load sessions
										</td>
									</tr>
								) : recentSessions.length ? (
									recentSessions.map((session) => (
										<tr key={session.id}>
											<td className="whitespace-nowrap px-3 py-3 font-medium">
												<Link
													href={`/learners/${session.learner_id}`}
													className="text-primary-500 hover:text-primary-400"
												>
													{session.learner_name}
												</Link>
											</td>
											<td className="px-3 py-3">
												<div className="font-medium text-foreground">{session.content_title}</div>
												<div className="text-xs uppercase tracking-wide text-muted">
													{session.content_topic} · {session.difficulty_presented}
												</div>
											</td>
											<td className="px-3 py-3 font-medium text-foreground">
												{formatPercent(session.score, 0)}
											</td>
											<td className="px-3 py-3 text-muted">
												{formatDuration(session.time_spent_seconds)}
											</td>
											<td className="whitespace-nowrap px-3 py-3 text-muted">
												{formatDate(session.completed_at)}
											</td>
										</tr>
									))
								) : (
									<tr>
										<td colSpan={5} className="px-3 py-6 text-center text-muted">
											No sessions logged yet
										</td>
									</tr>
								)}
							</tbody>
						</table>
					</div>
				</div>
			</section>

			{learnersError ? (
				<div className="rounded-xl border border-rose-400/40 bg-rose-500/10 p-4 text-rose-400">
					Failed to load learners. Please verify the backend service is running.
				</div>
			) : null}
		</main>
	);
}
