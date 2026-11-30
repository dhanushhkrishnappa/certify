import { describe, it, expect } from "vitest";
import {
  buildConversationalContextLedger,
  buildSocraticSystemPrompt,
  generateIntelligentSocraticFallback,
  extractPreviousTutorQuestions,
  extractPreviousUserQueries,
} from "./ai.provider.js";
import { RubricEvaluatorService } from "./rubric.evaluator.js";
import { RAGService } from "./rag.service.js";

describe("Stateful Pedagogical Director, Conversational Context Continuity & Zero-Hardcoding Synthesizer", () => {
  const sampleTeachingContent = `
## 1. What is this concept?
The Python execution model describes how the Python interpreter reads your source code, checks its grammar, and executes instructions step by step.

## 6. Technical explanation
When you run \`python3 app.py\`, CPython parses the file into an Abstract Syntax Tree (AST), compiles it to bytecode, and executes that bytecode on the Python Virtual Machine (PVM). Indentation (4 spaces per level) is syntactically significant.

## 8. Simple example
\`\`\`python
print("Step 1: Starting setup")
if True:
    print("Step 2: Inside an indented block (4 spaces)")
print("Step 3: Back at top level")
\`\`\`

## 13. Common mistakes
Mixing tabs and spaces, indenting a line unexpectedly at top level (\`IndentationError\`), or forgetting quotes around text (\`SyntaxError\`).
`;

  const sampleRagChunks = [
    `## Mistake 1: Treating Variables as Fixed Boxes (\`b = a\` copies data)
- **Actual Behaviour:** Prints \`[1, 2, 3]\` because both \`a\` and \`b\` reference the same list object on the heap.
\`\`\`python
a = [1, 2]
b = a
b.append(3)
print(a)  # [1, 2, 3]
\`\`\`
- **Tutor Socratic Guidance:** Ask: "If \`id(a)\` and \`id(b)\` print the exact same number, how many list objects exist in memory?"`,
  ];

  it("extracts previous assistant questions and previous user queries, preserving multi-turn query context across turns", () => {
    const history: Array<{ role: "user" | "assistant"; content: string }> = [];

    // Turn 1: Learner asks "explain python"
    const reply1 = generateIntelligentSocraticFallback({
      courseTitle: "Python Fundamentals",
      moduleTitle: "Module 01: Python Foundations",
      moduleOrder: 1,
      chapterTitle: "Python Execution, Interactive Mode, Scripts & Indentation",
      sectionTitle: "1. Core Intuition & Mental Model",
      sectionObjective: "Build an accurate mental model of the Python interpreter.",
      conceptName: "Python Execution Model, REPL, Scripts & Indentation",
      teachingContent: sampleTeachingContent,
      ragContextChunks: sampleRagChunks,
      targetCriterion: {
        code: "M01-EXECUTION-R01",
        statement: "Distinguishes REPL interactive execution from running a saved .py script.",
        cognitiveLevel: "EXPLAIN",
      },
      userMessage: "explain python",
      history,
    });

    expect(reply1).not.toContain("Let's examine your question in the context of");
    expect(reply1).toContain("```python");
    expect(reply1).toContain("**Your Turn:**");

    history.push({ role: "user", content: "explain python" });
    history.push({ role: "assistant", content: reply1 });

    // Turn 2: Learner asks a follow-up "what is mutability and why does that happen?"
    const prevQs = extractPreviousTutorQuestions(history);
    const prevUserQs = extractPreviousUserQueries(history, "what is mutability and why does that happen?");
    expect(prevQs.length).toBeGreaterThanOrEqual(1);
    expect(prevUserQs).toEqual(["explain python"]);

    const reply2 = generateIntelligentSocraticFallback({
      courseTitle: "Python Fundamentals",
      moduleTitle: "Module 01: Python Foundations",
      moduleOrder: 1,
      chapterTitle: "Python Execution, Interactive Mode, Scripts & Indentation",
      sectionTitle: "1. Core Intuition & Mental Model",
      sectionObjective: "Build an accurate mental model of the Python interpreter.",
      conceptName: "Python Execution Model, REPL, Scripts & Indentation",
      teachingContent: sampleTeachingContent,
      ragContextChunks: sampleRagChunks,
      previousTutorQuestions: prevQs,
      previousUserQueries: prevUserQs,
      targetCriterion: {
        code: "M01-EXECUTION-R02",
        statement: "Explains how 4-space indentation defines code blocks and triggers IndentationError when mismatched.",
        cognitiveLevel: "DEBUG",
      },
      userMessage: "what is mutability and why does that happen?",
      history,
    });

    expect(reply2).not.toBe(reply1);
    const q1 = prevQs[0];
    expect(reply2).not.toContain(q1);
    // Explicitly references previous query context ("explain python") and answers "mutability"
    expect(reply2.toLowerCase()).toContain("explain python");
    expect(reply2.toLowerCase()).toContain("mutab");
  });

  it("never leaks the Module 1 list-aliasing snippet onto OOP Inheritance chapters and directly answers cross-topic queries like 'what in venv?'", () => {
    const oopHistory: Array<{ role: "user" | "assistant"; content: string }> = [];

    // Turn 1 on Inheritance, Composition & Special Methods with NO markdown code block in teachingContent
    const turn1 = generateIntelligentSocraticFallback({
      courseTitle: "Python Fundamentals",
      moduleTitle: "Module 10: Object-Oriented Programming",
      moduleOrder: 10,
      chapterTitle: "Inheritance, Composition & Special Methods",
      sectionTitle: "1. Core Intuition & Mental Model",
      sectionObjective: "Design clean class hierarchies using inheritance, composition, and dunder protocols.",
      conceptName: "Inheritance, Composition & Special Methods",
      teachingContent: "Inheritance creates a specialized subclass from a parent class ('is-a'), while composition embeds collaborating component objects ('has-a').",
      ragContextChunks: [],
      userMessage: "hi",
      history: oopHistory,
    });

    // Must contain real OOP / Inheritance class code, NEVER `x = [10, 20]`!
    expect(turn1).toContain("class ");
    expect(turn1).toContain("super()");
    expect(turn1).not.toContain("x = [10, 20]");

    oopHistory.push({ role: "user", content: "hi" });
    oopHistory.push({ role: "assistant", content: turn1 });

    // Turn 2: Learner says "hello" again
    const turn2 = generateIntelligentSocraticFallback({
      courseTitle: "Python Fundamentals",
      moduleTitle: "Module 10: Object-Oriented Programming",
      moduleOrder: 10,
      chapterTitle: "Inheritance, Composition & Special Methods",
      sectionTitle: "1. Core Intuition & Mental Model",
      sectionObjective: "Design clean class hierarchies using inheritance, composition, and dunder protocols.",
      conceptName: "Inheritance, Composition & Special Methods",
      teachingContent: "Inheritance creates a specialized subclass from a parent class ('is-a').",
      ragContextChunks: [],
      userMessage: "hello",
      history: oopHistory,
    });

    // Must NOT repeat Turn 1 verbatim or repeat Turn 1's code snippet!
    expect(turn2).not.toBe(turn1);
    expect(turn2).not.toContain("StripeProcessor");
    expect(turn2).not.toContain("x = [10, 20]");

    oopHistory.push({ role: "user", content: "hello" });
    oopHistory.push({ role: "assistant", content: turn2 });

    // Turn 3: Learner asks "what in venv?" while inside the OOP chapter
    const turn3 = generateIntelligentSocraticFallback({
      courseTitle: "Python Fundamentals",
      moduleTitle: "Module 10: Object-Oriented Programming",
      moduleOrder: 10,
      chapterTitle: "Inheritance, Composition & Special Methods",
      sectionTitle: "1. Core Intuition & Mental Model",
      sectionObjective: "Design clean class hierarchies using inheritance, composition, and dunder protocols.",
      conceptName: "Inheritance, Composition & Special Methods",
      teachingContent: "Inheritance creates a specialized subclass from a parent class ('is-a').",
      ragContextChunks: [],
      userMessage: "what in venv?",
      history: oopHistory,
    });

    // Must directly answer the learner's question about virtual environments (`venv` / `sys.prefix`) AND bridge back to OOP!
    expect(turn3.toLowerCase()).toContain("virtual environment");
    expect(turn3).toContain("sys.prefix");
    expect(turn3).toContain("Inheritance, Composition & Special Methods");
    expect(turn3).not.toContain("x = [10, 20]");
  });

  it("injects the chronological learner query ledger and context-enriched RAG query into the system prompt", () => {
    const history: Array<{ role: "user" | "assistant"; content: string }> = [
      { role: "user", content: "How does class inheritance work in Python?" },
      { role: "assistant", content: "Inheritance lets a child class derive methods from a parent class. **Your Turn:** How does `super().__init__()` initialize parent state?" },
      { role: "user", content: "It delegates initialization to the parent class on `self`." },
      { role: "assistant", content: "Spot on! **Your Turn:** What happens if multiple parent classes define the same method?" },
    ];

    const context = {
      courseTitle: "Python Fundamentals",
      moduleTitle: "Module 10: Object-Oriented Programming",
      moduleOrder: 10,
      chapterTitle: "Inheritance, Composition & Special Methods",
      sectionTitle: "2. Technical Mechanics & Execution Trace",
      conceptName: "Inheritance, Composition & Special Methods",
      userMessage: "How does Python decide which parent method runs first in that case?",
      history,
    };

    const ledger = buildConversationalContextLedger(context);
    expect(ledger.previousUserQueries).toEqual([
      "How does class inheritance work in Python?",
      "It delegates initialization to the parent class on `self`.",
    ]);
    expect(ledger.queryIntent).toBe("FOLLOW_UP_QUERY");
    expect(ledger.contextEnrichedRagQuery).toContain("inheritance");

    const sysPrompt = buildSocraticSystemPrompt(context);
    expect(sysPrompt).toContain("CONVERSATIONAL CONTINUITY & PREVIOUS USER QUERIES");
    expect(sysPrompt).toContain('Turn #1 Learner Query: "How does class inheritance work in Python?"');
    expect(sysPrompt).toContain('Turn #2 Learner Query: "It delegates initialization to the parent class on `self`."');
    expect(sysPrompt).toContain('Current Learner Query (Turn #3 | Classified Intent: FOLLOW_UP_QUERY): "How does Python decide which parent method runs first in that case?"');
  });

  it("announces section advancement and checkpoint unlock transitions inline on the exact turn they occur", () => {
    const checkpointReply = generateIntelligentSocraticFallback({
      courseTitle: "Python Fundamentals",
      chapterTitle: "Variables, Object References & Mutability",
      sectionTitle: "4. Conceptual Checkpoint",
      conceptName: "Variables & Object References",
      teachingContent: sampleTeachingContent,
      ragContextChunks: sampleRagChunks,
      justDemonstratedCriteria: [
        "Predicts aliasing effects when two names point to the same mutable object.",
      ],
      progressionTransition: {
        type: "CHECKPOINT_UNLOCKED",
        fromSectionTitle: "3. Common Pitfalls & Debugging",
        toSectionTitle: "4. Conceptual Checkpoint",
        message: "All guided sections complete! Conceptual Checkpoint is now unlocked.",
      },
      userMessage: "Because a and b reference the same list on the heap, mutating b also changes a.",
      history: [],
    });

    expect(checkpointReply).toContain("Rubric Criterion Demonstrated");
    expect(checkpointReply).toContain("Chapter Checkpoint Unlocked");
    expect(checkpointReply).toContain("Take Chapter Checkpoint");
  });

  it("credits concise learner dialogue answers when evaluated in context of the tutor's last question", async () => {
    const criteria = [
      {
        id: "crit-mut-1",
        criterionCode: "M01-VAR-R01",
        criterionStatement:
          "Predicts that rebinding an immutable int variable leaves aliased variables pointing to the original integer object.",
        weight: 1.0,
        tierRequired: "EASY",
        cognitiveLevel: "REASON",
        passingThreshold: 0.7,
        expectedConceptsJson: JSON.stringify([
          "immutable",
          "int",
          "rebind",
          "original",
          "object",
          "reference",
        ]),
        misconceptionsJson: JSON.stringify([]),
      },
    ];

    const evalRes = await RubricEvaluatorService.evaluateResponse({
      conceptName: "Variables & Object References",
      lastTutorQuestion:
        "After x = 42 and y = x, if we rebind x = 100 on an immutable int object, what does y evaluate to and why?",
      learnerText: "y is still 42 because ints are immutable and y references the original object.",
      criteria,
      mode: "DIALOGUE",
    });

    expect(evalRes.overallPassed).toBe(true);
    expect(evalRes.weightedScore).toBeGreaterThanOrEqual(0.7);
    expect(evalRes.criteriaResults[0].verdict).toBe("DEMONSTRATED");
  }, 15000);

  it("builds OR-weighted PostgreSQL tsquery strings without failing on conversational sentences", () => {
    const tsq = RAGService.buildOrTsQuery(
      "Can you explain how Python tracks mutability when I pass a list?",
      "Variables and Object References"
    );

    expect(tsq).toContain("python");
    expect(tsq).toContain("mutability");
    expect(tsq).toContain("list");
    expect(tsq).toContain(" | ");
  });
});
