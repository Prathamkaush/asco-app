import { Pressable, View } from 'react-native';
import { Text } from './Typography';
import { colors, styles } from './ui';
import { useT } from '../locales/i18n';

export function Pagination({
  page,
  pageCount,
  total,
  start,
  end,
  setPage,
}: {
  page: number;
  pageCount: number;
  total: number;
  start: number;
  end: number;
  setPage: (page: number) => void;
}) {
  const t = useT();
  if (!total) return null;
  const button = (label: string, target: number, disabled: boolean) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t(label)}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={() => setPage(target)}
      style={({ pressed }) => [
        styles.button,
        styles.secondary,
        { minWidth: 80, opacity: disabled ? 0.4 : pressed ? 0.7 : 1 },
      ]}
    >
      <Text style={[styles.buttonText, styles.secondaryText]}>{t(label)}</Text>
    </Pressable>
  );
  return (
    <View style={{ gap: 8, paddingTop: 8, borderTopWidth: 1, borderColor: colors.border }}>
      <Text style={styles.muted} accessibilityLiveRegion="polite">
        {t('Showing')} {start}–{end} {t('of')} {total}
      </Text>
      <View style={[styles.row, { justifyContent: 'space-between', flexWrap: 'wrap' }]}>
        {button('Previous', page - 1, page === 1)}
        <Text style={styles.muted}>
          {t('Page')} {page} {t('of')} {pageCount}
        </Text>
        {button('Next', page + 1, page === pageCount)}
      </View>
    </View>
  );
}
