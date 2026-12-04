import React, { forwardRef } from 'react';
import { StyleSheet, Text as RNText, TextInput as RNTextInput, type TextInputProps, type TextProps } from 'react-native';
import { fonts } from '@/constants/theme';

/**
 * Text and TextInput with the app's typeface (Plus Jakarta Sans) applied by default. The whole app imports these
 * instead of the react-native ones, so a phone's custom system font never replaces the app's font. A style that
 * sets its own fontFamily still wins, and fontWeight picks the matching embedded weight (400 to 800).
 */
const base = StyleSheet.create({ font: { fontFamily: fonts.family } }).font;

export const Text = forwardRef<React.ComponentRef<typeof RNText>, TextProps>(function Text({ style, ...rest }, ref) {
  return <RNText ref={ref} {...rest} style={[base, style]} />;
});

export const TextInput = forwardRef<React.ComponentRef<typeof RNTextInput>, TextInputProps>(function TextInput({ style, ...rest }, ref) {
  return <RNTextInput ref={ref} {...rest} style={[base, style]} />;
});

/** Instance types, so `useRef<TextInput>(null)` keeps working as it did with the react-native classes. */
export type Text = React.ComponentRef<typeof RNText>;
export type TextInput = React.ComponentRef<typeof RNTextInput>;
