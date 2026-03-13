"use client";

import type { ReactNode } from "react";
import { useMemo } from "react";
import { usePathname } from "next/navigation";

import { AppShell } from "@/components/layout/AppShell";

const shellExclusions = ["/quiz", "/command-center"];

export function ShellContainer({ children }: { children: ReactNode }) {
	const pathname = usePathname();

	const shouldWrapWithShell = useMemo(() => {
		if (!pathname) {
			return true;
		}

		return !shellExclusions.some((excluded) => pathname === excluded || pathname.startsWith(`${excluded}/`));
	}, [pathname]);

	if (!shouldWrapWithShell) {
		return <>{children}</>;
	}

	return <AppShell>{children}</AppShell>;
}
