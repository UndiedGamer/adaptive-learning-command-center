"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";

import { fetchLearners, fetchLearnerRecommendations } from "@/api/learners";

export default function RecommendationsPage() {
	const { data: learners = [] } = useQuery({ queryKey: ["learners"], queryFn: fetchLearners });
	const [selectedLearner, setSelectedLearner] = useState<string>("");

	useEffect(() => {
		if (!selectedLearner && learners.length) {
			setSelectedLearner(String(learners[0].id));
		}
	}, [learners, selectedLearner]);

	const { data: recommendations, isLoading, isError } = useQuery({
		enabled: Boolean(selectedLearner),
		queryKey: ["learners", selectedLearner, "recommendations"],
		queryFn: () => fetchLearnerRecommendations(Number(selectedLearner)),
	});

	return (
		<main className="space-y-8">
			<section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
				<div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
					<div>
						<h1 className="text-2xl font-semibold text-slate-900">Resource recommendations</h1>
						<p className="text-sm text-slate-500">
							Curated enrichment suggestions based on the latest learner profile.
						</p>
					</div>
					<div className="flex flex-col gap-3 sm:flex-row">
						<select
							value={selectedLearner}
							onChange={(event) => setSelectedLearner(event.target.value)}
							className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm shadow-sm focus:border-primary-300 focus:outline-none focus:ring-2 focus:ring-primary-200"
						>
							<option value="">Select learner…</option>
							{learners.map((learner) => (
								<option key={learner.id} value={learner.id}>
									{learner.name}
								</option>
							))}
						</select>
						<Link
							href={selectedLearner ? `/learners/${selectedLearner}` : "/learners"}
							className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-primary-600 shadow-sm transition hover:border-primary-200"
						>
							View learner profile
						</Link>
					</div>
				</div>
			</section>

			<section className="grid gap-4 lg:grid-cols-2">
				{!selectedLearner ? (
					<div className="col-span-full rounded-xl border border-slate-200 bg-white p-6 text-center text-slate-400 shadow-sm">
						Select a learner to view recommendations.
					</div>
				) : isLoading ? (
					<div className="col-span-full rounded-xl border border-slate-200 bg-white p-6 text-center text-slate-400 shadow-sm">
						Loading recommendations…
					</div>
				) : isError ? (
					<div className="col-span-full rounded-xl border border-rose-200 bg-rose-50 p-6 text-center text-rose-600">
						Could not load recommendations for this learner.
					</div>
				) : recommendations?.resources?.length ? (
					recommendations.resources.map((resource) => (
						<article key={resource.title} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-primary-200">
							<div className="flex items-center justify-between text-xs uppercase tracking-wide text-slate-400">
								<span>{resource.modality}</span>
								<span>{resource.difficulty}</span>
							</div>
							<h2 className="mt-2 text-lg font-semibold text-primary-700">{resource.title}</h2>
							<p className="mt-2 text-sm text-slate-600">{resource.reason}</p>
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
						</article>
					))
				) : (
					<div className="col-span-full rounded-xl border border-slate-200 bg-white p-6 text-center text-slate-400 shadow-sm">
						No personalized recommendations yet. Log a session to generate insights.
					</div>
				)}
			</section>
		</main>
	);
}
