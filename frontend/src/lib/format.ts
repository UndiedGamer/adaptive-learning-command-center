export function formatPercent(value: number | null | undefined, fractionDigits = 0): string {
	if (value === null || value === undefined || Number.isNaN(value)) {
		return "–";
	}
	return `${(value * 100).toFixed(fractionDigits)}%`;
}

export function formatDuration(seconds: number | null | undefined): string {
	if (!seconds && seconds !== 0) {
		return "–";
	}
	const minutes = Math.floor(seconds / 60);
	const remainingSeconds = seconds % 60;
	if (minutes === 0) {
		return `${remainingSeconds}s`;
	}
	return `${minutes}m ${remainingSeconds}s`;
}

export function formatDate(value: string | Date): string {
	const date = typeof value === "string" ? new Date(value) : value;
	return date.toLocaleString();
}
