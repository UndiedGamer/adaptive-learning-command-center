import type { Metadata } from "next";

import StudentPracticePage from "@/components/student/PracticePage";

export const metadata: Metadata = {
	title: "Adaptive Practice Studio",
	description: "Jump in as a learner persona and experience real-time personalization.",
};

export default function StudentLandingPage() {
	return <StudentPracticePage variant="student" />;
}
