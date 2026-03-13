"use client";

import { useMemo } from "react";

import { useThemeStore } from "@/state/theme";
import { useUIStore } from "@/state/ui";

export function TopNav() {
	const toggleSidebar = useUIStore((state) => state.toggleSidebar);
	const theme = useThemeStore((state) => state.theme);
	const resolvedTheme = useThemeStore((state) => state.resolvedTheme);
	const toggleTheme = useThemeStore((state) => state.toggleTheme);

	const themeLabel = useMemo(() => {
		if (theme === "system") {
			return resolvedTheme === "dark" ? "Dark" : "Light";
		}
		return theme === "dark" ? "Dark" : "Light";
	}, [resolvedTheme, theme]);

	return (
		<header className="sticky top-0 z-30 border-b border-border bg-card backdrop-blur">
			<div className="flex items-center justify-between gap-3 px-4 py-3">
				<div className="flex items-center gap-3">
					<button
						type="button"
						className="inline-flex items-center justify-center rounded-md border border-border bg-card px-2.5 py-2 text-muted shadow-sm transition hover:border-primary/40 hover:text-primary-500 focus:outline-none focus:ring-2 focus:ring-primary/40 focus:ring-offset-1 focus:ring-offset-background md:hidden"
						onClick={toggleSidebar}
						aria-label="Toggle navigation menu"
					>
						<span className="text-lg" aria-hidden>
							☰
						</span>
					</button>
					<div>
						<div className="text-xs font-semibold uppercase tracking-[0.3em] text-muted">Adaptive Learning Studio</div>
						<div className="font-display text-lg font-semibold text-foreground">Command Center</div>
					</div>
				</div>
				<div className="flex items-center gap-3">
					<button
						type="button"
						className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-2 text-sm font-medium text-muted shadow-sm transition hover:border-primary/40 hover:text-primary-500 focus:outline-none focus:ring-2 focus:ring-primary/40 focus:ring-offset-1 focus:ring-offset-background"
						onClick={toggleTheme}
					>
						<span aria-hidden className="text-lg">
							{resolvedTheme === "dark" ? "🌙" : "☀️"}
						</span>
						<span>{themeLabel} mode</span>
					</button>
					<div className="hidden items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-sm font-medium text-muted shadow-sm sm:flex">
						<span className="inline-flex h-2.5 w-2.5 animate-pulse-soft rounded-full bg-emerald-500" aria-hidden />
						<span className="text-xs uppercase tracking-[0.3em] text-muted">Backend · FastAPI</span>
					</div>
				</div>
			</div>
		</header>
	);
}
