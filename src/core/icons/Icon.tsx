import { ICONS, isIconName, type IconName } from './icons';
import './icons.css';

interface Props {
  name: IconName;
  className?: string;
}

/**
 * Picture next to a text or inside a button with an `aria-label`; hidden from screen readers,
 * because the text or label already says it. It grows with the font size.
 */
export function Icon({ name, className }: Props) {
  const Picture = ICONS[name];
  return <Picture className={className ? `icon ${className}` : 'icon'} aria-hidden="true" focusable="false" />;
}

/** Icon named by a profile; nothing if the name is missing or unknown. */
export function ProfileIcon({ name, className }: { name: string | undefined; className?: string }) {
  return isIconName(name) ? <Icon name={name} className={className} /> : null;
}
