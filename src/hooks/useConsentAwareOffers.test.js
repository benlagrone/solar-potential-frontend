import test from "node:test";
import assert from "node:assert/strict";

import { useConsentAwareOffers } from "./useConsentAwareOffers.js";

test("filters offers correctly when consent is given", () => {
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
  const result = useConsentAwareOffers(offers, true);

  assert.equal(result.offers.length, 2);
  assert.equal(result.offers[0].id, "1");
  assert.equal(result.offers[1].id, "2");
  assert.equal(result.hasConsent, true);
});

test("filters offers correctly when consent is not given", () => {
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
  const result = useConsentAwareOffers(offers, false);

  assert.equal(result.offers.length, 1);
  assert.equal(result.offers[0].id, "1");
  assert.equal(result.offers[0].requiresConsent, false);
  assert.equal(result.hasConsent, false);
});

test("handles empty offers array", () => {
  const result = useConsentAwareOffers([], false);

  assert.equal(result.offers.length, 0);
  assert.equal(result.hasConsent, false);
});

test("returns correct consent status", () => {
  let result = useConsentAwareOffers([], true);
  assert.equal(result.hasConsent, true);

  result = useConsentAwareOffers([], false);
  assert.equal(result.hasConsent, false);
});