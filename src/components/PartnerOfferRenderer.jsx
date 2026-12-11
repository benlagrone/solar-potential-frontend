import { useConsentAwareOffers } from '../hooks/useConsentAwareOffers';

/**
 * Component to render partner offers with consent awareness
 * Displays offers only when user has given consent
 */
export const PartnerOfferRenderer = ({
  offers = [],
  consentGiven = false,
  onConsentChange = () => {},
  className = ""
}) => {
  const { offers: consentAwareOffers, hasConsent } = useConsentAwareOffers(offers, consentGiven);

  // If no consent is given and there are offers that require consent, show a message
  if (!consentGiven && offers.length > 0) {
    return `<div class="partner-offer-renderer ${className}">
      <p>No partner offers available. Please give consent to view offers.</p>
      <button onclick="onConsentChange(true)" class="consent-button">
        Give Consent
      </button>
    </div>`;
  }

  // If consent is given, render the offers
  if (consentAwareOffers.length === 0) {
    return `<div class="partner-offer-renderer ${className}">
      <p>No partner offers available at this time.</p>
    </div>`;
  }

  let offersHtml = '';
  consentAwareOffers.forEach(offer => {
    offersHtml += `
      <div class="offer-card">
        <h4>${offer.title}</h4>
        <p>${offer.description}</p>
        ${offer.requiresConsent ? '<span class="requires-consent">Requires consent</span>' : ''}
        <button class="offer-button" onclick="window.open('${offer.url}', '_blank')" ${!hasConsent ? 'disabled' : ''}>
          Learn More
        </button>
      </div>
    `;
  });

  return `<div class="partner-offer-renderer ${className}">
    <h3>Partner Offers</h3>
    <div class="offers-container">
      ${offersHtml}
    </div>
  </div>`;
};