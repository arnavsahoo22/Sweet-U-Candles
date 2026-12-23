// Scent personalities, and the seller's email list built from ScentDNA sign-ups and customer accounts.

import type { ScentDimension } from "./constants";
import type { ConsentState } from "./customers";
import { rankDimensions, type ScentProfile } from "./fragrance";

export interface ScentPersonality {
  name: string;
  line: string;
}

const PERSONALITIES: Record<ScentDimension, ScentPersonality> = {
  floral: { name: "The Romantic", line: "You notice the flowers on the table before the food." },
  woody: { name: "The Storyteller", line: "You are the last one sitting by the fire." },
  sweet: { name: "The Host", line: "Your kitchen is where everyone ends up." },
  fresh: { name: "The Wanderer", line: "You open the windows before you unpack." },
  citrus: { name: "The Optimist", line: "You are already up, and the curtains are open." },
  earthy: { name: "The Naturalist", line: "You come home with leaves in your pockets." },
};

/** The personality of the strongest family in a profile. */
export function scentPersonality(profile: ScentProfile): ScentPersonality {
  return PERSONALITIES[rankDimensions(profile)[0].dimension];
}

export interface EmailListLead {
  id: string;
  name: string;
  email: string;
  personality: string;
  marketingConsent: boolean;
  createdAt: Date;
}

export interface EmailListCustomer {
  name: string;
  email: string;
  consent: ConsentState;
  profile: ScentProfile | null;
  createdAt: Date;
}

export interface EmailListEntry {
  name: string;
  email: string;
  personality: string | null;
  source: "ScentDNA" | "Account";
  /** Set for ScentDNA sign-ups, which the seller can remove. */
  leadId: string | null;
  canEmail: boolean;
  addedAt: Date;
}

/**
 * One entry per address, newest first: every ScentDNA sign-up plus every account that opted in.
 * Someone who unsubscribed in their account is never marked as emailable, whatever they ticked in the quiz.
 */
export function buildEmailList(leads: EmailListLead[], customers: EmailListCustomer[]): EmailListEntry[] {
  const accounts = new Map(customers.map((customer) => [customer.email.toLowerCase(), customer]));
  const fromQuiz = leads.map((lead): EmailListEntry => {
    const consent = accounts.get(lead.email.toLowerCase())?.consent;
    return {
      name: lead.name,
      email: lead.email,
      personality: lead.personality,
      source: "ScentDNA",
      leadId: lead.id,
      canEmail: consent !== "UNSUBSCRIBED" && (lead.marketingConsent || consent === "OPTED_IN"),
      addedAt: lead.createdAt,
    };
  });
  const listed = new Set(leads.map((lead) => lead.email.toLowerCase()));
  const fromAccounts = customers
    .filter((customer) => customer.consent === "OPTED_IN" && !listed.has(customer.email.toLowerCase()))
    .map((customer): EmailListEntry => ({
      name: customer.name,
      email: customer.email,
      personality: customer.profile && scentPersonality(customer.profile).name,
      source: "Account",
      leadId: null,
      canEmail: true,
      addedAt: customer.createdAt,
    }));
  return [...fromQuiz, ...fromAccounts].sort((a, b) => b.addedAt.getTime() - a.addedAt.getTime());
}
