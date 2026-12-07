import { StyleSheet, TextInput, type TextInputProps } from 'react-native';
import { color, radius, space, type } from '../theme';

export function TextField({ multiline, style, ...rest }: TextInputProps) {
  return (
    <TextInput
      placeholderTextColor={color.muted}
      selectionColor={color.accent}
      keyboardAppearance="dark"
      multiline={multiline}
      style={[styles.input, multiline && styles.multiline, style]}
      {...rest}
    />
  );
}

const styles = StyleSheet.create({
  input: {
    ...type.body,
    color: color.text,
    minHeight: 48,
    paddingHorizontal: space.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: color.muted,
    borderRadius: radius.sm,
  },
  multiline: { minHeight: 96, paddingTop: space.sm, textAlignVertical: 'top' },
});
