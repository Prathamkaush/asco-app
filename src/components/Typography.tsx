import { Text as NativeText, TextProps } from 'react-native';

/** Consistent numeric rhythm for prices, IDs, dates and quantities throughout the app. */
export function Text({ style, ...props }: TextProps) {
  return <NativeText {...props} style={[{ fontVariant: ['tabular-nums'] }, style]} />;
}
