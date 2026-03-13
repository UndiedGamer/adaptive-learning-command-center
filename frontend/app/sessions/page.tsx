"use client";

import { FormEvent, useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { fetchContent } from "@/api/content";
import { fetchLearners } from "@/api/learners";
import { fetchSessions, recordSession } from "@/api/sessions";
import { formatDate, formatDuration, formatPercent } from "@/lib/format";

export default function SessionsPage() {
	const queryClient = useQueryClient();
	const { data: learners = [] } = useQuery({ queryKey: ["learners"], queryFn: fetchLearners });
	const { data: content = [] } = useQuery({ queryKey: ["content"], queryFn: fetchContent });
	const {
		data: recentSessions = [],
		isLoading: sessionsLoading,
	} = useQuery({
		queryKey: ["sessions", { limit: 10 }],
		queryFn: () => fetchSessions({ limit: 10 }),
	});

	const [selectedLearner, setSelectedLearner] = useState<string>("");
	const [selectedContent, setSelectedContent] = useState<string>("");
	const [score, setScore] = useState("0.75");
	const [timeSpent, setTimeSpent] = useState("90");
	const [hintsUsed, setHintsUsed] = useState("1");
	const [error, setError] = useState<string | null>(null);

	const sessionMutation = useMutation({
		mutationFn: recordSession,
		onSuccess: () => {
			setError(null);
			queryClient.invalidateQueries({ queryKey: ["sessions"] });
			queryClient.invalidateQueries({ queryKey: ["learners"] });
		},
		onError: () => {
			setError("Unable to record session. Please ensure the backend server is reachable.");
		},
	});

	const nextContent = sessionMutation.data?.content;
	const feedback = sessionMutation.data?.feedback;

	const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		if (!selectedLearner || !selectedContent) {
			setError("Select both a learner and a content item.");
			return;
		}
		setError(null);
		sessionMutation.mutate({
			learner_id: Number(selectedLearner),
			content_id: Number(selectedContent),
			score: Number(score),
			time_spent_seconds: Number(timeSpent),
			hints_used: Number(hintsUsed),
		});
	};

	const sortedLearners = useMemo(() => learners.slice().sort((a, b) => a.name.localeCompare(b.name)), [learners]);

	return (
		<main className="space-y-8">
			<section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
				<div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
					<div>
						<h1 className="text-2xl font-semibold text-slate-900">Log a learning session</h1>
						<p className="text-sm text-slate-500">
							Capture learner performance to keep personalization signals fresh.
						</p>
					</div>
					<Link
						href="/learners"
						className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-primary-600 shadow-sm transition hover:border-primary-200"
					>
						Manage learners
					</Link>
				</div>

				<form onSubmit={handleSubmit} className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
					<label className="flex flex-col gap-1 text-sm">
						<span className="font-semibold text-slate-700">Learner</span>
						<select
							value={selectedLearner}
							onChange={(event) => setSelectedLearner(event.target.value)}
							className="rounded-lg border border-slate-200 bg-white px-3 py-2 shadow-sm focus:border-primary-300 focus:outline-none focus:ring-2 focus:ring-primary-200"
						>
							<option value="">Select learner…</option>
							{sortedLearners.map((learner) => (
								<option key={learner.id} value={learner.id}>
									{learner.name}
								</option>
							))}
						</select>
					</label>

					<label className="flex flex-col gap-1 text-sm">
						<span className="font-semibold text-slate-700">Content item</span>
						<select
							value={selectedContent}
							onChange={(event) => setSelectedContent(event.target.value)}
							className="rounded-lg border border-slate-200 bg-white px-3 py-2 shadow-sm focus:border-primary-300 focus:outline-none focus:ring-2 focus:ring-primary-200"
						>
							<option value="">Select content…</option>
							{content.map((item) => (
								<option key={item.id} value={item.id}>
									{item.title}
								</option>
							))}
						</select>
					</label>

					<label className="flex flex-col gap-1 text-sm">
						<span className="font-semibold text-slate-700">Score (0-1)</span>
						<input
							type="number"
							min="0"
							max="1"
							step="0.01"
							value={score}
							onChange={(event) => setScore(event.target.value)}
							className="rounded-lg border border-slate-200 bg-white px-3 py-2 shadow-sm focus:border-primary-300 focus:outline-none focus:ring-2 focus:ring-primary-200"
						/>
					</label>

					<label className="flex flex-col gap-1 text-sm">
						<span className="font-semibold text-slate-700">Time spent (seconds)</span>
						<input
							type="number"
							min="0"
							value={timeSpent}
							onChange={(event) => setTimeSpent(event.target.value)}
							className="rounded-lg border border-slate-200 bg-white px-3 py-2 shadow-sm focus:border-primary-300 focus:outline-none focus:ring-2 focus:ring-primary-200"
						/>
					</label>

					<label className="flex flex-col gap-1 text-sm">
						<span className="font-semibold text-slate-700">Hints used</span>
						<input
							type="number"
							min="0"
							value={hintsUsed}
							onChange={(event) => setHintsUsed(event.target.value)}
							className="rounded-lg border border-slate-200 bg-white px-3 py-2 shadow-sm focus:border-primary-300 focus:outline-none focus:ring-2 focus:ring-primary-200"
						/>
					</label>

					<div className="sm:col-span-2 lg:col-span-3">
						<button
							type="submit"
							disabled={sessionMutation.isPending}
							className="mt-2 inline-flex items-center justify-center rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-60"
						>
							{sessionMutation.isPending ? "Logging session…" : "Save session"}
						</button>
					</div>
				</form>

				{error ? <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-600">{error}</div> : null}

				{sessionMutation.isSuccess && nextContent ? (
					<div className="mt-6 grid gap-4 lg:grid-cols-2">
						<div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
							<p className="font-semibold">Next recommended content</p>
							<p className="mt-2 text-emerald-900">{nextContent.title}</p>
							<p className="text-xs text-emerald-800">{nextContent.summary}</p>
							<p className="mt-2 text-xs uppercase tracking-wide text-emerald-700">
								Topic: {nextContent.topic} · {nextContent.difficulty}
							</p>
						</div>
						{feedback ? (
							<div className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600 shadow-sm">
								<p className="font-semibold text-slate-900">Personalized feedback</p>
								<p className="mt-2 leading-relaxed">{feedback}</p>
							</div>
						) : null}
					</div>
				) : null}
			</section>

			<section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
				<div className="flex items-center justify-between">
					<h2 className="text-lg font-semibold text-slate-900">Recent sessions</h2>
					<span className="text-sm text-slate-500">{recentSessions.length} logged</span>
				</div>
				<div className="mt-4 overflow-x-auto">
					<table className="min-w-full divide-y divide-slate-200 text-left text-sm">
						<thead className="text-xs uppercase tracking-wide text-slate-500">
							<tr>
								<th className="px-3 py-2">Learner</th>
								<th className="px-3 py-2">Content</th>
								<th className="px-3 py-2">Score</th>
								<th className="px-3 py-2">Time</th>
								<th className="px-3 py-2">Logged</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-slate-100 text-slate-700">
							{sessionsLoading ? (
								<tr>
									<td colSpan={5} className="px-3 py-6 text-center text-slate-400">
										Loading…
									</td>
								</tr>
							) : recentSessions.length ? (
								recentSessions.map((session) => (
									<tr key={session.id}>
										<td className="px-3 py-3 font-medium text-primary-600">
											<Link href={`/learners/${session.learner_id}`}>{session.learner_name}</Link>
										</td>
										<td className="px-3 py-3">
											<div className="font-medium text-slate-900">{session.content_title}</div>
											<div className="text-xs text-slate-500 capitalize">
												{session.content_topic} · {session.difficulty_presented}
											</div>
										</td>
										<td className="px-3 py-3 font-medium text-slate-900">{formatPercent(session.score, 0)}</td>
										<td className="px-3 py-3 text-slate-600">{formatDuration(session.time_spent_seconds)}</td>
										<td className="whitespace-nowrap px-3 py-3 text-slate-500">{formatDate(session.completed_at)}</td>
									</tr>
								))
							) : (
								<tr>
									<td colSpan={5} className="px-3 py-6 text-center text-slate-400">
										No sessions logged yet.
									</td>
								</tr>
							)}
						</tbody>
					</table>
				</div>
			</section>
		</main>
	);
}
