import { findTerms, languagesStated } from "./terms";

const BULLET = /^\s*(?:[•●▪◦‣·*–—-]|\d{1,2}[.)])\s+/;
const ASKS = /requirement|qualif|you have|you bring|you are|your profile|your skills|looking for|who you are|^skills|must.have|nice.to.have|about you|we expect|we'd love|bonus|a plus/i;
const OTHER = /offer|benefit|about (us|the (company|team|role|job))|you.?ll do|you will do|responsib|tasks|your role|the role|how to apply|perks|why join|what we do|our (team|stack|company)|contact|salary|location/i;
const CUE = /\b(experience|knowledge|skills?|fluent|familiar|degree|enrolled|student|ability|able to|comfortable|understanding|proficien|you (have|are|know|can|speak|bring)|must|certifi|background in)\b/i;

const tidy = (s: string) => s.replace(BULLET, "").replace(/\s+/g, " ").trim();
const sentences = (s: string) => s.split(/(?<=[.!?;])\s+(?=\p{Lu})/u);
const isHeading = (s: string) => s.length < 60 && !/[.;,!]$/.test(s) && !BULLET.test(s) && (s.endsWith(":") || s.split(" ").length <= 6);

/** The things an ad asks for. Uses its "Requirements" section if there is one, otherwise sentences that sound like one. */
export function requirementsFrom(ad: string): string[] {
  const inSection: string[] = [];
  const anywhere: string[] = [];
  let section: "asks" | "other" | "" = "";
  for (const raw of ad.split(/\r?\n/)) {
    if (!raw.trim()) continue;
    if (isHeading(raw.trim()) && (ASKS.test(raw) || OTHER.test(raw))) {
      section = ASKS.test(raw) ? "asks" : "other";
      continue;
    }
    const parts = sentences(tidy(raw)).filter((s) => s.length > 5);
    if (section === "asks") inSection.push(...parts);
    if (section !== "other") anywhere.push(...parts.filter((s) => CUE.test(s)));
  }
  const list = inSection.length ? inSection : anywhere;
  return [...new Set(list.map((s) => s.replace(/[.;]$/, "")))].slice(0, 30);
}

const CONTACT = /\S+@\S+\.\S+|(https?:\/\/|www\.)\S+|\b(linkedin|github)\.com\S*|\+?\d[\d\s()/-]{7,}\d/gi;
/** A line that is only an email, a phone number, a link or several of them. */
const isContact = (s: string) => s.search(CONTACT) >= 0 && s.replace(CONTACT, " ").replace(/[^\p{L}\s]/gu, "").trim().split(/\s+/).length < 5;

const UNFINISHED = /(,|\b(and|or|with|for|of|in|to|the|a|an|by|from|using))$/i;

/** One entry per statement. Joins lines that a PDF wrapped in the middle of a sentence. */
export function linesFrom(cv: string): string[] {
  const joined: string[] = [];
  let open = false;
  for (const raw of cv.split(/\r?\n/)) {
    const text = raw.trim();
    if (!text || isContact(text)) {
      open = false;
      continue;
    }
    const last = joined.length - 1;
    const continues = open && !BULLET.test(raw) && !/[.!?:]$/.test(joined[last]) && (/^[\p{Ll}(&]/u.test(text) || UNFINISHED.test(joined[last]));
    if (continues) joined[last] = joined[last].replace(/(\p{L})-$/u, "$1-") + (/\p{L}-$/u.test(joined[last]) ? "" : " ") + text;
    else joined.push(tidy(raw));
    open = true;
  }
  return joined
    .flatMap((l) => (l.length > 220 ? sentences(l) : [l]))
    .filter((l) => l.split(" ").length > 2 || findTerms(l).named.size > 0 || languagesStated(l).size > 0)
    .slice(0, 120);
}

/** Things Proofmark cannot check by reading, so the page can say so next to the requirement. */
export function caution(requirement: string): string | undefined {
  if (/\b(\d+|one|two|three|four|five|six|seven|eight|ten)\+?(\s*[-–to]+\s*\d+)?\s*\+?\s*years?\b/i.test(requirement))
    return "It asks for a number of years. Count those yourself.";
  if (/\b(right to work|work permit|visa|authori[sz]ation|eligible to work|citizen)/i.test(requirement))
    return "This is about your legal status. A CV line cannot settle it.";
}
