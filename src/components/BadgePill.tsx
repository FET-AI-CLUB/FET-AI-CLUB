import type { AttendanceBadgeTier } from '../data/clubData';

const TIER_ICONS: Record<AttendanceBadgeTier, string> = {
  Spark: '✦',
  Bronze: '◆',
  Silver: '◈',
  Gold: '★',
  Diamond: '❖',
};

export function BadgePill({
  tier,
  count,
  showCount = false,
}: {
  tier: AttendanceBadgeTier;
  count?: number;
  showCount?: boolean;
}) {
  return (
    <span className={`tier-badge tier-badge--${tier.toLowerCase()}`}>
      <span aria-hidden="true">{TIER_ICONS[tier]}</span>
      <span>{tier}</span>
      {showCount && typeof count === 'number' && (
        <span className="tier-badge__count">· {count}</span>
      )}
    </span>
  );
}
