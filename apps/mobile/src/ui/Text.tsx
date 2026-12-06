import { Text as RNText, type TextProps as RNTextProps } from 'react-native';
import { color, type TextTone, type TextVariant, type as typeScale } from '../theme';

export type TextProps = RNTextProps & { variant?: TextVariant; tone?: TextTone };

export function Text({ variant = 'body', tone = 'text', style, ...rest }: TextProps) {
  return <RNText {...rest} style={[typeScale[variant], { color: color[tone] }, style]} />;
}
