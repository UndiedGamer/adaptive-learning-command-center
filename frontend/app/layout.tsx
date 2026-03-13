import type { Metadata } from "next";
import type { ReactNode } from "react";

import { Providers } from "./providers";
import { ShellContainer } from "./shell-container";
import "./globals.css";

export const metadata: Metadata = {
	title: "Adaptive Learning Studio",
	description:
		"Personalized learning control center for educators and students.",
};

export default function RootLayout({
	children,
}: {
	children: ReactNode;
}) {
	return (
		<html lang="en" className="light">
			<body className="min-h-screen bg-background text-foreground antialiased transition-colors duration-300">
				<Providers>
					<ShellContainer>{children}</ShellContainer>
				</Providers>
			</body>
		</html>
	);
}
