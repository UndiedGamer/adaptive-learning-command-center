import api from "./client";
import type {
	ContentItem,
	LearnerResponse,
	LearnerSummary,
	RecommendationResponse,
} from "@/types/api";

export async function fetchLearners(): Promise<LearnerSummary[]> {
	const response = await api.get<LearnerSummary[]>("/learners");
	return response.data;
}

export async function createOrGetLearner(payload: {
	name: string;
	grade_level?: string;
}): Promise<LearnerResponse> {
	const response = await api.post<LearnerResponse>("/learners", payload);
	return response.data;
}

export async function fetchLearnerProfile(learnerId: number): Promise<LearnerResponse> {
	const response = await api.get<LearnerResponse>(`/learners/${learnerId}/profile`);
	return response.data;
}

export async function fetchLearnerNextContent(learnerId: number): Promise<ContentItem> {
	const response = await api.get<ContentItem>(`/learners/${learnerId}/next-content`);
	return response.data;
}

export async function fetchLearnerRecommendations(
	learnerId: number,
): Promise<RecommendationResponse> {
	const response = await api.get<RecommendationResponse>(`/learners/${learnerId}/recommendations`);
	return response.data;
}
