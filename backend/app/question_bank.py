from __future__ import annotations

import random
from dataclasses import dataclass
from math import gcd
from typing import Callable, List, Optional

Fraction = tuple[int, int]


@dataclass
class GeneratedQuestion:
    prompt: str
    choices: List[str]
    correct_index: int
    hint: Optional[str] = None


_FRACTION_TOPICS = {"fractions", "fraction-addition", "fraction", "mixed-numbers"}
_CLIMATE_TOPICS = {"climate", "climate-change", "climate change", "global-warming"}


def _lcm(a: int, b: int) -> int:
    return abs(a * b) // gcd(a, b)


def _format_fraction(numerator: int, denominator: int) -> str:
    if denominator == 1:
        return str(numerator)
    return f"{numerator}/{denominator}"


def _simplify_fraction(numerator: int, denominator: int) -> Fraction:
    common = gcd(numerator, denominator)
    return numerator // common, denominator // common


def _equivalent_fraction_question(rng: random.Random) -> GeneratedQuestion:
    numerator = rng.randint(1, 8)
    denominator = rng.randint(numerator + 1, 12)
    multiplier = rng.randint(2, 4)
    correct = _format_fraction(numerator * multiplier, denominator * multiplier)
    distractors = {
        _format_fraction(numerator * multiplier, denominator),
        _format_fraction(numerator, denominator * multiplier),
        _format_fraction((numerator + 1) * multiplier, denominator * multiplier),
    }
    choices = list(distractors)
    choices.append(correct)
    rng.shuffle(choices)
    correct_index = choices.index(correct)
    prompt = f"Which fraction is equivalent to {_format_fraction(numerator, denominator)}?"
    hint = "Multiply numerator and denominator by the same number to stay equivalent."
    return GeneratedQuestion(prompt=prompt, choices=choices, correct_index=correct_index, hint=hint)


def _addition_fraction_question(rng: random.Random) -> GeneratedQuestion:
    a_num = rng.randint(1, 5)
    a_den = rng.randint(4, 10)
    b_num = rng.randint(1, 5)
    b_den = rng.randint(4, 10)
    lcm_den = _lcm(a_den, b_den)
    total_num = a_num * (lcm_den // a_den) + b_num * (lcm_den // b_den)
    simp_num, simp_den = _simplify_fraction(total_num, lcm_den)
    correct = _format_fraction(simp_num, simp_den)

    distractors = {
        _format_fraction(a_num + b_num, a_den + b_den),
        _format_fraction(abs(a_num - b_num), lcm_den),
        _format_fraction(total_num, a_den + b_den),
    }
    while correct in distractors:
        distractors.remove(correct)
        distractors.add(_format_fraction(simp_num + 1, simp_den))
    choices = list(distractors)
    choices.append(correct)
    rng.shuffle(choices)
    correct_index = choices.index(correct)
    prompt = f"Compute {_format_fraction(a_num, a_den)} + {_format_fraction(b_num, b_den)}."
    hint = "Find a common denominator and add the adjusted numerators."
    return GeneratedQuestion(prompt=prompt, choices=choices, correct_index=correct_index, hint=hint)


def _word_problem_fraction_question(rng: random.Random) -> GeneratedQuestion:
    batches = rng.randint(2, 5)
    cups_per_batch_num = rng.randint(3, 6)
    cups_per_batch_den = rng.choice([2, 3, 4])
    total_num = batches * cups_per_batch_num
    total_den = cups_per_batch_den
    simp_num, simp_den = _simplify_fraction(total_num, total_den)
    correct = _format_fraction(simp_num, simp_den)

    distractors = {
        _format_fraction(cups_per_batch_num, cups_per_batch_den),
        _format_fraction(total_num + 1, total_den),
        _format_fraction(total_num, total_den * 2),
    }
    while correct in distractors:
        distractors.remove(correct)
        distractors.add(_format_fraction(simp_num + 1, simp_den))
    choices = list(distractors)
    choices.append(correct)
    rng.shuffle(choices)
    correct_index = choices.index(correct)
    prompt = (
        f"A recipe needs {_format_fraction(cups_per_batch_num, cups_per_batch_den)} cups of flour per batch. "
        f"How many cups are needed for {batches} batches?"
    )
    hint = "Multiply the mixed or fractional amount by the number of batches."
    return GeneratedQuestion(prompt=prompt, choices=choices, correct_index=correct_index, hint=hint)


_CLIMATE_STATIC_BANK = [
    GeneratedQuestion(
        prompt="Which gas is the largest contributor to the greenhouse effect from human activity?",
        choices=["Nitrous oxide", "Carbon dioxide", "Methane", "Ozone"],
        correct_index=1,
        hint="Consider emissions from burning fossil fuels.",
    ),
    GeneratedQuestion(
        prompt="Which observation provides direct evidence of modern climate change?",
        choices=[
            "Yearly changes in daylight length",
            "Rising global average temperatures",
            "Increased volcanic eruptions",
            "Higher earthquake frequency",
        ],
        correct_index=1,
        hint="Look for long-term temperature measurements.",
    ),
    GeneratedQuestion(
        prompt="Which strategy is an example of climate change mitigation?",
        choices=[
            "Expanding renewable energy",
            "Planting water-demanding crops",
            "Burning more coal",
            "Building coastal homes",
        ],
        correct_index=0,
        hint="Mitigation lowers greenhouse gas emissions.",
    ),
    GeneratedQuestion(
        prompt="Why are climate models important for policy decisions?",
        choices=[
            "They guarantee exact weather forecasts",
            "They simulate future scenarios based on emissions trends",
            "They eliminate natural variability",
            "They replace scientific measurements",
        ],
        correct_index=1,
        hint="Models explore 'what if' pathways.",
    ),
]

_DEFAULT_BANK = [
    GeneratedQuestion(
        prompt="Learning analytics primarily helps instructors…",
        choices=["Grade assignments", "Personalize content", "Design hardware", "Store backups"],
        correct_index=1,
        hint="Focus on adapting instruction.",
    ),
    GeneratedQuestion(
        prompt="Adaptive systems rely on which type of data?",
        choices=["Random samples", "Learner interaction logs", "Lecture transcripts", "Syllabus PDFs"],
        correct_index=1,
        hint="Think about real-time activity traces.",
    ),
]


def _generate_fraction_questions(count: int, rng: random.Random, seen_prompts: set[str]) -> List[GeneratedQuestion]:
    generators: List[Callable[[random.Random], GeneratedQuestion]] = [
        _equivalent_fraction_question,
        _addition_fraction_question,
        _word_problem_fraction_question,
    ]
    questions: List[GeneratedQuestion] = []
    while len(questions) < count:
        generator = generators[len(questions) % len(generators)]
        attempt = 0
        question = generator(rng)
        while question.prompt in seen_prompts and attempt < 5:
            attempt += 1
            question = generator(rng)
        seen_prompts.add(question.prompt)
        questions.append(question)
    return questions


def _generate_climate_questions(count: int, rng: random.Random, seen_prompts: set[str]) -> List[GeneratedQuestion]:
    pool = _CLIMATE_STATIC_BANK.copy()
    rng.shuffle(pool)
    questions: List[GeneratedQuestion] = []
    local_seen: set[str] = set()
    while len(questions) < count:
        for question in pool:
            shuffled_choices = question.choices[:]
            rng.shuffle(shuffled_choices)
            correct_choice = question.choices[question.correct_index]
            correct_index = shuffled_choices.index(correct_choice)
            generated = GeneratedQuestion(
                prompt=question.prompt,
                choices=shuffled_choices,
                correct_index=correct_index,
                hint=question.hint,
            )
            if generated.prompt in seen_prompts and len(local_seen) < len(pool):
                continue
            seen_prompts.add(generated.prompt)
            local_seen.add(generated.prompt)
            questions.append(generated)
            if len(local_seen) == len(pool):
                local_seen.clear()
            if len(questions) >= count:
                break
    return questions


def _generate_default_questions(count: int, rng: random.Random, seen_prompts: set[str]) -> List[GeneratedQuestion]:
    pool = _DEFAULT_BANK.copy()
    questions: List[GeneratedQuestion] = []
    local_seen: set[str] = set()
    while len(questions) < count:
        for question in pool:
            shuffled_choices = question.choices[:]
            rng.shuffle(shuffled_choices)
            correct_choice = question.choices[question.correct_index]
            correct_index = shuffled_choices.index(correct_choice)
            generated = GeneratedQuestion(
                prompt=question.prompt,
                choices=shuffled_choices,
                correct_index=correct_index,
                hint=question.hint,
            )
            if generated.prompt in seen_prompts and len(local_seen) < len(pool):
                continue
            seen_prompts.add(generated.prompt)
            local_seen.add(generated.prompt)
            questions.append(generated)
            if len(local_seen) == len(pool):
                local_seen.clear()
            if len(questions) >= count:
                break
    return questions


def generate_questions(topic: str, count: int = 10, seed: Optional[int] = None) -> List[GeneratedQuestion]:
    normalized = topic.strip().lower()
    rng = random.Random(seed)
    bounded_count = max(1, min(count, 10))
    seen_prompts: set[str] = set()
    if normalized in _FRACTION_TOPICS:
        return _generate_fraction_questions(bounded_count, rng, seen_prompts)
    if normalized in _CLIMATE_TOPICS:
        return _generate_climate_questions(bounded_count, rng, seen_prompts)
    return _generate_default_questions(bounded_count, rng, seen_prompts)
