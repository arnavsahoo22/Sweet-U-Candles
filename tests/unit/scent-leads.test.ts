import { describe, expect, it } from "vitest";
import { emptyProfile } from "@/lib/domain/fragrance";
import { buildEmailList, scentPersonality, type EmailListCustomer, type EmailListLead } from "@/lib/domain/scent-leads";
import { RUNG_COUNT, rungsOfQuestion, shareRungs, strandFromAnswers, strandFromProfile } from "@/lib/domain/scent-strand";
import { SCENTDNA_QUESTIONS } from "@/lib/domain/scentdna-questions";

const day = (n: number) => new Date(2026, 0, n);
const lead = (over: Partial<EmailListLead>): EmailListLead => ({ id: "l1", name: "Ada", email: "ada@example.com", personality: "The Host", marketingConsent: true, createdAt: day(1), ...over });
const customer = (over: Partial<EmailListCustomer>): EmailListCustomer => ({ name: "Ada", email: "ada@example.com", consent: "OPTED_IN", profile: null, createdAt: day(2), ...over });

describe("email list", () => {
  it("lists one entry per address, whatever its capitals", () => {
    const list = buildEmailList([lead({})], [customer({ email: "Ada@Example.com" })]);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ source: "ScentDNA", canEmail: true });
  });
  it("never marks someone who unsubscribed as emailable", () => {
    expect(buildEmailList([lead({})], [customer({ consent: "UNSUBSCRIBED" })])[0].canEmail).toBe(false);
  });
  it("keeps sign-ups without consent, but not as emailable", () => {
    expect(buildEmailList([lead({ marketingConsent: false })], [])[0].canEmail).toBe(false);
  });
  it("adds only accounts that opted in, newest first", () => {
    const list = buildEmailList([lead({})], [customer({ email: "b@example.com" }), customer({ email: "c@example.com", consent: "NOT_OPTED_IN" })]);
    expect(list.map((entry) => entry.email)).toEqual(["b@example.com", "ada@example.com"]);
  });
});

describe("scent personality", () => {
  it("follows the strongest family", () => {
    expect(scentPersonality({ ...emptyProfile(), woody: 3, sweet: 1 }).name).toBe("The Storyteller");
  });
});

describe("scent strand", () => {
  it("gives every rung to exactly one question", () => {
    const ranges = SCENTDNA_QUESTIONS.map((_, index) => rungsOfQuestion(index));
    expect(ranges[0].from).toBe(0);
    expect(ranges.at(-1)?.to).toBe(RUNG_COUNT);
    ranges.slice(1).forEach((range, index) => expect(range.from).toBe(ranges[index].to));
  });
  it("shares rungs by weight without losing any", () => {
    expect(shareRungs({ floral: 3, citrus: 1 }, 4)).toEqual(["floral", "floral", "floral", "citrus"]);
    expect(strandFromProfile({ floral: 1, woody: 1, sweet: 1, fresh: 1, citrus: 1, earthy: 2 })).toHaveLength(RUNG_COUNT);
  });
  it("grows only the rungs of answered questions", () => {
    const strand = strandFromAnswers({ [SCENTDNA_QUESTIONS[0].id]: SCENTDNA_QUESTIONS[0].answers[0].id });
    const { to } = rungsOfQuestion(0);
    expect(strand).toHaveLength(RUNG_COUNT);
    expect(strand.slice(0, to)).not.toContain(null);
    expect(strand.slice(to).every((rung) => rung === null)).toBe(true);
  });
});
