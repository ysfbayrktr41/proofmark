import { expect, test } from "vitest";
import { match } from "../src/match";
import { caution, linesFrom, requirementsFrom } from "../src/parse";
import { findTerms, languagesAsked, languagesStated } from "../src/terms";

const verdict = (requirement: string, line: string, similarity = 0.86, support = 0.6) =>
  match(requirement, [line], { similarity: [similarity], support: [support] }).verdict;

test("names must match by name", () => {
  expect([...findTerms("Automated tests with Selenium and Java").named]).not.toContain("javascript");
  expect([...findTerms("Built an app in React Native").named]).toEqual(["react native"]);
  expect([...findTerms("Built with Next.js").implied]).toContain("react");
  expect([...findTerms("I go to the gym and make the rest").named]).toEqual([]);
  expect([...findTerms("Services in Go, C++ and C#").named].sort()).toEqual(["c#", "c++", "go"]);
});

test("a similar skill is not proof of the one asked for", () => {
  expect(verdict("Experience with JavaScript", "Automated 60 tests with Selenium and Java")).toBe("none");
  expect(verdict("Experience with Java", "Automated 60 tests with Selenium and Java")).toBe("proof");
});

test("wanting to learn something is not proof", () => {
  expect(verdict("Experience with Docker", "Hoping to learn Docker this winter")).toBe("none");
  expect(verdict("Hands-on experience with AWS", "Interested in learning Terraform and AWS")).toBe("none");
});

test("language levels are compared", () => {
  expect(languagesAsked("Fluent German and English")).toEqual([{ name: "german", level: 5 }, { name: "english", level: 5 }]);
  expect(languagesStated("Italian (native), English (B2), Dutch (A1)").get("dutch")).toBe(1);
  const line = "German (native), English (C1), Italian (A2)";
  expect(verdict("Fluent German and English", line)).toBe("proof");
  expect(verdict("Fluent Italian", line)).toBe("none");
  expect(verdict("Fluent in Czech", "Student at the Czech Technical University")).toBe("unsure");
});

test("reads the requirements section of an ad", () => {
  const ad = "We are a team of six.\n\nWhat you'll do\n- Build features\n\nRequirements:\n• Knowledge of SQL.\n• Fluent English\n\nWe offer\n- Experience a great office";
  expect(requirementsFrom(ad)).toEqual(["Knowledge of SQL", "Fluent English"]);
});

test("falls back to sentences when an ad has no sections", () => {
  expect(requirementsFrom("We sell boats. You have experience with SQL. The office is by the sea.")).toEqual(["You have experience with SQL"]);
  expect(requirementsFrom("Hello there")).toEqual([]);
});

test("joins wrapped lines and drops contact details", () => {
  const cv = "Ada Example\nada@example.com\n+44 20 7946 0000\n- Built a booking site that\nserves four hundred people\n- Wrote tests in pytest\n\nPython, SQL";
  expect(linesFrom(cv)).toEqual(["Built a booking site that serves four hundred people", "Wrote tests in pytest", "Python, SQL"]);
  expect(linesFrom("I build web apps with React and\nPython services around APIs")).toHaveLength(1);
});

test("says what it cannot check", () => {
  expect(caution("3+ years of experience with Go")).toMatch(/years/);
  expect(caution("Valid work permit for Ireland")).toMatch(/legal/);
  expect(caution("Fluent English")).toBeUndefined();
  expect(verdict("2+ years of professional experience", "Freelance web developer since 2024", 0.9, 1)).toBe("unsure");
});
