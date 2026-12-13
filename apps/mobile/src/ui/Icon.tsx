import Feather from '@expo/vector-icons/Feather';
import { color, size as sizes } from '../theme';

// One line-icon set (Feather, 2px stroke) behind app names, so screens never pick glyphs ad hoc.
const glyph = {
  night: 'moon',
  search: 'search',
  lists: 'bookmark',
  you: 'user',
  checkIn: 'plus',
  camera: 'camera',
  place: 'map-pin',
  route: 'navigation',
  people: 'users',
  follow: 'user-plus',
  secret: 'lock',
  local: 'home',
  heat: 'thermometer',
  star: 'star',
  share: 'share',
  settings: 'settings',
  back: 'chevron-left',
  forward: 'chevron-right',
  close: 'x',
  check: 'check',
  more: 'more-horizontal',
  time: 'clock',
  calendar: 'calendar',
  bell: 'bell',
  trash: 'trash-2',
  edit: 'edit-2',
} as const satisfies Record<string, keyof typeof Feather.glyphMap>;

export type IconName = keyof typeof glyph;
export const iconNames = Object.keys(glyph) as IconName[];

type Props = { name: IconName; size?: number; tone?: 'text' | 'muted' | 'faint' | 'accent' | 'bg'; label?: string };

// Decorative unless given a `label`, in which case screen readers announce it as an image.
export function Icon({ name, size = sizes.icon, tone = 'text', label }: Props) {
  return (
    <Feather
      name={glyph[name]}
      size={size}
      color={color[tone]}
      accessible={!!label}
      accessibilityLabel={label}
      accessibilityRole={label ? 'image' : undefined}
      importantForAccessibility={label ? 'yes' : 'no-hide-descendants'}
      accessibilityElementsHidden={!label}
    />
  );
}
