"use client";

import clsx from "clsx";
import Link from "next/link";
import { usePathname } from "next/navigation";

const navigation = [
	{ href: "/", label: "Overview" },
	{ href: "/learners", label: "Learners" },
	{ href: "/sessions", label: "Sessions" },
	{ href: "/content", label: "Content" },
	{ href: "/recommendations", label: "Recommendations" },
	{ href: "/student", label: "Student mode" },
	{ href: "/quiz", label: "Quiz" },
];

export function SidebarNav({
	onNavigate,
}: {
	onNavigate?: () => void;
}) {
	const pathname = usePathname();

	return (
		<nav className="flex h-full flex-col gap-4 px-4 py-6 text-foreground">
			<div className="px-2 text-xs font-semibold uppercase tracking-[0.24em] text-muted">
				Navigation
			</div>
			<ul className="space-y-1">
				{navigation.map((item) => {
					const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
					return (
						<li key={item.href}>
							<Link
								href={item.href}
								className={clsx(
									"flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition",
									isActive
										? "bg-primaryHighlight text-primary-700 shadow-sm ring-1 ring-primary/10 hover:bg-primaryHighlight dark:text-primary-200 dark:ring-primary/30"
										: "text-muted hover:bg-card hover:text-foreground dark:text-muted"
								)}
								onClick={onNavigate}
							>
								<span aria-hidden className="text-base">
									•
								</span>
								<span>{item.label}</span>
							</Link>
						</li>
					);
				})}
			</ul>
		</nav>
	);
}
