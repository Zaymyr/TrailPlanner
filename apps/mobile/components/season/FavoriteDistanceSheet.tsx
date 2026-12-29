import { colors } from '@pace-yourself/design-system';
import { useMemo, useState } from 'react';
import { StyleSheet } from 'react-native';

import { ensureAppSession } from '../../lib/appSession';
import { captureAnalyticsEvent } from '../../lib/posthog';
import { listOpenFormats, type SeasonEvent, type SeasonFormat } from '../../lib/season';
import { upsertSeasonRace } from '../../lib/seasonApi';
import type { MobileTranslations } from '../../locales/types';
import { DetailSheet } from '../themed/DetailSheet';
import { Text } from '../themed/Text';
import { SeasonDistancePanel } from './SeasonDistancePanel';

export type FavoriteDistanceEvent = Pick<SeasonEvent, 'id' | 'name' | 'location' | 'race_date' | 'races'>;

type Props = {
  event: FavoriteDistanceEvent | null;
  visible: boolean;
  locale: 'fr' | 'en';
  t: MobileTranslations;
  onClose: () => void;
};

/** Right after a heart in the catalog: which format of the event the runner has in mind. */
export function FavoriteDistanceSheet({ event, visible, locale, t, onClose }: Props) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const formats = useMemo(() => (event ? listOpenFormats(event) : []), [event]);

  const close = () => {
    setFailed(false);
    onClose();
  };
  const choose = async (format: SeasonFormat) => {
    if (!event || busy) return;
    setBusy(true);
    setFailed(false);
    try {
      const session = await ensureAppSession();
      if (!session) throw new Error('Missing session.');
      await upsertSeasonRace(session.user.id, { event, format });
      captureAnalyticsEvent('season distance chosen', { event_id: event.id, race_id: format.id, source: 'catalog', changed: false });
      close();
    } catch (error) {
      console.warn('Unable to save the distance.', error);
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <DetailSheet onClose={close} subtitle={event?.name} testID="favorite-distance-sheet" title={t.season.distanceTitle} visible={visible && event !== null}>
      {failed ? <Text accessibilityLiveRegion="polite" size="sm" style={styles.error} weight="semibold">{t.season.saveFailed}</Text> : null}
      <SeasonDistancePanel
        busy={busy}
        eventName={event?.name ?? ''}
        formats={formats}
        locale={locale}
        onChoose={(format) => void choose(format)}
        onLater={close}
        selectedRaceId={null}
        t={t}
      />
    </DetailSheet>
  );
}

const styles = StyleSheet.create({ error: { color: colors.semantic.danger } });
