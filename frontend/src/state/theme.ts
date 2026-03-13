import { create } from "zustand";

export type ThemePreference = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

interface ThemeState {
	theme: ThemePreference;
	resolvedTheme: ResolvedTheme | null;
	initialize: () => void;
	setTheme: (theme: ThemePreference) => void;
	setResolvedTheme: (theme: ResolvedTheme) => void;
	toggleTheme: () => void;
}

const STORAGE_KEY = "adaptive-learning-theme";

export const useThemeStore = create<ThemeState>((set, get) => ({
	theme: "system",
	resolvedTheme: null,
	initialize: () => {
		if (typeof window === "undefined") {
			return;
		}

		const stored = window.localStorage.getItem(STORAGE_KEY) as ThemePreference | null;
		if (stored === "light" || stored === "dark" || stored === "system") {
			set({ theme: stored });
		}
	},
	setTheme: (theme) => {
		if (typeof window !== "undefined") {
			window.localStorage.setItem(STORAGE_KEY, theme);
		}
		set({ theme });
	},
	setResolvedTheme: (theme) => set({ resolvedTheme: theme }),
	toggleTheme: () => {
		const currentResolved = get().resolvedTheme ?? "light";
		const next = currentResolved === "dark" ? "light" : "dark";
		get().setTheme(next);
	},
}));
