export interface QuizQuestion {
	prompt: string;
	choices: string[];
	answerIndex: number;
	hint?: string;
}

export type QuizBank = Record<string, QuizQuestion[]>;

export const QUIZ_BANK: QuizBank = {
	fractions: [
		{
			prompt: "Which fraction is equivalent to 3/4?",
			choices: ["6/8", "8/12", "9/10", "15/24"],
			answerIndex: 0,
			hint: "Multiply numerator and denominator by the same number."
		},
		{
			prompt: "Add 2/5 and 3/10.",
			choices: ["4/15", "1/2", "7/10", "5/7"],
			answerIndex: 2,
			hint: "Find a common denominator before adding."
		},
		{
			prompt: "A recipe needs 1 1/2 cups of sugar. How many cups are needed for 3 recipes?",
			choices: ["3 cups", "4 1/2 cups", "5 cups", "6 1/2 cups"],
			answerIndex: 1,
			hint: "Multiply the mixed number by 3."
		}
	],
	"climate-change": [
		{
			prompt: "Which gas is the largest contributor to the greenhouse effect from human activity?",
			choices: ["Nitrous oxide", "Carbon dioxide", "Methane", "Ozone"],
			answerIndex: 1,
			hint: "Think of emissions from burning fossil fuels."
		},
		{
			prompt: "Which of the following is direct evidence of climate change?",
			choices: ["Increased volcanic activity", "Rising global average temperatures", "Changes in Earth’s orbit", "Higher earthquake frequency"],
			answerIndex: 1,
			hint: "Look for long-term temperature trends."
		},
		{
			prompt: "What is one effective mitigation strategy for climate change?",
			choices: ["Building more roads", "Increasing fossil fuel use", "Expanding renewable energy", "Cutting down forests"],
			answerIndex: 2,
			hint: "Focus on reducing greenhouse gas emissions."
		}
	],
	default: [
		{
			prompt: "Learning analytics primarily helps instructors…",
			choices: ["Grade assignments", "Personalize content", "Design hardware", "Store backups"],
			answerIndex: 1,
			hint: "Focus on adapting experiences."
		},
		{
			prompt: "Adaptive systems rely on which type of data?",
			choices: ["Random samples", "Learner interaction logs", "Lecture transcripts", "Syllabus PDFs"],
			answerIndex: 1,
			hint: "Think clicks, scores, and timing."
		}
	]
};
