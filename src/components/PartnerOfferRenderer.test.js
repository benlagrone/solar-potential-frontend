import test from "node:test";
import assert from "node:assert/strict";

import { useConsentAwareOffers } from "../hooks/useConsentAwareOffers.js";

test("filters offers when consent is not given", () => {
  const offers = [
    {
      id: "1",
      title: "Offer 1",
      description: "Description 1",
      url: "https://example.com/offer1",
      requiresConsent: false
    },
    {
      id: "2",
      title: "Offer 2",
      description: "Description 2",
      url: "https://example.com/offer2",
      requiresConsent: true
    }
  ];

  // Test with consent not given - should only show offers that don't require consent
  const { offers: filteredOffers } = useConsentAwareOffers(offers, false);

  assert.equal(filteredOffers.length, 1);
  assert.equal(filteredOffers[0].id, "1");
  assert.equal(filteredOffers[0].requiresConsent, false);
});

test("shows all offers when consent is given", () => {
  const offers = [
    {
      id: "1",
      title: "Offer 1",
      description: "Description 1",
      url: "https://example.com/offer1",
      requiresConsent: false
    },
    {
      id: "2",
      title: "Offer 2",
      description: "Description 2",
      url: "https://example.com/offer2",
      requiresConsent: true
    }
  ];

  // Test with consent given - should show all offers
  const { offers: filteredOffers } = useConsentAwareOffers(offers, true);

  assert.equal(filteredOffers.length, 2);
  assert.equal(filteredOffers[0].id, "1");
  assert.equal(filteredOffers[1].id, "2");
});

test("handles empty offers array", () => {
  const { offers: filteredOffers } = useConsentAwareOffers([], false);

  assert.equal(filteredOffers.length, 0);
});

test("returns correct consent status", () => {
  const { hasConsent } = useConsentAwareOffers([], true);

  assert.equal(hasConsent, true);
});