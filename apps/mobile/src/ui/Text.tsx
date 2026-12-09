import { Text as RNText, type TextProps as RNTextProps } from 'react-native';
import { color, type TextTone, type TextVariant, type as typeScale } from '../theme';

export type TextProps = RNTextProps & { variant?: TextVariant; tone?: TextTone };

// A `title` is the screen's heading, so screen readers can jump to it; pass another role to opt out.
export function Text({ variant = 'body', tone = 'text', style, ...rest }: TextProps) {
  const role = variant === 'title' ? 'header' : undefined;
  return <RNText accessibilityRole={role} {...rest} style={[typeScale[variant], { color: color[tone] }, style]} />;
}
