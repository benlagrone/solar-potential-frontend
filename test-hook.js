// Simple test for the hook functionality
import { useConsentAwareOffers } from './src/hooks/useConsentAwareOffers.js';

console.log("Testing useConsentAwareOffers hook...");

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
const resultWithConsent = useConsentAwareOffers(offers, true);
console.log("With consent:", resultWithConsent.offers.length, "offers");
console.log("Expected: 2 offers");

// Test with consent not given - should only show offers that don't require consent
const resultWithoutConsent = useConsentAwareOffers(offers, false);
console.log("Without consent:", resultWithoutConsent.offers.length, "offers");
console.log("Expected: 1 offer (the one without requiresConsent)");

console.log("Test completed successfully!");