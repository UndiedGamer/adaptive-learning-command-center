"use client";

import { ResponsiveContainer, Tooltip, Pie, PieChart, Cell } from "recharts";

interface ClusterDistributionProps {
	data: {
		cluster: string;
		value: number;
	}[];
}

const COLORS = ["#2563eb", "#f97316", "#059669", "#a855f7", "#fb7185"];

export function ClusterDistribution({ data }: ClusterDistributionProps) {
	return (
		<div className="h-64 w-full">
			<ResponsiveContainer>
				<PieChart>
					<Pie
						data={data}
						dataKey="value"
						nameKey="cluster"
						outerRadius={100}
						innerRadius={50}
						paddingAngle={3}
					>
						{data.map((entry, index) => (
							<Cell key={entry.cluster} fill={COLORS[index % COLORS.length]} />
						))}
					</Pie>
					<Tooltip
						formatter={(value: number, _name, props) => [`${value} learners`, props.payload.cluster]}
					/>
				</PieChart>
			</ResponsiveContainer>
		</div>
	);
}
