"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ReactNode, useEffect, useState } from "react";

import { useThemeStore } from "@/state/theme";

const createQueryClient = () =>
	new QueryClient({
		defaultOptions: {
			queries: {
				staleTime: 5 * 60 * 1000,
				refetchOnWindowFocus: false,
			},
			mutations: {
				retry: 1,
			},
		},
	});

const applyThemeClass = (theme: "light" | "dark") => {
	const root = document.documentElement;
	root.classList.remove("light", "dark");
	root.classList.add(theme);
	root.dataset.theme = theme;
};

export function Providers({ children }: { children: ReactNode }) {
	const theme = useThemeStore((state) => state.theme);
	const resolvedTheme = useThemeStore((state) => state.resolvedTheme);
	const initialize = useThemeStore((state) => state.initialize);
	const setResolvedTheme = useThemeStore((state) => state.setResolvedTheme);

	useEffect(() => {
		initialize();
	}, [initialize]);

	useEffect(() => {
		if (theme === "system") {
			const systemPrefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
			setResolvedTheme(systemPrefersDark ? "dark" : "light");
			return;
		}

		setResolvedTheme(theme);
	}, [theme, setResolvedTheme]);

	useEffect(() => {
		if (!resolvedTheme) {
			return;
		}

		applyThemeClass(resolvedTheme);
	}, [resolvedTheme]);

	useEffect(() => {
		const media = window.matchMedia("(prefers-color-scheme: dark)");
		const listener = (event: MediaQueryListEvent) => {
			if (useThemeStore.getState().theme === "system") {
				setResolvedTheme(event.matches ? "dark" : "light");
			}
		};

		media.addEventListener("change", listener);
		return () => media.removeEventListener("change", listener);
	}, [setResolvedTheme]);

	const [queryClient] = useState(() => createQueryClient());

	return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
