"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { fetchContent } from "@/api/content";

const difficultyLabels = {
	easy: "Easy",
	medium: "Medium",
	hard: "Hard",
	challenge: "Challenge",
} as const;

const modalityLabels = {
	quiz: "Quiz",
	video: "Video",
	article: "Article",
	interactive: "Interactive",
} as const;

export default function ContentPage() {
	const { data: content = [], isLoading, isError } = useQuery({ queryKey: ["content"], queryFn: fetchContent });
	const [query, setQuery] = useState("");
	const [difficulty, setDifficulty] = useState<string>("all");
	const [modality, setModality] = useState<string>("all");

	const filteredContent = useMemo(() => {
		return content.filter((item) => {
			const matchesQuery = query
				? `${item.title} ${item.summary} ${item.topic}`.toLowerCase().includes(query.toLowerCase())
				: true;
			const matchesDifficulty = difficulty === "all" || item.difficulty === difficulty;
			const matchesModality = modality === "all" || item.modality === modality;
			return matchesQuery && matchesDifficulty && matchesModality;
		});
	}, [content, difficulty, modality, query]);

	return (
		<main className="space-y-8">
			<section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
				<div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
					<div>
						<h1 className="text-2xl font-semibold text-slate-900">Content explorer</h1>
						<p className="text-sm text-slate-500">Browse the adaptive catalog by topic, difficulty, and modality.</p>
					</div>
					<div className="flex flex-col gap-3 sm:flex-row">
						<input
							type="search"
							value={query}
							onChange={(event) => setQuery(event.target.value)}
							placeholder="Search titles or summaries"
							className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm shadow-sm focus:border-primary-300 focus:outline-none focus:ring-2 focus:ring-primary-200"
						/>
						<select
							value={difficulty}
							onChange={(event) => setDifficulty(event.target.value)}
							className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm shadow-sm focus:border-primary-300 focus:outline-none focus:ring-2 focus:ring-primary-200"
						>
							<option value="all">All difficulties</option>
							{Object.entries(difficultyLabels).map(([value, label]) => (
								<option key={value} value={value}>
									{label}
								</option>
							))}
						</select>
						<select
							value={modality}
							onChange={(event) => setModality(event.target.value)}
							className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm shadow-sm focus:border-primary-300 focus:outline-none focus:ring-2 focus:ring-primary-200"
						>
							<option value="all">All modalities</option>
							{Object.entries(modalityLabels).map(([value, label]) => (
								<option key={value} value={value}>
									{label}
								</option>
							))}
						</select>
					</div>
				</div>
			</section>

			<section className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
				{isLoading ? (
					<div className="col-span-full rounded-xl border border-slate-200 bg-white p-6 text-center text-slate-400 shadow-sm">
						Loading content…
					</div>
				) : isError ? (
					<div className="col-span-full rounded-xl border border-rose-200 bg-rose-50 p-6 text-center text-rose-600">
						Failed to fetch content catalog. Verify the backend service.
					</div>
				) : filteredContent.length ? (
					filteredContent.map((item) => (
						<article key={item.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-primary-200">
							<div className="flex items-center justify-between text-xs uppercase tracking-wide text-slate-400">
								<span>{item.topic}</span>
								<span>{difficultyLabels[item.difficulty]}</span>
							</div>
							<h2 className="mt-2 text-lg font-semibold text-slate-900">{item.title}</h2>
							<p className="mt-2 text-sm text-slate-600">{item.summary}</p>
							<div className="mt-4 flex items-center justify-between text-xs uppercase tracking-wide text-slate-400">
								<span>{modalityLabels[item.modality]}</span>
								<span>{item.estimated_duration} min</span>
							</div>
						</article>
					))
				) : (
					<div className="col-span-full rounded-xl border border-slate-200 bg-white p-6 text-center text-slate-400 shadow-sm">
						No content matches your filters.
					</div>
				)}
			</section>
		</main>
	);
}
