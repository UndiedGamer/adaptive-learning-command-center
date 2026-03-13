import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
	resolve: {
		alias: {
			"@/app": path.resolve(__dirname, "app"),
			"@/components": path.resolve(__dirname, "src/components"),
			"@/api": path.resolve(__dirname, "src/api"),
			"@/hooks": path.resolve(__dirname, "src/hooks"),
			"@/data": path.resolve(__dirname, "src/data"),
			"@/types": path.resolve(__dirname, "src/types"),
			"@/state": path.resolve(__dirname, "src/state"),
			"@/lib": path.resolve(__dirname, "src/lib"),
		},
	},
	test: {
		environment: "node",
	},
});
