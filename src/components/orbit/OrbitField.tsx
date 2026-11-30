import { useState, type ReactNode } from 'react';
import { Platform, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { Colors, pick } from '@/constants/colors';
import { Font } from '@/constants/fonts';

type Props = TextInputProps & {
  label: string;
  icon?: ReactNode;
  /** Element at the right edge, e.g. the show-password eye. */
  right?: ReactNode;
  /** Custom content instead of the text input (e.g. country code + phone). */
  children?: ReactNode;
};

// Android app: no autofill suggestion on these fields (Google / Samsung autofill could take the focus away
// from the field as soon as it opened, closing the keyboard before anything could be typed).
export const ANDROID_NO_AUTOFILL = Platform.OS === 'android'
  ? ({ autoComplete: 'off', importantForAutofill: 'no' } as const)
  : {};

/** Labelled input of the « Orbite » forms: night field, blue border while focused. */
export function OrbitField({ label, icon, right, children, style, onFocus, onBlur, ...inputProps }: Props) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.group}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.box, focused && styles.boxFocused]}>
        {icon ? <View style={styles.icon}>{icon}</View> : null}
        {children ?? (
          <TextInput
            placeholderTextColor={Colors.textSecondary}
            {...inputProps}
            {...ANDROID_NO_AUTOFILL}
            style={[styles.input, style]}
            onFocus={(e) => { setFocused(true); onFocus?.(e); }}
            onBlur={(e) => { setFocused(false); onBlur?.(e); }}
          />
        )}
        {right ? <View style={styles.right}>{right}</View> : null}
      </View>
    </View>
  );
}

export const orbitFieldStyles = StyleSheet.create({
  input: {
    flex: 1,
    color: Colors.chrome,
    fontFamily: Font.bodyMedium,
    fontSize: 16,
    paddingVertical: 16,
    // The browser draws its own focus ring inside the rounded field.
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {}),
  },
});

const styles = StyleSheet.create({
  group: { marginBottom: 16 },
  label: {
    color: Colors.textSecondary,
    fontFamily: Font.bodySemiBold,
    fontSize: 14,
    marginBottom: 8,
  },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.night,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: pick('rgba(120,150,230,0.18)', 'rgba(40,70,150,0.16)'),
    paddingHorizontal: 16,
  },
  // Only the border colour changes on focus: a shadow appearing could rebuild the field on Android
  // and take the focus away from it.
  boxFocused: { borderColor: Colors.blue },
  icon: { marginRight: 12 },
  input: orbitFieldStyles.input,
  right: { marginLeft: 8 },
});
