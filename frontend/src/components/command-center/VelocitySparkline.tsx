"use client";

import { ResponsiveContainer, Area, AreaChart, CartesianGrid, Tooltip, XAxis, YAxis } from "recharts";

import type { VelocitySample } from "./types";

const tooltipStyle = {
	backgroundColor: "rgba(15, 23, 42, 0.85)",
	border: "1px solid rgba(148, 163, 184, 0.4)",
	borderRadius: "12px",
	padding: "8px 10px",
	color: "white",
	fontSize: "12px",
};

export function VelocitySparkline({ series }: { series: VelocitySample[] }) {
	return (
		<section className="relative overflow-hidden rounded-3xl border border-borderSoft bg-card p-6 shadow-sm backdrop-blur">
			<div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-primary-500/18 via-primary-500/8 to-transparent" aria-hidden />
			<div className="relative flex items-center justify-between">
				<div>
					<p className="text-xs font-semibold uppercase tracking-wide text-primary-500 dark:text-primary-200">Session velocity</p>
					<h3 className="text-lg font-semibold text-foreground">Activity in the last hour</h3>
				</div>
				<span className="text-xs text-muted">Sessions / 5 min</span>
			</div>

			<div className="relative mt-4 h-48 w-full">
				<ResponsiveContainer width="100%" height="100%">
					<AreaChart data={series} margin={{ top: 10, right: 0, left: -20, bottom: 0 }}>
						<defs>
							<linearGradient id="velocityGradient" x1="0" y1="0" x2="0" y2="1">
								<stop offset="0%" stopColor="#3b82f6" stopOpacity={0.4} />
								<stop offset="80%" stopColor="#3b82f6" stopOpacity={0.05} />
							</linearGradient>
						</defs>
						<CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.25)" vertical={false} />
						<XAxis dataKey="timestamp" tick={{ fill: "#94a3b8", fontSize: 11 }} axisLine={false} tickLine={false} padding={{ left: 10, right: 10 }} />
						<YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} axisLine={false} tickLine={false} width={30} allowDecimals={false} />
						<Tooltip
							contentStyle={tooltipStyle}
							labelStyle={{ color: "rgba(226, 232, 240, 0.9)", marginBottom: 4 }}
							formatter={(value: number) => [`${value} sessions`, ""]}
						/>
						<Area
							type="monotone"
							dataKey="sessions"
							stroke="#3579f2"
							strokeWidth={2}
							fill="url(#velocityGradient)"
							dot={{ stroke: "#3579f2", strokeWidth: 1.5, r: 3 }}
							activeDot={{ r: 5, strokeWidth: 0 }}
						/>
					</AreaChart>
				</ResponsiveContainer>
			</div>
		</section>
	);
}
