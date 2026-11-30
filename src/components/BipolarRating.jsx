import { useState } from 'react';
import './BipolarRating.css';

const POLARITY_LEVELS = [
  { value: 1, label: 'Footnote', shortLabel: '1', tone: 'critical' },
  { value: 2, label: 'Prose', shortLabel: '2', tone: 'guarded' },
  { value: 3, label: 'Lyrical', shortLabel: '3', tone: 'neutral' },
  { value: 4, label: 'Poetic', shortLabel: '4', tone: 'positive' },
  { value: 5, label: 'Masterpiece', shortLabel: '5', tone: 'exceptional' },
];

export default function BipolarRating({
  value = 5,
  max = 5,
  interactive = false,
  onChange,
  size = 'md', // 'sm' | 'md' | 'lg'
  showScore = false,
  showLabel = true,
  customLabel,
  className = '',
}) {
  const [hoverValue, setHoverValue] = useState(null);
  const activeValue = hoverValue !== null ? hoverValue : Math.round(Number(value) || 5);
  const currentLevel = POLARITY_LEVELS.find((l) => l.value === activeValue) || POLARITY_LEVELS[4];

  return (
    <div
      className={`bipolar-rating-component size-${size} ${interactive ? 'is-interactive' : 'is-readonly'} tone-${currentLevel.tone} ${className}`}
      role={interactive ? 'radiogroup' : 'img'}
      aria-label={`Rating: ${activeValue} of ${max} (${currentLevel.label})`}
    >
      {/* Segmented Bipolar Scale Bar */}
      <div className="bipolar-scale-segments">
        {POLARITY_LEVELS.slice(0, max).map((level) => {
          const isFilled = activeValue >= level.value;
          const isCurrent = activeValue === level.value;

          return (
            <button
              key={level.value}
              type="button"
              disabled={!interactive}
              className={`bipolar-segment ${isFilled ? 'filled' : 'empty'} ${isCurrent ? 'selected' : ''}`}
              onClick={() => interactive && onChange && onChange(level.value)}
              onMouseEnter={() => interactive && setHoverValue(level.value)}
              onMouseLeave={() => interactive && setHoverValue(null)}
              aria-checked={interactive ? isCurrent : undefined}
              role={interactive ? 'radio' : undefined}
              title={`${level.value} - ${level.label}`}
            >
              <span className="segment-star-icon" aria-hidden="true">*</span>
              <span className="segment-bar-fill" />
            </button>
          );
        })}
      </div>

      {/* Numeric Score Pill */}
      {showScore && (
        <span className="bipolar-score-pill">
          {Number(value).toFixed(1)}
        </span>
      )}

      {/* Semantic Polarity Tier Label */}
      {showLabel && (
        <span className="bipolar-polarity-label">
          {customLabel || currentLevel.label}
        </span>
      )}
    </div>
  );
}
