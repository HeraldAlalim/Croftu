// Dynamic User Milestone & Account Age Tier System
// Calculates user rank based on exact duration elapsed since registration

const MS_PER_DAY = 1000 * 60 * 60 * 24;
const DAYS_PER_MONTH = 30.4375;
const DAYS_PER_YEAR = 365.25;

export const MILESTONE_TIERS = [
  {
    id: 'tier-1',
    key: 'page-turner',
    name: 'Turner',
    rank: 1,
    minDays: 0,
    maxDays: 90, // 0 to 3 Months
    badgeTitle: 'Turner',
    tagline: 'Starter tier for brand new members',
    icon: '/Icons/turner.svg',
    accentColor: '#C2410C',
    textColor: '#C2410C',
    bgGradient: 'linear-gradient(135deg, #FFF7ED 0%, #FED7AA 100%)',
    borderColor: '#FDBA74',
    glowColor: 'rgba(234, 88, 12, 0.25)',
  },
  {
    id: 'tier-2',
    key: 'avid-reader',
    name: 'Avid',
    rank: 2,
    minDays: 91,
    maxDays: 365, // 3 Months to 1 Year
    badgeTitle: 'Avid',
    tagline: 'Active, returning reader',
    icon: '/Icons/avid.svg',
    accentColor: '#334155',
    textColor: '#334155',
    bgGradient: 'linear-gradient(135deg, #F8FAFC 0%, #CBD5E1 100%)',
    borderColor: '#94A3B8',
    glowColor: 'rgba(148, 163, 184, 0.3)',
  },
  {
    id: 'tier-3',
    key: 'book-connoisseur',
    name: 'Connoisseur',
    rank: 3,
    minDays: 366,
    maxDays: 730, // 1 Year to 2 Years
    badgeTitle: 'Connoisseur',
    tagline: 'Dedicated, long-term member',
    icon: '/Icons/connoisseur.svg',
    accentColor: '#B45309',
    textColor: '#B45309',
    bgGradient: 'linear-gradient(135deg, #FFFBEB 0%, #FDE68A 100%)',
    borderColor: '#F59E0B',
    glowColor: 'rgba(245, 158, 11, 0.35)',
  },
  {
    id: 'tier-4',
    key: 'bibliophile',
    name: 'Bibliophile',
    rank: 4,
    minDays: 731,
    maxDays: 1095, // 2 Years to 3 Years
    badgeTitle: 'Bibliophile',
    tagline: 'Veteran community member',
    icon: '/Icons/bibliophile.svg',
    accentColor: '#047857',
    textColor: '#047857',
    bgGradient: 'linear-gradient(135deg, #ECFDF5 0%, #A7F3D0 100%)',
    borderColor: '#10B981',
    glowColor: 'rgba(16, 185, 129, 0.35)',
  },
  {
    id: 'tier-5',
    key: 'literary-scholar',
    name: 'Literary Scholar',
    rank: 5,
    minDays: 1096,
    maxDays: 1825, // 3 Years to 5 Years
    badgeTitle: 'Literary Scholar',
    tagline: 'Highly established community scholar',
    icon: '/Icons/literary-scholar.svg',
    accentColor: '#1D4ED8',
    textColor: '#1D4ED8',
    bgGradient: 'linear-gradient(135deg, #EFF6FF 0%, #BFDBFE 100%)',
    borderColor: '#3B82F6',
    glowColor: 'rgba(59, 130, 246, 0.35)',
  },
  {
    id: 'tier-6',
    key: 'grand-archivist',
    name: 'Grand Archivist',
    rank: 6,
    minDays: 1826,
    maxDays: Infinity, // 5+ Years
    badgeTitle: 'Grand Archivist',
    tagline: 'The elite, long-standing master tier',
    icon: '/Icons/grand-archivist.svg',
    accentColor: '#7C3AED',
    textColor: '#7C3AED',
    bgGradient: 'linear-gradient(135deg, #FAF5FF 0%, #E9D5FF 50%, #FEF08A 100%)',
    borderColor: '#A855F7',
    glowColor: 'rgba(168, 85, 247, 0.45)',
  },
];

/**
 * Calculates user milestone details based on registration timestamp
 * @param {string | number | Date} registrationDate
 * @returns {object} Calculated milestone tier, duration, progress, and next goal
 */
export function calculateUserMilestone(registrationDate) {
  let regTime = null;

  if (registrationDate) {
    const parsed = new Date(registrationDate).getTime();
    if (!isNaN(parsed) && parsed > 0) {
      regTime = parsed;
    }
  }

  // Fallback if no valid date: defaults to a realistic established member (e.g., 6 months ago)
  if (!regTime) {
    regTime = Date.now() - 1000 * 60 * 60 * 24 * 180;
  }

  const now = Date.now();
  const elapsedMs = Math.max(0, now - regTime);
  const elapsedDays = Math.floor(elapsedMs / MS_PER_DAY);

  // Find corresponding tier
  let currentTier = MILESTONE_TIERS[0];
  let nextTier = MILESTONE_TIERS[1];

  for (let i = 0; i < MILESTONE_TIERS.length; i++) {
    const tier = MILESTONE_TIERS[i];
    if (elapsedDays >= tier.minDays && elapsedDays <= tier.maxDays) {
      currentTier = tier;
      nextTier = MILESTONE_TIERS[i + 1] || null;
      break;
    }
  }

  // Calculate formatted duration string
  let durationFormatted = '';
  if (elapsedDays < 30) {
    durationFormatted = `${elapsedDays} ${elapsedDays === 1 ? 'day' : 'days'}`;
  } else if (elapsedDays < 365) {
    const months = Math.floor(elapsedDays / DAYS_PER_MONTH);
    durationFormatted = `${months} ${months === 1 ? 'month' : 'months'}`;
  } else {
    const years = (elapsedDays / DAYS_PER_YEAR).toFixed(1);
    durationFormatted = `${years} years`;
  }

  // Progress to next tier
  let progressPercent = 100;
  let daysToNext = 0;
  let nextTierNotice = 'Max Tier Reached';

  if (nextTier) {
    const tierSpan = currentTier.maxDays - currentTier.minDays;
    const currentProgress = elapsedDays - currentTier.minDays;
    progressPercent = Math.min(100, Math.max(0, Math.round((currentProgress / tierSpan) * 100)));
    daysToNext = Math.max(1, currentTier.maxDays - elapsedDays + 1);

    if (daysToNext > 30) {
      const monthsLeft = Math.ceil(daysToNext / 30);
      nextTierNotice = `${monthsLeft} ${monthsLeft === 1 ? 'month' : 'months'} until ${nextTier.name}`;
    } else {
      nextTierNotice = `${daysToNext} ${daysToNext === 1 ? 'day' : 'days'} until ${nextTier.name}`;
    }
  }

  return {
    tier: currentTier,
    nextTier,
    elapsedDays,
    durationFormatted,
    progressPercent,
    daysToNext,
    nextTierNotice,
    registeredDateFormatted: new Date(regTime).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }),
  };
}
