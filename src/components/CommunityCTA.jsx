import './CommunityCTA.css';

/**
 * CommunityCTA
 * Wide, dark olive-green community share card — used across Food, Product & Services.
 * Props:
 *   badge      – small pill text (default "COMMUNITY DISCOVERY")
 *   heading    – bold white heading
 *   description – paragraph text
 *   buttonText – CTA button label (default "Share Now")
 *   onShare    – click handler for the button
 */
export default function CommunityCTA({
  badge = 'COMMUNITY DISCOVERY',
  heading = 'Share a product you have seen',
  description = 'Help promote local goods and hidden gems. Share the undiscovered products you love and let the community know what you\'ve found today.',
  buttonText = 'Share Now',
  onShare,
}) {
  return (
    <div className="community-cta-wrapper">
      <div className="community-cta-card">
        <span className="community-cta-badge">{badge}</span>

        <h2 className="community-cta-heading">{heading}</h2>

        <p className="community-cta-description">{description}</p>

        <button
          type="button"
          className="community-cta-btn"
          onClick={onShare}
          id="community-cta-share-btn"
        >
          {buttonText}
          <svg
            className="community-cta-btn-icon"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M5 12h14" />
            <path d="m12 5 7 7-7 7" />
          </svg>
        </button>
      </div>
    </div>
  );
}
