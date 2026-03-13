import api from "./client";
import type { SessionResponse, SessionSummary } from "@/types/api";

export interface SessionPayload {
	learner_id: number;
	content_id: number;
	score: number;
	time_spent_seconds: number;
	hints_used: number;
}

export async function fetchSessions(params?: {
	learner_id?: number;
	limit?: number;
}): Promise<SessionSummary[]> {
	const response = await api.get<SessionSummary[]>("/sessions", { params });
	return response.data;
}

export async function recordSession(payload: SessionPayload): Promise<SessionResponse> {
	const response = await api.post<SessionResponse>("/sessions", payload);
	return response.data;
}
