"use client";

import clsx from "clsx";
import type { ReactNode } from "react";

import { SidebarNav } from "@/components/layout/SidebarNav";
import { TopNav } from "@/components/layout/TopNav";
import { useUIStore } from "@/state/ui";

export function AppShell({ children }: { children: ReactNode }) {
	const sidebarOpen = useUIStore((state) => state.sidebarOpen);
	const closeSidebar = useUIStore((state) => state.closeSidebar);

	return (
		<div className="flex min-h-screen bg-background text-foreground">
			<div className="relative z-40 md:hidden" role="dialog" aria-modal="true">
				<div
					className={clsx(
						"fixed inset-0 bg-slate-900/50 transition-opacity dark:bg-slate-900/70",
						sidebarOpen ? "opacity-100" : "pointer-events-none opacity-0"
					)}
					onClick={closeSidebar}
					aria-hidden
				/>
				<aside
					className={clsx(
						"fixed inset-y-0 left-0 w-72 origin-left transform border-r border-border bg-card shadow-xl backdrop-blur transition-transform",
						sidebarOpen ? "translate-x-0" : "-translate-x-full"
					)}
				>
					<div className="flex h-16 items-center gap-2 border-b border-border px-4 text-lg font-semibold">
						<span aria-hidden>🎯</span>
						<span>Adaptive Studio</span>
					</div>
					<SidebarNav onNavigate={closeSidebar} />
				</aside>
			</div>

			<aside className="hidden w-72 flex-none border-r border-border bg-card backdrop-blur md:block">
				<div className="flex h-16 items-center gap-2 border-b border-border px-4 text-lg font-semibold">
					<span aria-hidden>🎯</span>
					<span>Adaptive Studio</span>
				</div>
				<SidebarNav />
			</aside>

			<div className="flex flex-1 flex-col">
				<TopNav />
				<main className="flex-1 bg-hero-radial px-4 py-6 sm:px-6 lg:px-8">{children}</main>
			</div>
		</div>
	);
}
