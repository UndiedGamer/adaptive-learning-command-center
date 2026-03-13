import api from "./client";
import type { ContentItem } from "@/types/api";

export async function fetchContent(): Promise<ContentItem[]> {
	const response = await api.get<ContentItem[]>("/content");
	return response.data;
}

export async function fetchContentItem(contentId: number): Promise<ContentItem> {
	const response = await api.get<ContentItem>(`/content/${contentId}`);
	return response.data;
}
