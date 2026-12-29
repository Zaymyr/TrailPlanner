import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, radius, shadows, spacing } from '@pace-yourself/design-system';
import type { EventPlace } from '../../lib/catalogMapShared';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';

import {
  CATALOG_MAP_MAX_ZOOM,
  clusterAtZoom,
  getBoundsAround,
  getCatalogMapBounds,
  parseCatalogMapMessage,
  toScriptJson,
  type CatalogMapMarker,
} from '../../lib/catalogMap';
import { buildCatalogMapHtml, findCreditUrl } from '../../lib/catalogMapHtml';
import { groupEventsByTown, type CatalogPlace, type LocatedEvent } from '../../lib/catalogPlace';
import type { MobileTranslations } from '../../locales/types';
import { EmptyState } from '../themed/EmptyState';
import { Text } from '../themed/Text';
import { CATALOG_TOGGLE_BOTTOM, CATALOG_TOGGLE_HEIGHT } from './CatalogViewToggle';

/** Names this app to OpenStreetMap, as its tile policy asks of a native app. */
const MAP_USER_AGENT = 'PaceYourself-App/1.0 (+https://pace-yourself.com)';
/** Without an answer by then (no network, blocked script), the runner is told instead of waiting. */
const MAP_READY_TIMEOUT_MS = 15_000;
const TOGGLE_SPACE = CATALOG_TOGGLE_BOTTOM + CATALOG_TOGGLE_HEIGHT + spacing[3];
const CARD_MAX_WIDTH = 360;

type Props<Event extends LocatedEvent> = {
  events: Event[];
  place: CatalogPlace | null;
  favoriteEventIds: string[];
  text: MobileTranslations['catalog']['explore'];
  retryLabel: string;
  renderEvent: (event: Event) => ReactElement;
  onOpenMarker: (eventCount: number) => void;
};

/** Events on a map, one marker per town; the events of the chosen town scroll at the bottom. */
export function CatalogMapView<Event extends LocatedEvent>({
  events,
  place,
  favoriteEventIds,
  text,
  retryLabel,
  renderEvent,
  onOpenMarker,
}: Props<Event>) {
  const { width } = useWindowDimensions();
  const webViewRef = useRef<WebView>(null);
  const [attempt, setAttempt] = useState(0);
  const [zoom, setZoom] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const [tilesOk, setTilesOk] = useState(true);
  /** Town keys behind the chosen marker: they survive a regrouping of the markers. */
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [carouselHeight, setCarouselHeight] = useState(0);
  const ready = zoom !== null;

  const places = useMemo(() => groupEventsByTown(events), [events]);
  const favorites = useMemo(() => new Set(favoriteEventIds), [favoriteEventIds]);
  const clusters = useMemo(() => (zoom === null ? [] : clusterAtZoom(places, zoom)), [places, zoom]);
  const selectedPlaces = useMemo(
    () => places.filter((candidate) => selectedKeys.includes(candidate.key)),
    [places, selectedKeys],
  );
  const selectedEvents = selectedPlaces.flatMap((candidate) => candidate.events);
  const source = useMemo(
    () => ({ html: buildCatalogMapHtml({ zoomIn: text.mapZoomIn, zoomOut: text.mapZoomOut }) }),
    [text.mapZoomIn, text.mapZoomOut],
  );

  const call = useCallback((method: string, ...args: unknown[]) => {
    webViewRef.current?.injectJavaScript(`window.paceMap && window.paceMap.${method}(${args.map(toScriptJson).join(',')}); true;`);
  }, []);
  const describeTowns = useCallback((list: EventPlace<Event>[], count: number) => {
    const names = list.slice(0, 2).map((candidate) => candidate.town).join(', ');
    return (count === 1 ? text.mapMarkerOne : text.mapMarkerMany)
      .replace('{town}', () => (list.length > 2 ? `${names}…` : names))
      .replace('{count}', String(count));
  }, [text.mapMarkerMany, text.mapMarkerOne]);

  // Markers are replaced in place: the page and its tiles are never reloaded.
  useEffect(() => {
    if (!ready) return;
    const markers: CatalogMapMarker[] = clusters.map((cluster) => ({
      key: cluster.key,
      lat: cluster.lat,
      lng: cluster.lng,
      count: cluster.eventCount,
      favorite: cluster.places.some((candidate) => candidate.events.some((event) => favorites.has(event.id))),
      selected: cluster.places.some((candidate) => selectedKeys.includes(candidate.key)),
      label: describeTowns(cluster.places, cluster.eventCount),
    }));
    call('setMarkers', markers);
  }, [call, clusters, describeTowns, favorites, ready, selectedKeys]);

  useEffect(() => {
    if (ready) call('setArea', place);
  }, [call, place, ready]);

  // Reframed when the results change, never when a heart is tapped or the map is moved.
  const placesKey = places.map((candidate) => candidate.key).join('|');
  useEffect(() => {
    if (!ready) return;
    setSelectedKeys([]);
    call('fit', getCatalogMapBounds(places, place), TOGGLE_SPACE);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [call, place, placesKey, ready]);

  // Keeps the chosen marker above the cards that just opened.
  const [firstSelected] = selectedPlaces;
  const revealKey = firstSelected && carouselHeight > 0 ? firstSelected.key : null;
  useEffect(() => {
    if (!revealKey || !firstSelected) return;
    call('reveal', [firstSelected.lat, firstSelected.lng], TOGGLE_SPACE + carouselHeight + 40);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [call, carouselHeight, revealKey]);

  useEffect(() => {
    if (ready || failed) return undefined;
    const timer = setTimeout(() => setFailed(true), MAP_READY_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [attempt, failed, ready]);

  const restart = () => {
    setFailed(false);
    setTilesOk(true);
    setZoom(null);
    setAttempt((current) => current + 1);
  };

  const handleMessage = (event: WebViewMessageEvent) => {
    const message = parseCatalogMapMessage(event.nativeEvent.data);
    if (!message) return;
    switch (message.type) {
      case 'ready':
        setFailed(false);
        setZoom(message.zoom);
        return;
      case 'zoom':
        setZoom(message.zoom);
        return;
      case 'tiles':
        setTilesOk(message.ok);
        return;
      case 'failed':
        setFailed(true);
        return;
      case 'background':
        setSelectedKeys([]);
        return;
      case 'marker': {
        const cluster = clusters.find((candidate) => candidate.key === message.key);
        if (!cluster) return;
        // Several towns: zoom until they separate, unless the map cannot go closer.
        if (cluster.places.length > 1 && zoom !== null && zoom < CATALOG_MAP_MAX_ZOOM) {
          setSelectedKeys([]);
          call('fit', getBoundsAround(cluster.places), TOGGLE_SPACE);
          return;
        }
        setSelectedKeys(cluster.places.map((candidate) => candidate.key));
        onOpenMarker(cluster.eventCount);
      }
    }
  };

  const cardWidth = Math.min(width - spacing[4] * 2 - (selectedEvents.length > 1 ? spacing[6] : 0), CARD_MAX_WIDTH);

  if (failed) {
    return (
      <View style={styles.failed}>
        <EmptyState
          actionLabel={retryLabel}
          description={text.mapFailedBody}
          icon={<Ionicons color={colors.brand.forest} name="cloud-offline-outline" size={32} />}
          onActionPress={restart}
          title={text.mapFailedTitle}
        />
      </View>
    );
  }

  const notice = !tilesOk ? text.mapTilesFailed : places.length === 0 ? text.mapEmpty : null;

  return (
    <View style={styles.host}>
      <WebView
        domStorageEnabled
        javaScriptEnabled
        key={attempt}
        nestedScrollEnabled
        onContentProcessDidTerminate={restart}
        onError={() => setFailed(true)}
        onMessage={handleMessage}
        onRenderProcessGone={restart}
        onShouldStartLoadWithRequest={(request) => {
          // Credits open in the browser; nothing else may replace the map.
          const creditUrl = findCreditUrl(request.url);
          if (creditUrl) void Linking.openURL(creditUrl).catch(() => undefined);
          return !creditUrl && !/^https?:/i.test(request.url);
        }}
        originWhitelist={['*']}
        ref={webViewRef}
        scrollEnabled={false}
        setSupportMultipleWindows={false}
        source={source}
        style={styles.webView}
        testID="catalog-map"
        userAgent={MAP_USER_AGENT}
      />
      {notice && selectedEvents.length === 0 ? (
        <View pointerEvents="none" style={styles.notice}>
          <Text accessibilityLiveRegion="polite" size="sm" style={styles.noticeText} weight="semibold">{notice}</Text>
        </View>
      ) : null}
      {selectedEvents.length > 0 ? (
        <View
          onLayout={(event) => setCarouselHeight(Math.round(event.nativeEvent.layout.height))}
          pointerEvents="box-none"
          style={styles.carousel}
        >
          <View style={styles.townRow}>
            <Text accessibilityLiveRegion="polite" numberOfLines={1} size="sm" style={styles.townName} weight="bold">
              {describeTowns(selectedPlaces, selectedEvents.length)}
            </Text>
            <Pressable
              accessibilityLabel={text.mapClosePlace}
              accessibilityRole="button"
              hitSlop={8}
              onPress={() => setSelectedKeys([])}
              style={styles.closeButton}
            >
              <Ionicons color={colors.text.primary} name="close" size={18} />
            </Pressable>
          </View>
          <ScrollView
            contentContainerStyle={styles.cards}
            decelerationRate="fast"
            horizontal
            // A new town starts on its first card.
            key={selectedKeys.join('|')}
            showsHorizontalScrollIndicator={false}
            snapToInterval={cardWidth + spacing[3]}
          >
            {selectedEvents.map((event) => (
              <View key={event.id} style={{ width: cardWidth }}>{renderEvent(event)}</View>
            ))}
          </ScrollView>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  host: { flex: 1, overflow: 'hidden', backgroundColor: colors.brand.surface },
  webView: { flex: 1, backgroundColor: colors.brand.surface },
  failed: { flex: 1, padding: spacing[4], backgroundColor: colors.surface.sand },
  notice: {
    position: 'absolute',
    bottom: TOGGLE_SPACE,
    alignSelf: 'center',
    maxWidth: '88%',
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[2],
    borderRadius: radius.lg,
    backgroundColor: colors.surface.white,
    boxShadow: shadows.sm,
  },
  noticeText: { textAlign: 'center' },
  carousel: { position: 'absolute', left: 0, right: 0, bottom: TOGGLE_SPACE, gap: spacing[2] },
  townRow: {
    alignSelf: 'flex-start',
    maxWidth: '92%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
    marginLeft: spacing[4],
    paddingLeft: spacing[3],
    borderRadius: 999,
    backgroundColor: colors.surface.white,
    boxShadow: shadows.sm,
  },
  townName: { flexShrink: 1 },
  closeButton: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  cards: { alignItems: 'flex-end', gap: spacing[3], paddingHorizontal: spacing[4] },
});
