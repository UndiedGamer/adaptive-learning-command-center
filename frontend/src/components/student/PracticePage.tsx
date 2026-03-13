"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";

import { createOrGetLearner, fetchLearnerNextContent, fetchLearners } from "@/api/learners";
import { fetchContent } from "@/api/content";
import { fetchQuiz, submitQuizAttempt } from "@/api/quizzes";
import { formatDuration, formatPercent } from "@/lib/format";
import type {
	ContentItem,
	LearnerSummary,
	QuizAttemptRequest,
	QuizQuestion,
	SessionResponse,
} from "@/types/api";

function formatStopwatch(totalSeconds: number): string {
	const minutes = Math.floor(totalSeconds / 60)
		.toString()
		.padStart(2, "0");
	const seconds = (totalSeconds % 60).toString().padStart(2, "0");
	return `${minutes}:${seconds}`;
}

function learnerLabel(learner: LearnerSummary) {
	const cluster = learner.last_cluster ? ` · ${learner.last_cluster}` : "";
	return `${learner.name}${cluster}`;
}

interface StudentPracticePageProps {
	variant?: "student" | "quiz";
	focused?: boolean;
	initialLearnerId?: number;
	initialContentId?: number;
}

type AttemptMetrics = {
	score: number;
	correctAnswers: number;
	totalQuestions: number;
	totalTimeSeconds: number;
	hintsUsed: number;
	answerChanges: number;
};

export default function StudentPracticePage({
	variant = "student",
	focused = false,
	initialLearnerId,
	initialContentId,
}: StudentPracticePageProps) {
	const router = useRouter();
	const queryClient = useQueryClient();
	const { data: learners = [], isLoading: learnersLoading } = useQuery({
		queryKey: ["learners"],
		queryFn: fetchLearners,
		staleTime: 10_000,
		refetchInterval: 10_000,
		refetchOnWindowFocus: false,
	});
	const { data: contentCatalog = [] } = useQuery({
		queryKey: ["content"],
		queryFn: fetchContent,
	});

	const [selectedLearnerId, setSelectedLearnerId] = useState<number | null>(null);
	const [newLearnerName, setNewLearnerName] = useState("");
	const [newLearnerGrade, setNewLearnerGrade] = useState("");

	const [activeContent, setActiveContent] = useState<ContentItem | null>(null);
	const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>([]);
	const [selectedChoices, setSelectedChoices] = useState<Record<number, number>>({});
	const [answerChangeCounts, setAnswerChangeCounts] = useState<Record<number, number>>({});
	const [revealedHints, setRevealedHints] = useState<number[]>([]);
	const [hintsUsed, setHintsUsed] = useState(0);
	const [quizStarted, setQuizStarted] = useState(false);
	const [elapsedSeconds, setElapsedSeconds] = useState(0);
	const [errorMessage, setErrorMessage] = useState<string | null>(null);
	const [result, setResult] = useState<SessionResponse | null>(null);
	const [lastAttempt, setLastAttempt] = useState<AttemptMetrics | null>(null);

	const startTimeRef = useRef<number | null>(null);
	const pendingAttemptMetricsRef = useRef<AttemptMetrics | null>(null);
	const hasInitializedLearnerRef = useRef(false);
	const hasInitializedContentRef = useRef(false);
	const hasAutostartedRef = useRef(false);
	const isQuizMode = variant === "quiz";
	const heroLabel = isQuizMode ? "Quiz mode" : "Student mode";
	const heroTitle = isQuizMode ? "Live Quiz Arena" : "Adaptive Practice Studio";
	const heroDescription = isQuizMode
		? "Launch the timed 10-question check, track progress live, and capture the latest personalization output."
		: "Jump in as a learner, attempt a quick concept check, and watch the system personalize your next step in real time.";
	const showSetupSections = !focused;
	const showOutcomeSections = !focused;
	const startButtonLabel = variant === "student" && !focused ? "Launch focused quiz" : "Start practice";
	const selectedLearner = useMemo(
		() => (selectedLearnerId ? learners.find((item) => item.id === selectedLearnerId) ?? null : null),
		[learners, selectedLearnerId],
	);

	useEffect(() => {
		let timer: ReturnType<typeof setInterval> | null = null;
		if (quizStarted && startTimeRef.current) {
			timer = setInterval(() => {
				if (!startTimeRef.current) {
					return;
				}
				const diff = Math.max(0, Math.round((Date.now() - startTimeRef.current) / 1000));
				setElapsedSeconds(diff);
			}, 1000);
		} else {
			setElapsedSeconds(0);
		}
		return () => {
			if (timer) {
				clearInterval(timer);
			}
		};
	}, [quizStarted]);

	useEffect(() => {
		if (!initialLearnerId || !learners.length || hasInitializedLearnerRef.current) {
			return;
		}
		const match = learners.find((learner) => learner.id === initialLearnerId);
		if (match) {
			setSelectedLearnerId(match.id);
			setErrorMessage(null);
		}
		hasInitializedLearnerRef.current = true;
	}, [initialLearnerId, learners]);

	useEffect(() => {
		if (!initialContentId || !contentCatalog.length || hasInitializedContentRef.current) {
			return;
		}
		const match = contentCatalog.find((item) => item.id === initialContentId);
		if (match) {
			setActiveContent(match);
		}
		hasInitializedContentRef.current = true;
	}, [initialContentId, contentCatalog]);

	const createLearnerMutation = useMutation({
		mutationFn: createOrGetLearner,
		onSuccess: (response) => {
			queryClient.invalidateQueries({ queryKey: ["learners"] });
			setSelectedLearnerId(response.learner.id);
			setNewLearnerName("");
			setNewLearnerGrade("");
			setErrorMessage(null);
		},
	});

	const recommendationMutation = useMutation({
		mutationFn: (learnerId: number) => fetchLearnerNextContent(learnerId),
		onSuccess: (content) => {
			setActiveContent(content);
			resetQuizState();
		},
	});

	const quizMutation = useMutation({
		mutationFn: (payload: { topic: string; difficulty?: string; count: number }) =>
			fetchQuiz(payload),
		onSuccess: (data) => {
			setQuizQuestions(data.questions);
			setSelectedChoices({});
			setAnswerChangeCounts({});
			setRevealedHints([]);
			setHintsUsed(0);
			setQuizStarted(true);
			startTimeRef.current = Date.now();
			setElapsedSeconds(0);
			setErrorMessage(null);
		},
		onError: () => {
			setErrorMessage("We couldn't load quiz questions for this topic. Try again.");
			setQuizStarted(false);
		},
	});

	const attemptMutation = useMutation({
		mutationFn: (payload: QuizAttemptRequest) => submitQuizAttempt(payload),
		onSuccess: (response) => {
			setResult(response);
			setActiveContent(response.content);
			setQuizQuestions([]);
			setSelectedChoices({});
			setAnswerChangeCounts({});
			setRevealedHints([]);
			setHintsUsed(0);
			setQuizStarted(false);
			startTimeRef.current = null;
			setElapsedSeconds(0);
			if (pendingAttemptMetricsRef.current) {
				setLastAttempt(pendingAttemptMetricsRef.current);
				pendingAttemptMetricsRef.current = null;
			}
			queryClient.invalidateQueries({ queryKey: ["learners"] });
			queryClient.invalidateQueries({ queryKey: ["sessions"] });
			setErrorMessage(null);
		},
		onError: () => {
			setErrorMessage("Something went wrong while logging your session. Try again.");
			pendingAttemptMetricsRef.current = null;
		},
	});

	const sortedLearners = useMemo(
		() => learners.slice().sort((a, b) => a.name.localeCompare(b.name)),
		[learners],
	);

	const answeredCount = useMemo(
		() => Object.keys(selectedChoices).length,
		[selectedChoices],
	);

	const totalQuestions = quizQuestions.length;
	const progressPercent = totalQuestions ? Math.round((answeredCount / totalQuestions) * 100) : 0;
	const remainingQuestions = totalQuestions - answeredCount;
	const progressStatus = totalQuestions
		? answeredCount === totalQuestions
			? "Ready to submit"
			: `${remainingQuestions} to go`
		: "Not started";
	const answerChangesTotal = useMemo(
		() => Object.values(answerChangeCounts).reduce((sum, value) => sum + value, 0),
		[answerChangeCounts],
	);

	function handleCreateLearner(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (!newLearnerName.trim()) {
			setErrorMessage("Please provide your name to join the practice.");
			return;
		}
		createLearnerMutation.mutate({
			name: newLearnerName.trim(),
			grade_level: newLearnerGrade.trim() || undefined,
		});
	}

	function handleSelectLearner(value: string) {
		if (!value) {
			setSelectedLearnerId(null);
			setActiveContent(null);
			resetQuizState();
			setLastAttempt(null);
			return;
		}
		const id = Number(value);
		setSelectedLearnerId(id);
		setErrorMessage(null);
		setResult(null);
		setLastAttempt(null);
	}

	function resetQuizState() {
		setQuizQuestions([]);
		setSelectedChoices({});
		setAnswerChangeCounts({});
		setRevealedHints([]);
		setHintsUsed(0);
		setQuizStarted(false);
		setElapsedSeconds(0);
		startTimeRef.current = null;
		setResult(null);
		pendingAttemptMetricsRef.current = null;
	}

	function handleChooseContent(contentId: string) {
		if (!contentId) {
			setActiveContent(null);
			resetQuizState();
			return;
		}
		const chosen = contentCatalog.find((item) => item.id === Number(contentId));
		if (chosen) {
			setActiveContent(chosen);
			resetQuizState();
		}
	}

	function handleStartQuiz() {
		if (!selectedLearnerId) {
			setErrorMessage("Select or create a learner before starting.");
			return;
		}
		if (!activeContent) {
			setErrorMessage("Choose an activity to attempt.");
			return;
		}
		if (variant === "student" && !focused) {
			const params = new URLSearchParams();
			params.set("learnerId", String(selectedLearnerId));
			params.set("contentId", String(activeContent.id));
			router.push(`/quiz?${params.toString()}`);
			return;
		}
		setResult(null);
		quizMutation.mutate({
			topic: activeContent.topic,
			difficulty: activeContent.difficulty,
			count: 10,
		});
	}

	function handleSelectChoice(questionIndex: number, choiceIndex: number) {
		const previousChoice = selectedChoices[questionIndex];
		if (previousChoice !== undefined && previousChoice !== choiceIndex) {
			setAnswerChangeCounts((prev) => ({
				...prev,
				[questionIndex]: (prev[questionIndex] ?? 0) + 1,
			}));
		}
		setSelectedChoices((prev) => ({ ...prev, [questionIndex]: choiceIndex }));
	}

	function handleRevealHint(index: number) {
		setRevealedHints((prev) => (prev.includes(index) ? prev : [...prev, index]));
		setHintsUsed((prev) => prev + 1);
	}

	function handleSubmitQuiz() {
		if (!selectedLearnerId || !activeContent) {
			setErrorMessage("Make sure you have a learner and an activity selected.");
			return;
		}
		if (!quizQuestions.length) {
			setErrorMessage("Start the quiz before submitting.");
			return;
		}
		const unanswered = quizQuestions.some((_, index) => selectedChoices[index] === undefined);
		if (unanswered) {
			setErrorMessage("Answer every question to complete the activity.");
			return;
		}

		const correctAnswers = quizQuestions.reduce((total, question, index) => {
			return total + (selectedChoices[index] === question.correct_index ? 1 : 0);
		}, 0);
		const score = quizQuestions.length ? correctAnswers / quizQuestions.length : 0;
		const totalTimeSeconds = elapsedSeconds ||
			(startTimeRef.current
				? Math.max(0, Math.round((Date.now() - startTimeRef.current) / 1000))
				: 0);
		const totalAnswerChanges = answerChangesTotal;

		const metrics: AttemptMetrics = {
			score,
			correctAnswers,
			totalQuestions: quizQuestions.length,
			totalTimeSeconds,
			hintsUsed,
			answerChanges: totalAnswerChanges,
		};
		pendingAttemptMetricsRef.current = metrics;

		const payload: QuizAttemptRequest = {
			learner_id: selectedLearnerId,
			content_id: activeContent.id,
			score,
			total_time_seconds: totalTimeSeconds,
			answer_changes: totalAnswerChanges,
			hints_used: hintsUsed,
			question_count: quizQuestions.length,
		};
		attemptMutation.mutate(payload);
	}

	useEffect(() => {
		if (!focused || hasAutostartedRef.current) {
			return;
		}
		if (!initialLearnerId || !initialContentId) {
			return;
		}
		if (!selectedLearnerId || !activeContent) {
			return;
		}
		if (quizQuestions.length || quizMutation.isPending) {
			return;
		}
		hasAutostartedRef.current = true;
		setResult(null);
		quizMutation.mutate({
			topic: activeContent.topic,
			difficulty: activeContent.difficulty,
			count: 10,
		});
	}, [
		focused,
		initialLearnerId,
		initialContentId,
		selectedLearnerId,
		activeContent,
		quizQuestions.length,
		quizMutation,
	]);

	return (
		<main className="space-y-10">
			<section className="relative overflow-hidden rounded-3xl border border-border bg-card p-8 shadow-glow">
				<div className="pointer-events-none absolute inset-0">
					<div className="absolute -inset-32 bg-hero-conic opacity-75 blur-3xl" />
					<div className="absolute right-0 top-0 h-40 w-40 rounded-full bg-primaryHighlight blur-3xl" />
				</div>
				<div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
					<div className="space-y-3">
						<p className="text-xs font-semibold uppercase tracking-[0.35em] text-primary-500">{heroLabel}</p>
						<h1 className="font-display text-3xl font-semibold text-foreground sm:text-4xl">{heroTitle}</h1>
						<p className="max-w-2xl text-sm text-muted sm:text-base">{heroDescription}</p>
					</div>
					{isQuizMode ? (
						<div className="inline-flex items-center gap-3 rounded-full border border-border bg-card px-5 py-2 text-xs font-semibold uppercase tracking-[0.3em] text-primary-400 shadow-sm backdrop-blur">
							<span>Stopwatch</span>
							<span className="text-base font-bold text-primary-200">{formatStopwatch(quizStarted ? elapsedSeconds : 0)}</span>
						</div>
					) : null}
				</div>
			</section>

			{showSetupSections ? (
				<section className="grid gap-6 lg:grid-cols-2">
					<div className="rounded-2xl border border-border bg-card p-6 shadow-sm backdrop-blur">
						<h2 className="text-lg font-semibold text-foreground">1. Join as a learner</h2>
						<p className="mt-1 text-sm text-muted">Pick an existing persona or register a new one to begin.</p>

						<div className="mt-4 space-y-4">
							<label className="flex flex-col gap-1 text-sm">
								<span className="font-semibold text-foreground">Choose learner</span>
								<select
									value={selectedLearnerId ?? ""}
									onChange={(event) => handleSelectLearner(event.target.value)}
									disabled={learnersLoading}
									className="rounded-lg border border-border bg-background px-3 py-2 shadow-sm transition focus:border-primary/60 focus:outline-none focus:ring-2 focus:ring-primary/30"
								>
									<option value="">Select learner…</option>
									{sortedLearners.map((learner) => (
										<option key={learner.id} value={learner.id}>
											{learnerLabel(learner)}
										</option>
									))}
								</select>
							</label>

							<div className="rounded-xl border border-borderSoft bg-surfaceMuted p-4 backdrop-blur">
								<p className="text-sm font-semibold text-foreground">Need a new learner?</p>
								<form onSubmit={handleCreateLearner} className="mt-3 grid gap-2 sm:grid-cols-3">
									<input
										type="text"
										value={newLearnerName}
										onChange={(event) => setNewLearnerName(event.target.value)}
										placeholder="Name"
										className="rounded-lg border border-border bg-background px-3 py-2 text-sm shadow-sm transition focus:border-primary/60 focus:outline-none focus:ring-2 focus:ring-primary/30"
									/>
									<input
										type="text"
										value={newLearnerGrade}
										onChange={(event) => setNewLearnerGrade(event.target.value)}
										placeholder="Grade / level (optional)"
										className="rounded-lg border border-border bg-background px-3 py-2 text-sm shadow-sm transition focus:border-primary/60 focus:outline-none focus:ring-2 focus:ring-primary/30"
									/>
									<button
										type="submit"
										disabled={createLearnerMutation.isPending}
										className="rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-primary-500 disabled:cursor-not-allowed disabled:opacity-60"
									>
										{createLearnerMutation.isPending ? "Joining…" : "Join session"}
									</button>
								</form>
							</div>
						</div>
					</div>

					<div className="rounded-2xl border border-border bg-card p-6 shadow-sm backdrop-blur">
						<h2 className="text-lg font-semibold text-foreground">2. Choose an activity</h2>
						<p className="mt-1 text-sm text-muted">
							{isQuizMode
								? "Pick the target concept for this timed run—it controls the auto-generated questions."
								: "Fetch the system recommendation or explore the catalog to pick what you'll attempt."}
						</p>

						<div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
							<button
								type="button"
								onClick={() => {
									if (!selectedLearnerId) {
										setErrorMessage("Select a learner first.");
										return;
									}
									recommendationMutation.mutate(selectedLearnerId);
								}}
								disabled={recommendationMutation.isPending || !selectedLearnerId}
								className="inline-flex items-center justify-center rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
							>
								{recommendationMutation.isPending ? "Fetching…" : "Get recommendation"}
							</button>

							<select
								value={activeContent?.id ?? ""}
								onChange={(event) => handleChooseContent(event.target.value)}
								className="rounded-lg border border-border bg-background px-3 py-2 text-sm shadow-sm transition focus:border-primary/60 focus:outline-none focus:ring-2 focus:ring-primary/30"
							>
								<option value="">Browse catalog…</option>
								{contentCatalog.map((item) => (
									<option key={item.id} value={item.id}>
										{item.title}
									</option>
								))}
							</select>
						</div>

						{activeContent ? (
							<div className="mt-4 rounded-xl border border-borderSoft bg-surfaceMuted p-4 text-sm text-muted backdrop-blur">
								<p className="text-xs uppercase tracking-[0.3em] text-muted">Ready to attempt</p>
								<h3 className="mt-1 text-base font-semibold text-foreground">{activeContent.title}</h3>
								<p className="mt-1 text-muted">{activeContent.summary}</p>
								<p className="mt-2 text-xs uppercase tracking-[0.3em] text-muted">
									Topic: {activeContent.topic} · Difficulty: {activeContent.difficulty}
								</p>
							</div>
						) : (
							<p className="mt-4 text-sm text-muted">No activity selected yet. Grab a recommendation or pick one from the list.</p>
						)}
					</div>
				</section>
			) : (
				<section className="rounded-2xl border border-border bg-card p-6 shadow-sm backdrop-blur">
					<h2 className="text-lg font-semibold text-foreground">Stay focused</h2>
					<p className="mt-1 text-sm text-muted">We’ve preloaded your learner and concept so you can concentrate on the quiz itself.</p>
					{selectedLearner && activeContent ? (
						<div className="mt-4 space-y-4 text-sm text-muted">
							<div>
								<p className="text-xs uppercase tracking-[0.3em] text-muted">Learner</p>
								<p className="mt-1 text-base font-semibold text-foreground">{selectedLearner.name}</p>
								{selectedLearner.last_cluster ? (
									<p className="text-xs text-muted">Cluster: {selectedLearner.last_cluster}</p>
								) : null}
							</div>
							<div className="rounded-xl border border-borderSoft bg-surfaceMuted p-4">
								<p className="text-xs uppercase tracking-[0.3em] text-muted">Concept</p>
								<h3 className="mt-1 text-base font-semibold text-foreground">{activeContent.title}</h3>
								<p className="mt-1 text-muted">{activeContent.summary}</p>
								<p className="mt-2 text-xs uppercase tracking-[0.3em] text-muted">
									Topic: {activeContent.topic} · Difficulty: {activeContent.difficulty}
								</p>
							</div>
						</div>
					) : (
						<div className="mt-4 space-y-3 text-sm text-muted">
							<div className="relative overflow-hidden rounded-xl border border-amber-300/60 bg-card p-4 shadow-sm">
								<div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-amber-400/20 via-amber-300/10 to-transparent" aria-hidden />
								<div className="relative space-y-2">
									<p className="text-sm font-semibold text-foreground dark:text-amber-50">We couldn’t preload the learner or activity for this focused run.</p>
									<p className="text-sm text-muted dark:text-amber-100/80">Head back to the full practice studio to choose your setup.</p>
								</div>
							</div>
							<button
								type="button"
								onClick={() => router.push("/student")}
								className="inline-flex items-center justify-center rounded-lg bg-primary-500 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-primary-400"
							>
								Return to practice studio
							</button>
						</div>
					)}
				</section>
			)}

			<section className="relative rounded-2xl border border-border bg-card p-6 shadow-sm backdrop-blur">
				<h2 className="text-lg font-semibold text-foreground">
					{focused ? "Timed quiz run" : "3. Attempt the quick quiz"}
				</h2>
				<p className="mt-1 text-sm text-muted">
					{focused
						? "The timer will start as soon as the questions load. Stay in flow and submit once you’re ready."
						: "Answer the concept-check questions. You can reveal hints, but they count toward system tracking."}
				</p>

				{!quizStarted && !quizQuestions.length ? (
					<div className="mt-6">
						<button
							type="button"
							onClick={handleStartQuiz}
							disabled={!activeContent || quizMutation.isPending}
							className="inline-flex items-center justify-center rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-primary-500 disabled:cursor-not-allowed disabled:opacity-60"
						>
							{quizMutation.isPending ? "Loading questions…" : startButtonLabel}
						</button>
					</div>
				) : null}

				{quizQuestions.length ? (
					<div className="relative mt-6 space-y-6 md:space-y-8">
						{isQuizMode ? (
							<div className="md:sticky md:top-24 md:z-20 md:ml-auto md:w-max">
								<div className="inline-flex min-w-[220px] items-center justify-between rounded-lg border border-primary/30 bg-primaryHighlight px-4 py-2 text-xs font-semibold uppercase tracking-[0.25em] shadow-sm transition md:rounded-full md:border-primary/40 md:bg-primary-500/15 md:px-6 md:py-3 md:text-[0.65rem] md:shadow-glow">
									<span className="tracking-[0.35em] text-primary-600 dark:text-primary-100">Elapsed time</span>
									<span className="font-display text-xl tracking-tight text-primary-600 dark:text-white">
										{formatStopwatch(elapsedSeconds)}
									</span>
								</div>
							</div>
						) : null}
						<div className="rounded-xl border border-borderSoft bg-surfaceMuted p-4 shadow-sm">
							<div className="flex items-center justify-between text-xs uppercase tracking-[0.3em] text-muted">
								<span>Progress</span>
								<span className="font-semibold text-foreground">{progressPercent}% complete</span>
							</div>
							<div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-borderSoft">
								<div
									className="h-full rounded-full bg-primary-500 transition-all"
									style={{ width: `${Math.min(100, Math.max(0, progressPercent))}%` }}
								/>
							</div>
							<div className="mt-3 flex flex-wrap gap-3 text-xs font-medium text-muted">
								<span className="inline-flex items-center gap-1 rounded-full bg-card px-3 py-1 text-foreground shadow-sm">
									Answered {answeredCount}/{totalQuestions}
								</span>
								<span className="inline-flex items-center gap-1 rounded-full bg-card px-3 py-1 text-foreground shadow-sm">
									Hints {hintsUsed}
								</span>
								<span className="inline-flex items-center gap-1 rounded-full bg-card px-3 py-1 text-foreground shadow-sm">
									Answer edits {answerChangesTotal}
								</span>
							</div>
							<p className="mt-3 text-xs uppercase tracking-[0.3em] text-muted">{progressStatus}</p>
						</div>
						{quizQuestions.map((question, index) => {
							const selected = selectedChoices[index];
							const hintVisible = revealedHints.includes(index);
							return (
								<div key={index} className="rounded-xl border border-borderSoft bg-background p-4 shadow-sm backdrop-blur">
									<div className="text-sm font-semibold text-foreground">Question {index + 1}</div>
									<p className="mt-2 text-sm text-muted">{question.prompt}</p>
									<div className="mt-3 space-y-2">
										{question.choices.map((choice: string, choiceIndex: number) => (
											<label key={choiceIndex} className="flex items-center gap-2 text-sm text-foreground">
												<input
													type="radio"
													name={`question-${index}`}
													value={choiceIndex}
													checked={selected === choiceIndex}
													onChange={() => handleSelectChoice(index, choiceIndex)}
													className="h-4 w-4 accent-primary-500"
												/>
												<span>{choice}</span>
											</label>
										))}
									</div>
									{question.hint ? (
										<div className="mt-3 flex items-center gap-3">
											<button
												type="button"
												onClick={() => handleRevealHint(index)}
												disabled={hintVisible}
												className="rounded-lg border border-border bg-card px-3 py-1 text-xs font-semibold text-primary-500 transition hover:-translate-y-0.5 hover:border-primary/40 disabled:cursor-not-allowed disabled:opacity-60"
											>
												{hintVisible ? "Hint revealed" : "Need a hint?"}
											</button>
											{hintVisible ? (
												<p className="text-xs text-muted">{question.hint}</p>
											) : null}
										</div>
									) : null}
								</div>
							);
						})}

						<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
							<p className="text-xs uppercase tracking-[0.3em] text-muted">
								Hints used: {hintsUsed} · Answered {answeredCount}/{totalQuestions} · Edits {answerChangesTotal}
							</p>
							<button
								type="button"
								onClick={handleSubmitQuiz}
								disabled={attemptMutation.isPending}
								className="inline-flex items-center justify-center rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
							>
								{attemptMutation.isPending ? "Submitting…" : "Submit answers"}
							</button>
						</div>
					</div>
				) : null}

				{errorMessage ? (
					<div className="mt-4 rounded-lg border border-rose-400/40 bg-rose-500/10 p-3 text-sm text-rose-300">{errorMessage}</div>
				) : null}
			</section>

			{showOutcomeSections ? (
				<section className="grid gap-6 lg:grid-cols-3">
					<div className="rounded-2xl border border-border bg-card p-6 shadow-sm backdrop-blur">
						<h2 className="text-lg font-semibold text-foreground">Latest attempt snapshot</h2>
						{lastAttempt ? (
							<div className="mt-4 space-y-4">
								<div>
									<p className="text-xs uppercase tracking-[0.3em] text-muted">Score</p>
									<p className="font-display text-3xl font-bold text-foreground">
										{formatPercent(lastAttempt.score, 0)}
									</p>
									<p className="text-xs text-muted">
										{lastAttempt.correctAnswers} of {lastAttempt.totalQuestions} correct
									</p>
								</div>
								<dl className="grid gap-3 text-xs font-medium text-muted sm:grid-cols-2">
									<div className="rounded-lg border border-borderSoft bg-surfaceMuted p-3">
										<dt className="text-muted">Time on task</dt>
										<dd className="mt-1 text-sm font-semibold text-foreground">
											{formatDuration(lastAttempt.totalTimeSeconds)}
										</dd>
									</div>
									<div className="rounded-lg border border-borderSoft bg-surfaceMuted p-3">
										<dt className="text-muted">Hints used</dt>
										<dd className="mt-1 text-sm font-semibold text-foreground">{lastAttempt.hintsUsed}</dd>
									</div>
									<div className="rounded-lg border border-borderSoft bg-surfaceMuted p-3">
										<dt className="text-muted">Answer edits</dt>
										<dd className="mt-1 text-sm font-semibold text-foreground">{lastAttempt.answerChanges}</dd>
									</div>
								</dl>
							</div>
						) : (
							<p className="mt-4 text-sm text-muted">
								Start a practice run to capture your quiz analytics.
							</p>
						)}
					</div>

					<div className="relative overflow-hidden rounded-2xl border border-borderSoft bg-card p-6 text-sm text-muted shadow-sm backdrop-blur">
						<div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-emerald-500/18 via-emerald-500/10 to-transparent" aria-hidden />
						<h2 className="relative text-lg font-semibold text-foreground">4. Personalization outcome</h2>
						{result ? (
							<div className="relative mt-4 space-y-3">
								<p className="text-base font-semibold text-foreground">Cluster: {result.profile.cluster}</p>
								<p className="text-sm text-muted">
									Accuracy: {formatPercent(result.profile.accuracy, 1)} · Avg time: {formatDuration(result.profile.avg_time_seconds)}
								</p>
								<p className="text-sm leading-relaxed text-muted dark:text-emerald-100">{result.profile.narrative}</p>
							</div>
						) : (
							<p className="relative mt-4 text-sm text-muted">Complete a quiz to see how the system classifies and coaches you.</p>
						)}
					</div>

					<div className="rounded-2xl border border-border bg-card p-6 shadow-sm backdrop-blur">
						<h2 className="text-lg font-semibold text-foreground">Next recommended activity</h2>
						{result ? (
							<div className="mt-4 space-y-2 text-sm text-muted">
								<h3 className="text-base font-semibold text-foreground">{result.content.title}</h3>
								<p>{result.content.summary}</p>
								<p className="text-xs uppercase tracking-[0.3em] text-muted">
									Topic: {result.content.topic} · Difficulty: {result.content.difficulty}
								</p>
								{result.content.rationale ? (
									<p className="rounded-lg border border-borderSoft bg-surfaceMuted p-3 text-xs text-muted">
										{result.content.rationale}
									</p>
								) : null}
							</div>
						) : (
							<p className="mt-4 text-sm text-muted">Your personalized pathway will appear here once you submit an attempt.</p>
						)}
					</div>
				</section>
			) : null}

			{showOutcomeSections ? (
				<section className="rounded-2xl border border-border bg-card p-6 shadow-sm backdrop-blur">
					<h2 className="text-lg font-semibold text-foreground">Tips for live demos</h2>
					<ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-muted">
						<li>Swap between a struggling attempt (low score, several hints) and a high-achieving run to compare classifications.</li>
						<li>Use the catalog chooser to jump across topics and show different quiz banks.</li>
						<li>Refresh the recommendation to highlight how new sessions immediately influence the pathway.</li>
					</ul>
				</section>
			) : null}
		</main>
	);
}
