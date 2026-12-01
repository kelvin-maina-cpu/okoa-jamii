import React from 'react';
import { StyleProp, Text, TextProps, TextStyle } from 'react-native';
import { type } from '../../theme/typography';

export type TextVariant = keyof typeof type;

interface Props extends TextProps {
  variant?: TextVariant;
  color?: string;
  style?: StyleProp<TextStyle>;
}

/** Typed text primitive so every screen uses the same scale and font family. */
export function AppText({ variant = 'body', color, style, ...rest }: Props) {
  return <Text {...rest} style={[type[variant], color ? { color } : null, style]} />;
}
