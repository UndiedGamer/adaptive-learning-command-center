import { describe, expect, it } from "vitest";

import { createCohortPulseSnapshot } from "../useCohortPulse";
import type { LearnerSummary, SessionSummary } from "../../types/api";

function buildLearner(
	id: number,
	name: string,
	accuracy: number | null,
	extras?: Partial<LearnerSummary>,
): LearnerSummary {
	return {
		id,
		name,
		created_at: new Date(Date.now() - id * 1000).toISOString(),
		last_accuracy: accuracy,
		last_cluster: extras?.last_cluster ?? "Foundations",
		grade_level: extras?.grade_level ?? null,
		last_avg_time: extras?.last_avg_time ?? null,
		last_hint_rate: extras?.last_hint_rate ?? null,
	};
}

function buildSession(params: Partial<SessionSummary> & Pick<SessionSummary, "id">): SessionSummary {
	const now = Date.now();
	return {
		learner_id: params.learner_id ?? 1,
		learner_name: params.learner_name ?? `Learner ${params.learner_id ?? 1}`,
		content_id: params.content_id ?? 1,
		content_title: params.content_title ?? "Concept Check",
		content_topic: params.content_topic ?? "Foundations",
		score: params.score ?? 0.7,
		time_spent_seconds: params.time_spent_seconds ?? 180,
		hints_used: params.hints_used ?? 0,
		completed_at: params.completed_at ?? new Date(now - params.id * 60_000).toISOString(),
		difficulty_presented: params.difficulty_presented ?? "medium",
		modality_presented: params.modality_presented ?? "quiz",
		id: params.id,
	};
}

describe("createCohortPulseSnapshot", () => {
	it("aggregates metrics, alerts, and series with recent improvements", () => {
		const learners: LearnerSummary[] = [
			buildLearner(1, "Mia", 0.48, { last_cluster: "Foundations" }),
			buildLearner(2, "Noah", 0.74, { last_cluster: "Applied" }),
			buildLearner(3, "Ava", 0.62, { last_cluster: "Conceptual" }),
		];

		const sessions: SessionSummary[] = [
			buildSession({ id: 1, learner_id: 1, hints_used: 1, score: 0.86, content_topic: "Fractions" }),
			buildSession({ id: 2, learner_id: 1, hints_used: 1, score: 0.83, content_topic: "Fractions" }),
			buildSession({ id: 3, learner_id: 1, hints_used: 2, score: 0.79, content_topic: "Fractions" }),
			buildSession({ id: 4, learner_id: 2, hints_used: 0, score: 0.71, content_topic: "Geometry" }),
			buildSession({ id: 5, learner_id: 2, hints_used: 1, score: 0.64, content_topic: "Geometry" }),
			buildSession({ id: 6, learner_id: 2, hints_used: 0, score: 0.62, content_topic: "Geometry" }),
			buildSession({ id: 7, learner_id: 3, hints_used: 2, score: 0.55, content_topic: "Geometry" }),
			buildSession({ id: 8, learner_id: 3, hints_used: 4, score: 0.52, content_topic: "Measurement" }),
			buildSession({ id: 9, learner_id: 1, hints_used: 3, score: 0.49, content_topic: "Fractions" }),
			buildSession({ id: 10, learner_id: 1, hints_used: 2, score: 0.44, content_topic: "Fractions" }),
		];

		const snapshot = createCohortPulseSnapshot(learners, sessions);

		expect(snapshot.metrics.find((metric) => metric.label === "Active learners")?.value).toBe("3");
		expect(snapshot.metrics.find((metric) => metric.label === "Hints dispensed")?.value).toBe("16");

		const accuracyMetric = snapshot.metrics.find((metric) => metric.label === "Avg accuracy");
		expect(accuracyMetric?.trend).toBe("up");
		expect(accuracyMetric?.deltaLabel).toMatch(/\+/);

		expect(snapshot.primaryAlert?.status).toBe("critical");
		expect(snapshot.atRiskLearners[0]?.name).toBe("Mia");

		expect(snapshot.topicHotspots.length).toBeGreaterThan(0);
		expect(snapshot.velocitySeries.length).toBeGreaterThan(0);
	});

	it("handles empty datasets without throwing", () => {
		const snapshot = createCohortPulseSnapshot([], []);

		expect(snapshot.metrics.find((metric) => metric.label === "Active learners")?.value).toBe("0");
		expect(snapshot.metrics.find((metric) => metric.label === "Avg accuracy")?.deltaLabel).toBeUndefined();
		expect(snapshot.primaryAlert).toBeNull();
		expect(snapshot.atRiskLearners).toHaveLength(0);
		expect(snapshot.topicHotspots).toHaveLength(0);
		expect(snapshot.momentumLeaders).toHaveLength(0);
	});
});
