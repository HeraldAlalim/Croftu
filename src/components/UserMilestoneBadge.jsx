import { useState } from 'react';
import { calculateUserMilestone, MILESTONE_TIERS } from '../utils/userMilestones';
import './UserMilestoneBadge.css';

/**
 * UserMilestoneBadge
 * Dynamic milestone rank badge & progress indicator based on account registration duration.
 * Strictly complies with the 3-role universal font lockdown:
 * - Badge Titles & Tier Names: 'Josefin Sans' (bold)
 * - Descriptions & Timestamps: 'DM Sans' (line-height >= 1.5)
 * - Metrics, Numbers & Durations: 'Inter' (tabular figures)
 */
export default function UserMilestoneBadge({
  registrationDate,
  size = 'md',
  showProgress = false,
  showDetails = false,
  showTooltip = true,
  interactive = true,
  customTierKey = null,
  className = '',
}) {
  const [isTooltipVisible, setIsTooltipVisible] = useState(false);

  // Calculate dynamic rank details
  const milestone = calculateUserMilestone(registrationDate);

  // Optional tier override for previewing / simulation
  let tier = milestone.tier;
  if (customTierKey) {
    const matched = MILESTONE_TIERS.find((t) => t.key === customTierKey);
    if (matched) tier = matched;
  }

  const {
    nextTier,
    durationFormatted,
    progressPercent,
    nextTierNotice,
    registeredDateFormatted,
  } = milestone;

  const tierThemeClass = `tier-theme-${tier.key}`;

  // If detailed card mode is requested (e.g. embedded in profile hero or settings)
  if (showDetails) {
    return (
      <div className={`milestone-profile-card-widget ${className}`}>
        <div className="milestone-widget-header">
          <div className="milestone-rank-title-group">
            <span
              className={`milestone-badge-pill size-${size} ${tierThemeClass}`}
              title={`${tier.name} Tier`}
            >
              <span className="milestone-glyph" aria-hidden="true"><img src={tier.icon} alt="" className="milestone-glyph-img" /></span>
              <span className="milestone-name">{tier.name}</span>
              <span className="milestone-duration-tag">
                &bull; {durationFormatted}
              </span>
            </span>
          </div>

          <span
            style={{
              fontFamily: "var(--font-ui, 'Inter', sans-serif)",
              fontSize: '0.75rem',
              color: '#64748B',
              fontFeatureSettings: '"tnum" 1',
            }}
          >
            Member since {registeredDateFormatted}
          </span>
        </div>

        <p className="milestone-tagline-text">
          {tier.tagline}
        </p>

        {/* Progress Bar & Next Tier Indicator */}
        {showProgress && (
          <div className="milestone-progress-section" style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <div className="milestone-progress-track">
              <div
                className="milestone-progress-fill"
                style={{
                  width: `${progressPercent}%`,
                  background: tier.accentColor,
                }}
                role="progressbar"
                aria-valuenow={progressPercent}
                aria-valuemin="0"
                aria-valuemax="100"
              />
            </div>

            <div className="milestone-progress-meta-row">
              <span>
                {nextTier ? (
                  <>
                    <strong>{progressPercent}%</strong> towards{' '}
                    <span style={{ fontFamily: "var(--font-heading, 'Josefin Sans', sans-serif)", fontWeight: 700 }}>
                      {nextTier.name}
                    </span>
                  </>
                ) : (
                  <strong>Supreme Grand Archivist Tier</strong>
                )}
              </span>

              <span>{nextTierNotice}</span>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Standard Pill Badge (no hover tooltip)
  return (
    <div
      className={`milestone-badge-wrap ${className}`}
    >
      <div
        className={`milestone-badge-pill size-${size} ${tierThemeClass}`}
        role="status"
        aria-label={`Milestone Rank: ${tier.name}, Member for ${durationFormatted}`}
      >
        <span className="milestone-glyph" aria-hidden="true"><img src={tier.icon} alt="" className="milestone-glyph-img" /></span>
        <span className="milestone-name">{tier.name}</span>
        {durationFormatted && (
          <span className="milestone-duration-tag">
            &middot; {durationFormatted} &middot;
          </span>
        )}
      </div>
    </div>
  );
}
