export type Difficulty = "easy" | "medium" | "hard" | "challenge";
export type Modality = "quiz" | "video" | "article" | "interactive";

export interface LearnerSummary {
	id: number;
	name: string;
	grade_level?: string | null;
	created_at: string;
	last_cluster?: string | null;
	last_accuracy?: number | null;
	last_avg_time?: number | null;
	last_hint_rate?: number | null;
}

export interface Recommendation {
	title: string;
	url?: string | null;
	modality: Modality;
	difficulty: Difficulty;
	reason: string;
}

export interface ContentItem {
	id: number;
	topic: string;
	title: string;
	summary: string;
	difficulty: Difficulty;
	modality: Modality;
	estimated_duration: number;
	rationale?: string | null;
}

export interface LearnerProfile {
	learner_id: number;
	cluster: "struggling" | "steady" | "advanced";
	accuracy: number;
	avg_time_seconds: number;
	hint_rate: number;
	streak: number;
	sessions_completed: number;
	recent_topics: string[];
	mastery_score: number;
	recommendations: Recommendation[];
	narrative: string;
}

export interface LearnerResponse {
	learner: LearnerSummary;
	profile: LearnerProfile;
}

export interface SessionResponse {
	content: ContentItem;
	feedback: string;
	profile: LearnerProfile;
}

export interface RecommendationResponse {
	learner_id: number;
	resources: Recommendation[];
}

export interface SessionSummary {
	id: number;
	learner_id: number;
	learner_name: string;
	content_id: number;
	content_title: string;
	content_topic: string;
	score: number;
	time_spent_seconds: number;
	hints_used: number;
	completed_at: string;
	difficulty_presented: Difficulty;
	modality_presented: Modality;
}

export interface ResourceItem {
	id: number;
	topic: string;
	title: string;
	url: string;
	description: string;
	modality: Modality;
	difficulty: Difficulty;
}

export interface QuizQuestion {
	prompt: string;
	choices: string[];
	correct_index: number;
	hint?: string | null;
}

export interface QuizResponse {
	topic: string;
	questions: QuizQuestion[];
}

export interface QuizAttemptRequest {
	learner_id: number;
	content_id: number;
	score: number;
	total_time_seconds: number;
	answer_changes: number;
	hints_used: number;
	question_count: number;
}
