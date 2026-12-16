import { describe, expect, it } from "vitest";
import { parsePastedQuestions } from "./paste-parser";
import { normalizeExtraction } from "./extract";

describe("parsePastedQuestions", () => {
  it("reads the common exam layout with an answer line", () => {
    const r = parsePastedQuestions(`1. What is 2 + 2?
A) 3
B) 4
C) 5
Answer: B
Explanation: two and two make four.

2. Capital of Uganda?
a. Kampala
b. Gulu
Ans: A`);
    expect(r.problems).toEqual([]);
    expect(r.questions).toHaveLength(2);
    expect(r.questions[0]).toMatchObject({
      question: "What is 2 + 2?",
      correct_answer: "B",
      explanation: "two and two make four.",
      needs_review: false,
    });
    expect(r.questions[0].options.map((o) => o.label)).toEqual(["3", "4", "5"]);
    expect(r.questions[1].correct_answer).toBe("A");
  });

  it("accepts a star or (correct) marker on the right option", () => {
    const r = parsePastedQuestions(`Q1: Which gas do plants take in?
(a) Oxygen
(b) Carbon dioxide *
(c) Nitrogen`);
    expect(r.questions[0].correct_answer).toBe("B");
    expect(r.questions[0].options[1].label).toBe("Carbon dioxide");
  });

  it("flags questions with no answer for review", () => {
    const r = parsePastedQuestions(`1. Pick one
A) x
B) y`);
    expect(r.questions[0].correct_answer).toBeNull();
    expect(r.questions[0].needs_review).toBe(true);
  });

  it("reports blocks without enough options", () => {
    const r = parsePastedQuestions(`1. Explain photosynthesis.

2. Pick one
A) x
B) y
Answer: A`);
    expect(r.questions).toHaveLength(1);
    expect(r.problems).toEqual(["Explain photosynthesis."]);
  });

  it("joins wrapped question and option lines", () => {
    const r = parsePastedQuestions(`1. A long question that
continues here
A) first option that
wraps
B) second
Answer: A`);
    expect(r.questions[0].question).toBe("A long question that continues here");
    expect(r.questions[0].options[0].label).toBe("first option that wraps");
  });
});

describe("normalizeExtraction", () => {
  it("cleans AI output and letters the options", () => {
    const r = normalizeExtraction({
      skipped: 2,
      questions: [
        { question: "2 + 2?", options: ["A. 3", "B. 4"], correct: "b", confident: true, explanation: "Sum." },
        { question: "Unsure?", options: ["yes", "no"], correct: "", confident: true },
        { question: "No options", options: ["only"], correct: "A", confident: true },
      ],
    });
    expect(r.skipped).toBe(3);
    expect(r.questions).toHaveLength(2);
    expect(r.questions[0]).toMatchObject({ correct_answer: "B", needs_review: false });
    expect(r.questions[0].options).toEqual([{ key: "A", label: "3" }, { key: "B", label: "4" }]);
    expect(r.questions[1]).toMatchObject({ correct_answer: null, needs_review: true });
  });

  it("survives junk", () => {
    expect(normalizeExtraction(null)).toEqual({ questions: [], skipped: 0 });
  });
});
