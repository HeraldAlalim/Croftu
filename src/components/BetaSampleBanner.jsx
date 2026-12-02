import './BetaSampleBanner.css';

export default function BetaSampleBanner() {
  return (
    <div className="beta-sample-banner" role="note" aria-label="Beta test notice">
      <span className="beta-sample-badge">Beta Test</span>
      <span className="beta-sample-text">
        AI-generated sample listings only — not real products, people, or companies.
      </span>
    </div>
  );
}
