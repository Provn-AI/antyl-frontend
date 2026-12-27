import { Flame, Trophy, Medal, Crown, LucideIcon } from "lucide-react";

export const BADGE_ICON_MAP: Record<string, LucideIcon> = {
  flame: Flame,
  trophy: Trophy,
  medal: Medal,
  crown: Crown,
};

export function BadgeIcon({
  icon,
  className,
}: {
  icon: string;
  className?: string;
}) {
  const Icon = BADGE_ICON_MAP[icon] ?? Trophy;
  // Slightly bolder line to match the other icons in the Antyl UI kit.
  // The badge is decorative, so screen readers skip it.
  return <Icon className={className} strokeWidth={2.2} aria-hidden="true" />;
}