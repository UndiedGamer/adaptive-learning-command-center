"use client";

import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

type ConnectionStatus = "idle" | "connecting" | "open" | "closed" | "error";

type CohortPulseEvent = {
	type: string;
	[key: string]: unknown;
};

function buildWebSocketUrl(): string | null {
	if (typeof window === "undefined") {
		return null;
	}

	const baseEnv = process.env.NEXT_PUBLIC_WS_BASE_URL ?? process.env.NEXT_PUBLIC_API_BASE_URL ?? "";
	let baseUrl = baseEnv.trim();

	if (!baseUrl) {
		baseUrl = window.location.origin;
	} else if (!baseUrl.startsWith("http") && !baseUrl.startsWith("ws")) {
		const prefix = baseUrl.startsWith("/") ? "" : "/";
		baseUrl = `${window.location.origin}${prefix}${baseUrl}`;
	}

	try {
		const url = new URL(baseUrl);
		url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
		url.pathname = `${url.pathname.replace(/\/$/, "")}/realtime/pulse`;
		return url.toString();
	} catch (error) {
		console.warn("Unable to construct websocket url", error);
		return null;
	}
}

export function useCohortPulseRealtime(): { status: ConnectionStatus } {
	const queryClient = useQueryClient();
	const [status, setStatus] = useState<ConnectionStatus>("idle");
	const retryRef = useRef<ReturnType<typeof setTimeout> | null>(null);
	const socketRef = useRef<WebSocket | null>(null);
	const attemptsRef = useRef(0);

	useEffect(() => {
		let active = true;

		const wsUrl = buildWebSocketUrl();
		if (!wsUrl) {
			setStatus("error");
			return () => {
				active = false;
				if (retryRef.current) {
					clearTimeout(retryRef.current);
				}
			};
		}

		function scheduleReconnect() {
			if (!active) {
				return;
			}
			const delay = Math.min(30_000, 1_000 * 2 ** attemptsRef.current);
			retryRef.current = setTimeout(() => connect(), delay);
		}

		function handleMessage(event: MessageEvent) {
			try {
				const payload = JSON.parse(event.data) as CohortPulseEvent;
				if (payload.type === "session_saved") {
					setStatus("open");
					queryClient.invalidateQueries({ queryKey: ["cohort-pulse"] });
					queryClient.invalidateQueries({ queryKey: ["learners"] });
					queryClient.invalidateQueries({
						predicate: (query) => {
							const key = query.queryKey as unknown[];
							return Array.isArray(key) && key[0] === "sessions";
						},
					});
				}
			} catch (error) {
				console.warn("Failed to parse cohort pulse event", error);
			}
		}

		function connect() {
			if (!active) {
				return;
			}
			if (!wsUrl) {
				setStatus("error");
				return;
			}
			if (retryRef.current) {
				clearTimeout(retryRef.current);
			}

			setStatus("connecting");
			const socket = new WebSocket(wsUrl);
			socketRef.current = socket;
			attemptsRef.current += 1;

			socket.onopen = () => {
				attemptsRef.current = 0;
				setStatus("open");
			};

			socket.onmessage = handleMessage;

			socket.onerror = () => {
				setStatus("error");
			};

			socket.onclose = () => {
				setStatus("closed");
				scheduleReconnect();
			};
		}

		connect();

		return () => {
			active = false;
			if (retryRef.current) {
				clearTimeout(retryRef.current);
			}
			if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
				socketRef.current.close();
			}
		};
	}, [queryClient]);

	return { status };
}
