import type { Metadata } from "next";

import StudentPracticePage from "@/components/student/PracticePage";

type QuizLandingPageProps = {
	searchParams?: {
		learnerId?: string;
		contentId?: string;
	};
};

export const metadata: Metadata = {
	title: "Live Quiz Practice",
	description: "Run the adaptive 10-question quiz and capture session metrics in real time.",
};

export default function QuizLandingPage({ searchParams = {} }: QuizLandingPageProps) {
	const { learnerId, contentId } = searchParams;
	const parsedLearnerId = learnerId ? Number.parseInt(learnerId, 10) : undefined;
	const parsedContentId = contentId ? Number.parseInt(contentId, 10) : undefined;
	const initialLearnerId = parsedLearnerId !== undefined && !Number.isNaN(parsedLearnerId) ? parsedLearnerId : undefined;
	const initialContentId = parsedContentId !== undefined && !Number.isNaN(parsedContentId) ? parsedContentId : undefined;

	return (
		<StudentPracticePage
			variant="quiz"
			focused
			initialLearnerId={initialLearnerId}
			initialContentId={initialContentId}
		/>
	);
}
