"use client";

import { useMemo } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { fetchLearners } from "@/api/learners";
import { fetchSessions } from "@/api/sessions";
import type { SessionSummary } from "@/types/api";
import type {
	AtRiskLearner,
	CohortPulseSnapshot,
	MomentumEntry,
	PrimaryAlert,
	TopicHotspot,
	TrendDirection,
	VelocitySample,
} from "@/components/command-center/types";

const REFRESH_INTERVAL = 5_000;
const MAX_SESSION_WINDOW = 60;


export interface CohortPulseResult {
	snapshot: CohortPulseSnapshot | null;
	isLoading: boolean;
	isError: boolean;
}

export function createCohortPulseSnapshot(
	learners: Awaited<ReturnType<typeof fetchLearners>>,
	sessionsInput: SessionSummary[],
): CohortPulseSnapshot {
	const sessions = [...sessionsInput].sort(
		(a, b) => new Date(b.completed_at).getTime() - new Date(a.completed_at).getTime(),
	);

	const activeLearners = learners.length;
	const averageAccuracy = computeAverageAccuracy(learners);
	const hintsDispensed = sessions.reduce((total, session) => total + (session.hints_used ?? 0), 0);
	const sessionsLogged = sessions.length;

	const { atRiskLearners, primaryAlert } = resolveAtRiskLearners(learners, sessions);
	const topicHotspots = buildTopicHotspots(sessions);
	const momentumLeaders = resolveMomentumLeaders(sessions);
	const velocitySeries = buildVelocitySeries(sessions);

	const metrics: CohortPulseSnapshot["metrics"] = [
		{
			label: "Active learners",
			value: String(activeLearners),
			deltaLabel: undefined,
			trend: "steady",
		},
		{
			label: "Avg accuracy",
			value: `${Math.round(averageAccuracy * 100)}%`,
			deltaLabel: computeAccuracyDelta(sessions),
			trend: resolveTrendFromDelta(computeNumericDelta(sessions)),
		},
		{
			label: "Hints dispensed",
			value: String(hintsDispensed),
			deltaLabel: computeHintsDelta(sessions),
			trend: resolveTrendFromDelta(computeHintsDeltaValue(sessions)),
		},
		{
			label: "Sessions logged",
			value: String(sessionsLogged),
			deltaLabel: `${sessionsLogged} in last hr`,
			trend: "steady",
		},
	];

	return {
		generatedAt: new Date().toISOString(),
		primaryAlert,
		metrics,
		atRiskLearners,
		topicHotspots,
		momentumLeaders,
		velocitySeries,
	};
}

export function useCohortPulse(): CohortPulseResult {
	const learnersQuery = useQuery({
		queryKey: ["cohort-pulse", "learners"],
		queryFn: fetchLearners,
		staleTime: REFRESH_INTERVAL,
		refetchInterval: REFRESH_INTERVAL,
		placeholderData: keepPreviousData,
	});

	const sessionsQuery = useQuery({
		queryKey: ["cohort-pulse", "sessions"],
		queryFn: () => fetchSessions({ limit: MAX_SESSION_WINDOW }),
		staleTime: REFRESH_INTERVAL,
		refetchInterval: REFRESH_INTERVAL,
		placeholderData: keepPreviousData,
	});

	const snapshot = useMemo<CohortPulseSnapshot | null>(() => {
		if (!learnersQuery.data || !sessionsQuery.data) {
			return null;
		}

		return createCohortPulseSnapshot(learnersQuery.data, sessionsQuery.data);
	}, [learnersQuery.data, sessionsQuery.data]);

	return {
		snapshot,
		isLoading: learnersQuery.isLoading || sessionsQuery.isLoading,
		isError: Boolean(learnersQuery.error || sessionsQuery.error),
	};
}

function computeAverageAccuracy(learners: Awaited<ReturnType<typeof fetchLearners>>): number {
	if (!learners.length) {
		return 0;
	}
	const total = learners.reduce((sum, learner) => sum + (learner.last_accuracy ?? 0), 0);
	return total / learners.length;
}

function computeNumericDelta(sessions: SessionSummary[]): number {
	if (sessions.length < 4) {
		return 0;
	}
	const latestSamples = sessions.slice(0, 3);
	const previousSamples = sessions.slice(3, 6);
	const latest =
		latestSamples.reduce((sum, session) => sum + session.score, 0) / (latestSamples.length || 1);
	const previous = previousSamples.length
		? previousSamples.reduce((sum, session) => sum + session.score, 0) / previousSamples.length
		: 0;
	return latest - previous;
}

function computeAccuracyDelta(sessions: SessionSummary[]): string | undefined {
	const delta = computeNumericDelta(sessions);
	if (!delta) {
		return undefined;
	}
	const direction = delta > 0 ? "+" : "-";
	return `${direction}${Math.abs(Math.round(delta * 100))} pts vs prev window`;
}

function resolveTrendFromDelta(delta: number): TrendDirection {
	if (delta > 0.01) {
		return "up";
	}
	if (delta < -0.01) {
		return "down";
	}
	return "steady";
}

function resolveAtRiskLearners(
	learners: Awaited<ReturnType<typeof fetchLearners>>,
	sessions: SessionSummary[],
): { atRiskLearners: AtRiskLearner[]; primaryAlert: PrimaryAlert | null } {
	const sorted = [...learners]
		.filter((learner) => learner.last_accuracy != null)
		.sort((a, b) => (a.last_accuracy ?? 0) - (b.last_accuracy ?? 0));

	const atRiskLearners: AtRiskLearner[] = sorted.slice(0, 5).map((learner) => ({
		id: learner.id,
		name: learner.name,
		cluster: learner.last_cluster ?? "Unprofiled",
		accuracy: learner.last_accuracy ?? 0,
		streak: determineStreakLabel(learner.id, sessions),
	}));

	if (!atRiskLearners.length) {
		return { atRiskLearners, primaryAlert: null };
	}

	const status: PrimaryAlert["status"] = atRiskLearners[0].accuracy < 0.5 ? "critical" : "warning";
	const primaryAlert: PrimaryAlert = {
		status,
		title: `${atRiskLearners.length} learners are trending below mastery`,
		description: `Focus on ${atRiskLearners[0].name} and peers in the ${atRiskLearners[0].cluster} cluster to stabilize accuracy.`,
		actionLabel: "Open intervention toolkit",
	};

	return { atRiskLearners, primaryAlert };
}

function determineStreakLabel(learnerId: number, sessions: SessionSummary[]): string {
	const learnerSessions = sessions.filter((session) => session.learner_id === learnerId);
	if (!learnerSessions.length) {
		return "No recent data";
	}

	const struggles = learnerSessions.filter((session) => session.score < 0.6).length;
	if (!struggles) {
		return "On track";
	}
	return `${struggles} recent struggles`;
}

function buildTopicHotspots(sessions: SessionSummary[]): TopicHotspot[] {
	const latestWindow = sessions.slice(0, 20);
	const previousWindow = sessions.slice(20, 40);

	type TopicAccumulator = {
		struggles: number;
		total: number;
		previousStruggles: number;
		previousTotal: number;
	};

	const topicMap = new Map<string, TopicAccumulator>();

	const ensureEntry = (topic: string): TopicAccumulator => {
		const existing = topicMap.get(topic);
		if (existing) {
			return existing;
		}
		const initial: TopicAccumulator = {
			struggles: 0,
			total: 0,
			previousStruggles: 0,
			previousTotal: 0,
		};
		topicMap.set(topic, initial);
		return initial;
	};

	for (const session of latestWindow) {
		const entry = ensureEntry(session.content_topic);
		entry.total += 1;
		if (session.score < 0.6) {
			entry.struggles += 1;
		}
	}

	for (const session of previousWindow) {
		const entry = ensureEntry(session.content_topic);
		entry.previousTotal += 1;
		if (session.score < 0.6) {
			entry.previousStruggles += 1;
		}
	}

	return Array.from(topicMap.entries())
		.map(([topic, stats]) => {
			const currentRate = stats.total ? stats.struggles / stats.total : 0;
			const previousRate = stats.previousTotal ? stats.previousStruggles / stats.previousTotal : 0;
			return {
				topic,
				struggleRate: currentRate,
				change: currentRate - previousRate,
			};
		})
		.sort((a, b) => b.struggleRate - a.struggleRate)
		.slice(0, 5);
}

function resolveMomentumLeaders(sessions: SessionSummary[]): MomentumEntry[] {
	const byLearner = new Map<number, SessionSummary[]>();
	for (const session of sessions) {
		const list = byLearner.get(session.learner_id) ?? [];
		list.push(session);
		byLearner.set(session.learner_id, list);
	}

	const entries = Array.from(byLearner.entries()).map(([learnerId, records]) => {
		const sorted = records
			.slice()
			.sort((a, b) => new Date(a.completed_at).getTime() - new Date(b.completed_at).getTime());
		const lastThree = sorted.slice(-3);
		const previousThree = sorted.slice(-6, -3);
		const lastAverage = lastThree.length
			? lastThree.reduce((sum, session) => sum + session.score, 0) / lastThree.length
			: 0;
		const previousAverage = previousThree.length
			? previousThree.reduce((sum, session) => sum + session.score, 0) / previousThree.length
			: 0;
		const change = lastAverage - previousAverage;
		const latestSession = lastThree[lastThree.length - 1];
		return {
			id: learnerId,
			name: latestSession?.learner_name ?? `Learner ${learnerId}`,
			change,
			summary: previousThree.length
				? `${Math.round(change * 100)} pts vs prior sessions`
				: "Strong recent performance",
		};
	});

	return entries
		.filter((entry) => entry.change > 0.02)
		.sort((a, b) => b.change - a.change)
		.slice(0, 4);
}

function buildVelocitySeries(sessions: SessionSummary[]): VelocitySample[] {
	const now = Date.now();
	const bucketSizeMs = 5 * 60 * 1000;
	const bucketCount = 12;
	const buckets = Array.from({ length: bucketCount }).map((_, index) => {
		const end = now - index * bucketSizeMs;
		return {
			label: new Date(end).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
			count: 0,
		};
	});

	for (const session of sessions) {
		const timestamp = new Date(session.completed_at).getTime();
		const diff = now - timestamp;
		if (diff < 0 || diff > bucketCount * bucketSizeMs) {
			continue;
		}
		const bucketIndex = Math.floor(diff / bucketSizeMs);
		const bucket = buckets[bucketCount - 1 - bucketIndex];
		if (bucket) {
			bucket.count += 1;
		}
	}

	return buckets
		.reverse()
		.map((bucket) => ({
			timestamp: bucket.label,
			sessions: bucket.count,
		}));
}

function computeHintsDeltaValue(sessions: SessionSummary[]): number {
	const latest = sessions.slice(0, 5).reduce((sum, session) => sum + session.hints_used, 0);
	const previous = sessions.slice(5, 10).reduce((sum, session) => sum + session.hints_used, 0);
	return latest - previous;
}

function computeHintsDelta(sessions: SessionSummary[]): string | undefined {
	const delta = computeHintsDeltaValue(sessions);
	if (!delta) {
		return undefined;
	}
	return `${delta > 0 ? "+" : "-"}${Math.abs(delta)} vs prev window`;
}
