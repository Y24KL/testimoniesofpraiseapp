import { Award, Flame, Heart, Lock, MailOpen, Medal, Megaphone, Sparkles, Star, Trophy, Users, type LucideIcon } from 'lucide-react';

/** Badge icons come from the server's configuration (Ionicons names, shared with the app); unknown ones use Award. */
const ICONS: Record<string, LucideIcon> = { 'mail-open': MailOpen, megaphone: Megaphone, star: Star, people: Users, trophy: Trophy, ribbon: Award, heart: Heart, sparkles: Sparkles, medal: Medal, flame: Flame };

export function BadgeArt({ icon, unlocked, size = 56 }: { icon: string; unlocked: boolean; size?: number }) {
  const Icon = ICONS[icon] ?? Award;
  return (
    <span className={`rf-badge-art${unlocked ? ' on' : ''}`} style={{ width: size, height: size }} aria-hidden="true">
      <Icon size={Math.round(size * 0.46)} />
      {unlocked ? null : (
        <span className="rf-lock">
          <Lock size={11} />
        </span>
      )}
    </span>
  );
}
