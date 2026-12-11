/**
 * Hook to fetch and manage partner offers with consent awareness
 * This hook ensures that offers are only displayed when user has given consent
 */
export const useConsentAwareOffers = (offers = [], consentGiven = false) => {
  // Filter offers based on consent status
  const consentAwareOffers = offers.filter(offer => {
    // If consent is not given, filter out offers that require consent
    if (!consentGiven) {
      return !offer.requiresConsent;
    }
    // If consent is given, show all offers
    return true;
  });

  // Return the filtered offers and a function to check if an offer requires consent
  return {
    offers: consentAwareOffers,
    hasConsent: consentGiven,
    getOfferRequiresConsent: (offerId) => {
      const offer = offers.find(o => o.id === offerId);
      return offer ? offer.requiresConsent : false;
    }
  };
};