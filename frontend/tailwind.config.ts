import type { Config } from "tailwindcss";

export default {
	darkMode: "class",
	content: [
		"./app/**/*.{ts,tsx,js,jsx}",
		"./components/**/*.{ts,tsx,js,jsx}",
		"./src/**/*.{ts,tsx,js,jsx}"
	],
	theme: {
		extend: {
			fontFamily: {
				display: ["Space Grotesk", "Inter", "system-ui", "sans-serif"],
				sans: ["Inter", "system-ui", "sans-serif"],
			},
			colors: {
				background: "var(--color-background)",
				foreground: "var(--color-foreground)",
				muted: "var(--color-muted)",
				card: "var(--color-card)",
				border: "var(--color-border)",
				borderSoft: "var(--color-border-soft)",
				borderStrong: "var(--color-border-strong)",
				surfaceMuted: "var(--color-surface-muted)",
				primaryHighlight: "var(--color-primary-highlight)",
				accent: {
					50: "#f4f8ff",
					100: "#e8f0ff",
					200: "#d1e2ff",
					300: "#a0c4ff",
					400: "#6ea2ff",
					500: "#3f82ff",
					600: "#2566dd",
					700: "#1d50b0",
					800: "#1a428c",
					900: "#183974",
				},
				primary: {
					50: "#f2f7ff",
					100: "#dbe8ff",
					200: "#b7d1ff",
					300: "#8ab3ff",
					400: "#5b94ff",
					500: "#3579f2",
					600: "#1f5fd6",
					700: "#154bb0",
					800: "#123d8a",
					900: "#103471"
				},
			},
			boxShadow: {
				glow: "0 10px 40px -25px rgba(37, 102, 221, 0.65)",
			},
			backgroundImage: {
				"hero-radial": "radial-gradient(circle at top left, rgba(63,130,255,0.25), transparent 55%)",
				"hero-conic": "conic-gradient(from 180deg at 50% 50%, rgba(63,130,255,0.25) 0deg, rgba(29,80,176,0.35) 120deg, rgba(13,99,241,0.1) 240deg, rgba(63,130,255,0.25) 360deg)",
			},
			keyframes: {
				"pulse-soft": {
					"0%, 100%": { transform: "translateY(0)" },
					"50%": { transform: "translateY(-4px)" },
				},
			},
			animation: {
				"pulse-soft": "pulse-soft 6s ease-in-out infinite",
			},
		},
	},
	plugins: []
} satisfies Config;
