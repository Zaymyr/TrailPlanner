import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, spacing } from '@pace-yourself/design-system';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import {
  courseWeatherAmbience,
  formatCourseWeatherClock,
  formatCourseWeatherRange,
  formatCourseWeatherTemperature,
  type CourseWeatherInlineLine,
  type CourseWeatherMood,
} from '../../lib/courseWeather';
import { useI18n } from '../../lib/i18n';
import { DataText } from '../themed/DataText';
import { Text } from '../themed/Text';
import { CourseWeatherAmbienceLayer } from './CourseWeatherAmbienceLayer';
import { CourseWeatherAlertPills, CourseWeatherGlyph, useCourseWeatherHourDetails } from './CourseWeatherParts';

export type CourseWeatherSkyPalette = {
  /** Band background: always a light tint, so the dark text tokens keep their contrast. */
  surface: string;
  /** Glyph and ambient particles. */
  ink: string;
};

/**
 * Sky tints per mood. Rain, snow and heat reuse the info / warning tokens; the sun, night and
 * storm tints have no token yet (candidates, like the info wristband values).
 */
export const COURSE_WEATHER_SKY_PALETTES: Record<CourseWeatherMood, CourseWeatherSkyPalette> = {
  // A slate of its own: the « Pluie » wristband (info blue) must stay distinct on a stormy sky.
  storm: { surface: '#E4E6EE', ink: '#3D4466' },
  rain: { surface: colors.semantic.infoSurface, ink: colors.semantic.info },
  // A deeper blue than rain: the white flakes of the ambient layer must stay visible.
  snow: { surface: colors.trail.braceletInfo, ink: colors.trail.braceletInfoInk },
  heat: { surface: colors.semantic.warningSurface, ink: colors.semantic.warning },
  sun: { surface: '#FBF4DC', ink: '#B7791F' },
  night: { surface: '#E8EAF2', ink: '#4A5180' },
  cloud: { surface: colors.surface.sandLight, ink: colors.text.secondary },
};

/**
 * Weather of one course row drawn as the sky of its card: a full-width tinted band at the top of
 * the card (aid station, start, finish of the Livret coureur, plan Ravitos and recap cards) with the glyph, the temperature, the
 * field's passage window when there is no runner plan (with a plan it is the weather at the
 * « Passage prévu » time shown just under the band) and the details. A row without a
 * forecast hour keeps the slot with a quiet `emptyLabel`, so a missing forecast is never silent.
 * The band is tinted by the mood of the hour and carries its ambient animation
 * (`CourseWeatherAmbienceLayer`). Display-only.
 */
export function CourseWeatherSky({
  line,
  timeZone,
  emptyLabel,
  style,
}: {
  line: CourseWeatherInlineLine | undefined;
  timeZone: string;
  emptyLabel: string;
  /** Outer shape of the band, e.g. top corners for a card that does not clip its children. */
  style?: StyleProp<ViewStyle>;
}) {
  const { locale, t } = useI18n();
  const details = useCourseWeatherHourDetails();

  if (!line) {
    return (
      <View style={[styles.sky, styles.quiet, style]} testID="course-weather-sky-empty">
        <Ionicons accessible={false} color={colors.text.tertiary} name="cloud-offline-outline" size={15} />
        <Text size="xs" tone="tertiary">{`${t.courseWeather.title} · ${emptyLabel}`}</Text>
      </View>
    );
  }

  const ambience = courseWeatherAmbience(line);
  const palette = COURSE_WEATHER_SKY_PALETTES[ambience.mood];
  let temperature: string | null;
  let feelsLike: string | null;
  let detailLine: string;
  let context: string | null;
  if (line.kind === 'passage') {
    temperature = formatCourseWeatherTemperature(line.hour.temperatureC);
    feelsLike = formatCourseWeatherTemperature(line.feelsLikeC);
    detailLine = details(line.hour, feelsLike && feelsLike !== temperature ? feelsLike : null);
    // No clock here: the card's own « Passage prévu » row, right under the band, is the one
    // source for the runner's passage time (a second clock could differ by a rounded minute).
    context = null;
  } else {
    temperature = formatCourseWeatherRange(line.summary.minTemperatureC, line.summary.maxTemperatureC);
    feelsLike = formatCourseWeatherRange(line.minFeelsLikeC, line.maxFeelsLikeC);
    detailLine = details(
      {
        windGustKph: line.maxWindGustKph,
        windSpeedKph: line.maxWindSpeedKph,
        precipitationMm: line.summary.totalPrecipitationMm,
        precipitationProbability: line.summary.maxPrecipitationProbability,
      },
      feelsLike && feelsLike !== temperature ? feelsLike : null,
    );
    const from = formatCourseWeatherClock(line.from, timeZone, locale);
    const to = formatCourseWeatherClock(line.to, timeZone, locale);
    context = from && to ? t.courseWeather.passageWindow.replace('{start}', from).replace('{end}', to) : null;
  }

  return (
    <View style={[styles.sky, { backgroundColor: palette.surface }, style]} testID={`course-weather-sky-${line.kind}`}>
      <CourseWeatherAmbienceLayer ambience={ambience} ink={palette.ink} />
      <CourseWeatherGlyph color={palette.ink} name={line.icon} size={24} />
      <View style={styles.body}>
        <View style={styles.headline}>
          {temperature ? <DataText size="lg" weight="bold">{temperature}</DataText> : null}
          {context ? <Text size="xs" tone="secondary">{context}</Text> : null}
        </View>
        {detailLine ? <Text size="xs" tone="secondary">{detailLine}</Text> : null}
        <CourseWeatherAlertPills alerts={line.alerts} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sky: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing[2],
    overflow: 'hidden',
    paddingHorizontal: 14,
    paddingVertical: spacing[2],
  },
  quiet: { alignItems: 'center', gap: spacing[1.5], paddingVertical: spacing[1.5], backgroundColor: colors.surface.sandLight },
  body: { flex: 1, minWidth: 0, gap: 3 },
  // Wraps on narrow phones: a long temperature range then sits above its passage window.
  headline: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: spacing[2] },
});
