import api from "./client";
import type { QuizAttemptRequest, QuizResponse, SessionResponse } from "@/types/api";

export async function fetchQuiz(params: {
	topic: string;
	count?: number;
	difficulty?: string;
	seed?: number;
}): Promise<QuizResponse> {
	const response = await api.get<QuizResponse>("/quizzes", {
		params: {
			count: 10,
			...params,
		},
	});
	return response.data;
}

export async function submitQuizAttempt(payload: QuizAttemptRequest): Promise<SessionResponse> {
	const response = await api.post<SessionResponse>("/quizzes/attempts", payload);
	return response.data;
}
