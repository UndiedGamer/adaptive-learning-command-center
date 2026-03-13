"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { fetchContent } from "@/api/content";
import {
	fetchLearnerNextContent,
	fetchLearnerProfile,
	fetchLearnerRecommendations,
} from "@/api/learners";
import { recordSession } from "@/api/sessions";
import { formatDate, formatDuration, formatPercent } from "@/lib/format";

export default function LearnerDetailPage() {
	const params = useParams();
	const router = useRouter();
	const queryClient = useQueryClient();

	const learnerId = useMemo(() => {
		const raw = params?.id;
		return raw ? Number(Array.isArray(raw) ? raw[0] : raw) : NaN;
	}, [params]);

	const {
		data: learnerResponse,
		isLoading,
		isError,
	} = useQuery({
		enabled: Number.isFinite(learnerId),
		queryKey: ["learners", learnerId, "profile"],
		queryFn: () => fetchLearnerProfile(learnerId),
	});

	const { data: recommendations } = useQuery({
		enabled: Number.isFinite(learnerId),
		queryKey: ["learners", learnerId, "recommendations"],
		queryFn: () => fetchLearnerRecommendations(learnerId),
	});

	const { data: contentCatalog = [] } = useQuery({
		queryKey: ["content"],
		queryFn: fetchContent,
	});

	const nextContentMutation = useMutation({
		mutationFn: () => fetchLearnerNextContent(learnerId),
	});

	const fastSessionMutation = useMutation({
		mutationFn: (payload: { content_id: number; outcome: "success" | "struggle" }) =>
			recordSession({
				learner_id: learnerId,
				content_id: payload.content_id,
				score: payload.outcome === "success" ? 0.92 : 0.35,
				time_spent_seconds: payload.outcome === "success" ? 55 : 190,
				hints_used: payload.outcome === "success" ? 0 : 3,
			}),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ["learners", learnerId, "profile"] });
			queryClient.invalidateQueries({ queryKey: ["learners", learnerId, "recommendations"] });
			queryClient.invalidateQueries({ queryKey: ["sessions"] });
		},
	});

	if (!Number.isFinite(learnerId)) {
		router.replace("/learners");
		return null;
	}

	if (isLoading) {
		return <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">Loading profile…</div>;
	}

	if (isError || !learnerResponse) {
		return (
			<div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-rose-600">
				Failed to load learner profile. Return to {" "}
				<Link href="/learners" className="font-semibold text-rose-700">
					Learners list
				</Link>
				s.
			</div>
		);
	}

	const { learner, profile } = learnerResponse;
	const recentTopics = profile.recent_topics.slice(0, 5);

	return (
		<main className="space-y-8">
			<section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
				<div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
					<div>
						<div className="text-sm font-semibold uppercase tracking-wide text-primary-600">Learner Profile</div>
						<h1 className="text-3xl font-bold text-slate-900">{learner.name}</h1>
						<p className="text-sm text-slate-500">
							{learner.grade_level ?? "Grade level not set"} · Joined {formatDate(learner.created_at)}
						</p>
					</div>
					<div className="flex gap-3">
						<button
							type="button"
							onClick={() => nextContentMutation.mutate()}
							disabled={nextContentMutation.isPending}
							className="inline-flex items-center gap-2 rounded-lg border border-primary-200 bg-primary-50 px-4 py-2 text-sm font-semibold text-primary-700 transition hover:bg-primary-100 disabled:opacity-60"
						>
							{nextContentMutation.isPending ? "Fetching…" : "Refresh next content"}
						</button>
						<button
							type="button"
							disabled={fastSessionMutation.isPending || contentCatalog.length === 0}
							onClick={() => {
								const contentId = contentCatalog[0]?.id;
								if (contentId) {
									fastSessionMutation.mutate({ content_id: contentId, outcome: "success" });
								}
							}}
							className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-60"
						>
							Quick success log
						</button>
					</div>
				</div>
			</section>

			<section className="grid gap-6 lg:grid-cols-2">
				<div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
					<h2 className="text-lg font-semibold text-slate-900">Performance summary</h2>
					<div className="mt-4 grid gap-4 sm:grid-cols-2">
						<Metric label="Cluster" value={profile.cluster} />
						<Metric label="Accuracy" value={formatPercent(profile.accuracy, 1)} />
						<Metric label="Avg time per activity" value={formatDuration(Math.round(profile.avg_time_seconds))} />
						<Metric label="Hint usage" value={formatPercent(profile.hint_rate, 1)} />
						<Metric label="Sessions completed" value={String(profile.sessions_completed)} />
						<Metric label="Mastery score" value={formatPercent(profile.mastery_score, 0)} />
					</div>
					{recentTopics.length ? (
						<div className="mt-6">
							<h3 className="text-sm font-semibold text-slate-900">Recent focus areas</h3>
							<div className="mt-2 flex flex-wrap gap-2">
								{recentTopics.map((topic) => (
									<span key={topic} className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
										{topic}
									</span>
								))}
							</div>
						</div>
					) : null}
				</div>

				<div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
					<h2 className="text-lg font-semibold text-slate-900">Narrative insight</h2>
					<p className="mt-3 text-sm leading-relaxed text-slate-600">{profile.narrative}</p>
					<div className="mt-6 rounded-xl border border-slate-100 bg-slate-50 p-4 text-sm text-slate-600">
						<p className="font-semibold text-slate-900">Suggested next steps</p>
						<ul className="mt-2 list-disc space-y-1 pl-5">
							<li>Review recommended resources below.</li>
							<li>Log a session after the learner attempts the next activity.</li>
							<li>Monitor hint usage to calibrate support level.</li>
						</ul>

						<button
							type="button"
							onClick={() =>
								fastSessionMutation.mutate({
									content_id: contentCatalog[0]?.id ?? 0,
									outcome: "struggle",
								})
							}
							disabled={fastSessionMutation.isPending || !contentCatalog.length}
							className="mt-4 inline-flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-600 transition hover:bg-rose-100 disabled:opacity-60"
						>
							Log a struggle scenario
						</button>
					</div>
				</div>
			</section>

			<section className="grid gap-6 lg:grid-cols-2">
				<div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
					<h2 className="text-lg font-semibold text-slate-900">Next recommended content</h2>
					{nextContentMutation.data ? (
						<div className="mt-4 space-y-2 text-sm text-slate-600">
							<h3 className="text-base font-semibold text-slate-900">{nextContentMutation.data.title}</h3>
							<p>{nextContentMutation.data.summary}</p>
							<div className="text-xs uppercase tracking-wide text-slate-500">
								Topic: {nextContentMutation.data.topic} · {nextContentMutation.data.difficulty}
							</div>
							{nextContentMutation.data.rationale ? (
								<p className="rounded-lg bg-slate-100 p-3 text-xs text-slate-500">
									{nextContentMutation.data.rationale}
								</p>
							) : null}
						</div>
					) : (
						<p className="mt-4 text-sm text-slate-500">Tap “Refresh next content” to fetch a recommendation.</p>
					)}
				</div>

				<div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
					<h2 className="text-lg font-semibold text-slate-900">Personalized recommendations</h2>
					{recommendations?.resources?.length ? (
						<ul className="mt-4 space-y-3">
							{recommendations.resources.map((resource) => (
								<li key={resource.title} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
									<div className="flex items-center justify-between text-xs uppercase tracking-wide text-slate-400">
										<span>{resource.modality}</span>
										<span>{resource.difficulty}</span>
									</div>
									<h3 className="mt-2 text-base font-semibold text-slate-900">{resource.title}</h3>
									<p className="mt-1 text-sm text-slate-600">{resource.reason}</p>
									{resource.url ? (
										<a
											href={resource.url}
											target="_blank"
											rel="noopener noreferrer"
											className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-primary-600 hover:text-primary-700"
										>
											Open resource →
										</a>
									) : null}
								</li>
							))}
						</ul>
					) : (
						<p className="mt-4 text-sm text-slate-500">
							No recommendations yet. Log a session to refresh personalization insight.
						</p>
					)}
				</div>
			</section>
		</main>
	);
}

function Metric({ label, value }: { label: string; value: string }) {
	return (
		<div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
			<p className="text-xs font-semibold uppercase tracking-wide text-slate-400">{label}</p>
			<p className="mt-2 text-xl font-semibold text-slate-900">{value}</p>
		</div>
	);
}
