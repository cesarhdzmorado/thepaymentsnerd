/**
 * Curated tagging vocabulary, layered on top of each trend's live `signals` in
 * ai/config.yml. Keys are the slugs `slugifyTrend` derives from the trend name.
 * A trend with no entry here is still tagged from its signals alone.
 *
 * Terms are matched on whole words, never substrings. A term whose last word is
 * lower case also matches its plural; one ending in a capitalised word does not
 * ("Apple Pay" must not match "Apple pays").
 */
export interface TrendRule {
  /** Extra terms, matched exactly like a config signal. */
  aliases?: string[];
  /** Phrases removed from the text before matching. */
  exclude?: string[];
  /** Ambiguous terms that only count when the story also mentions one of the words. */
  requireContext?: Array<{ terms: string[]; anyOf: string[] }>;
}

const EU_UK = [
  "EU", "UK", "Europe", "European", "Britain", "British", "Brussels", "FCA", "PSR",
  "Competition Appeal Tribunal", "Payment Systems Regulator",
];

const COMMERCE = [
  "payment", "pay", "paying", "purchase", "purchasing", "checkout", "shop", "shopping", "shopper",
  "commerce", "ecommerce", "merchant", "retailer", "buy", "buying", "transaction", "transact", "invoice", "bill",
];

export const TREND_RULES: Record<string, TrendRule> = {
  "payment-fraud-trust-digital-identity": {
    aliases: [
      "scam", "scammer", "phishing", "deepfake", "account takeover", "social engineering",
      "identity verification", "digital identity", "digital ID", "passkey", "data leak",
      "cyberattack", "cyber attack", "cyber incident", "confirmation of payee",
    ],
    exclude: ["breach of contract", "breach of duty", "breach of rules", "breach of the", "breaches of the", "in breach of"],
  },
  "real-time-payments-cross-border-infrastructure": {
    aliases: [
      "real-time payment rail", "instant payment rail", "instant payout", "faster payment", "Faster Payments", "UPI",
      "Pix Automático", "ISO 20022", "request to pay", "cross-border payment", "cross-border transfer",
      "cross-border settlement", "remittance", "international payment", "RTP network", "mBridge",
    ],
  },
  "stablecoins-tokenized-money-settlement": {
    aliases: [
      "tokenized deposit", "tokenised deposit", "tokenized money", "tokenised money", "tokenized cash",
      "tokenised cash", "tokenized settlement", "tokenised settlement", "tokenized payment", "tokenised payment",
      "USDC", "USDT", "EURC", "PYUSD", "RLUSD",
    ],
  },
  "banking-licences-regulation-market-access": {
    aliases: [
      "banking charter", "trust charter", "trust bank charter", "national bank charter", "bank licence", "bank license",
      "EMI licence", "EMI license", "e-money licence", "e-money license", "payment institution licence",
      "payment institution license", "industrial loan company", "ILC charter", "OCC charter", "OCC approval",
      "Fed master account", "master account", "skinny account",
    ],
  },
  "digital-wallets-checkout-competition": {
    aliases: [
      "mobile wallet", "e-wallet", "payment wallet", "Apple Wallet", "Google Wallet", "Samsung Wallet", "Samsung Pay",
      "Wero", "Paze", "Click to Pay", "Shop Pay", "one-click checkout", "super app", "superapp",
    ],
  },
  "digital-euro-retail-cbdc": {
    aliases: [
      "CBDC", "central bank digital currency", "central bank digital currencies", "digital pound", "digital rupee",
      "digital yuan", "e-CNY",
    ],
  },
  "eu-uk-payments-regulation": {
    aliases: [
      "Payment Services Directive", "Payment Services Regulation", "Payment Systems Regulator", "PSD2",
      "interchange fee", "card fee", "scheme fee",
    ],
    requireContext: [{ terms: ["interchange", "interchange fee", "card fee", "scheme fee", "fraud liability", "payee verification"], anyOf: EU_UK }],
  },
  "merchant-acquiring-payment-orchestration": {
    aliases: [
      "merchant acquirer", "payments orchestration", "payment facilitator", "payfac", "merchant services",
      "Tap to Pay", "payment terminal", "point-of-sale terminal", "in-person payment", "in-store payment",
    ],
  },
  "agentic-commerce-autonomous-payments": {
    aliases: [
      "agentic payment", "agentic checkout", "agentic shopping", "agentic transaction", "autonomous payment",
      "Agentic Commerce Protocol", "Agent Pay", "Trusted Agent Protocol", "x402", "AI-initiated payment",
      "AI shopping", "agentic AI", "agentic",
    ],
    exclude: ["agent assist"],
    requireContext: [{ terms: ["AI agent", "AI assistant", "agentic AI", "agentic"], anyOf: COMMERCE }],
  },
  "bnpl-embedded-credit": {
    aliases: ["buy now, pay later", "pay in 4", "embedded lending", "embedded credit", "merchant cash advance", "point-of-sale financing", "POS financing"],
  },
  "open-banking-embedded-finance-infrastructure": {
    aliases: ["open finance", "embedded finance", "embedded banking", "Section 1033", "account-to-account", "A2A payment", "banking-as-a-service", "variable recurring payment"],
  },
};
