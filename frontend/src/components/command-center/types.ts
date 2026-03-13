export type TrendDirection = "up" | "down" | "steady";

export interface PrimaryAlert {
	status: "critical" | "warning" | "info";
	title: string;
	description: string;
	actionLabel?: string;
}

export interface PulseMetric {
	label: string;
	value: string;
	deltaLabel?: string;
	trend: TrendDirection;
}

export interface AtRiskLearner {
	id: number;
	name: string;
	cluster: string;
	accuracy: number;
	streak: string;
}

export interface TopicHotspot {
	topic: string;
	struggleRate: number;
	change: number;
}

export interface MomentumEntry {
	id: number;
	name: string;
	change: number;
	summary: string;
}

export interface VelocitySample {
	timestamp: string;
	sessions: number;
}

export interface CohortPulseSnapshot {
	generatedAt: string;
	primaryAlert: PrimaryAlert | null;
	metrics: PulseMetric[];
	atRiskLearners: AtRiskLearner[];
	topicHotspots: TopicHotspot[];
	momentumLeaders: MomentumEntry[];
	velocitySeries: VelocitySample[];
}
