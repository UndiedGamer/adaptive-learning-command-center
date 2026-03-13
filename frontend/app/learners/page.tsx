"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { createOrGetLearner, fetchLearners } from "@/api/learners";
import { formatDate, formatPercent } from "@/lib/format";

export default function LearnersPage() {
	const queryClient = useQueryClient();
	const {
		data: learners = [],
		isLoading,
		isError,
	} = useQuery({ queryKey: ["learners"], queryFn: fetchLearners });

	const [name, setName] = useState("");
	const [grade, setGrade] = useState("");
	const [formError, setFormError] = useState<string | null>(null);

	const createMutation = useMutation({
		mutationFn: createOrGetLearner,
		onSuccess: () => {
			setName("");
			setGrade("");
			queryClient.invalidateQueries({ queryKey: ["learners"] });
		},
		onError: () => {
			setFormError("Could not save learner. Check the backend service and try again.");
		},
	});

	const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		if (!name.trim()) {
			setFormError("Name is required");
			return;
		}
		setFormError(null);
		createMutation.mutate({ name: name.trim(), grade_level: grade.trim() || undefined });
	};

	return (
		<main className="space-y-8">
			<section className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:flex-row md:items-center md:justify-between">
				<div>
					<h1 className="text-2xl font-semibold text-slate-900">Learner roster</h1>
					<p className="text-sm text-slate-500">Register a new learner persona or jump into an existing profile.</p>
				</div>
				<form onSubmit={handleSubmit} className="flex w-full flex-col gap-3 md:w-auto md:flex-row">
					<input
						type="text"
						value={name}
						onChange={(event) => setName(event.target.value)}
						placeholder="Learner name"
						className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm shadow-sm focus:border-primary-300 focus:outline-none focus:ring-2 focus:ring-primary-200 md:w-48"
					/>
					<input
						type="text"
						value={grade}
						onChange={(event) => setGrade(event.target.value)}
						placeholder="Grade level (optional)"
						className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm shadow-sm focus:border-primary-300 focus:outline-none focus:ring-2 focus:ring-primary-200 md:w-48"
					/>
					<button
						type="submit"
						disabled={createMutation.isPending}
						className="inline-flex items-center justify-center rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-60"
					>
						{createMutation.isPending ? "Saving…" : "Save learner"}
					</button>
				</form>
			</section>

			{formError ? (
				<div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-600">{formError}</div>
			) : null}

			<section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
				<div className="flex items-center justify-between">
					<h2 className="text-lg font-semibold text-slate-900">Learners</h2>
					<span className="text-sm text-slate-500">{learners.length} total</span>
				</div>
				<div className="mt-4 overflow-x-auto">
					<table className="min-w-full divide-y divide-slate-200 text-left text-sm">
						<thead className="text-xs uppercase tracking-wide text-slate-500">
							<tr>
								<th className="px-3 py-2">Name</th>
								<th className="px-3 py-2">Grade</th>
								<th className="px-3 py-2">Cluster</th>
								<th className="px-3 py-2">Accuracy</th>
								<th className="px-3 py-2">Avg time</th>
								<th className="px-3 py-2">Created</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-slate-100 text-slate-700">
							{isLoading ? (
								<tr>
									<td colSpan={6} className="px-3 py-6 text-center text-slate-400">
										Loading learners…
									</td>
								</tr>
							) : isError ? (
								<tr>
									<td colSpan={6} className="px-3 py-6 text-center text-rose-500">
										Failed to load learners. Ensure the backend is running.
									</td>
								</tr>
							) : learners.length ? (
								learners.map((learner) => (
									<tr key={learner.id}>
										<td className="px-3 py-3 font-medium text-primary-600">
											<Link href={`/learners/${learner.id}`}>{learner.name}</Link>
										</td>
										<td className="px-3 py-3">{learner.grade_level ?? "–"}</td>
										<td className="px-3 py-3 capitalize">{learner.last_cluster ?? "Unprofiled"}</td>
										<td className="px-3 py-3">{formatPercent(learner.last_accuracy ?? null, 0)}</td>
										<td className="px-3 py-3">
											{learner.last_avg_time != null ? `${Math.round(learner.last_avg_time)}s` : "–"}
										</td>
										<td className="px-3 py-3 text-slate-500">{formatDate(learner.created_at)}</td>
									</tr>
								))
							) : (
								<tr>
									<td colSpan={6} className="px-3 py-6 text-center text-slate-400">
										No learners yet. Add one above to get started.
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
