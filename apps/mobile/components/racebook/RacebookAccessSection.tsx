import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Card } from '../themed/Card';
import { DetailSheet, DetailSheetNote, DetailSheetRow, useDetailSheetItem } from '../themed/DetailSheet';
import { Text } from '../themed/Text';
import { TrailSignButton } from '../themed/TrailSignButton';
import { Colors } from '../../constants/colors';
import { extractTextLinks } from '../../lib/racebookTextLinks';

export type RacebookAccessLocation = {
  key: string;
  label: string;
  value: string;
  actionUrl: string | null;
};

export type RacebookAccessDetailRow = {
  icon: keyof typeof Ionicons.glyphMap;
  value: string;
};

/** One structured parking or shuttle line, rendered as its own block in the detail sheet. */
export type RacebookAccessDetailBlock = {
  key: string;
  title: string;
  rows: RacebookAccessDetailRow[];
  note: string | null;
  actions: { key: string; icon: keyof typeof Ionicons.glyphMap; label: string; accessibilityLabel: string; url: string }[];
};

export type RacebookAccessTransport = {
  key: 'parking' | 'shuttles';
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  /** List preview. For structured items it is a short summary; for legacy text it is the full organizer text. */
  description: string;
  schedule?: string | null;
  /** Structured parkings or shuttle lines; when present they replace the legacy text in the detail sheet. */
  blocks?: RacebookAccessDetailBlock[];
};

export type RacebookAccessPresentation = {
  locations: RacebookAccessLocation[];
  priorityItems: { label: string; value: string }[];
  transportItems: RacebookAccessTransport[];
  generalMapUrl: string | null;
  hasContent: boolean;
};

type RacebookAccessSectionProps = {
  presentation: RacebookAccessPresentation | null;
  copy: {
    accessTitle: string;
    emptyMessage: string;
    essentialTitle: string;
    locationsTitle: string;
    gettingThereTitle: string;
    openMapsLabel: string;
    openGeneralMapLabel: string;
    showDetailsLabel: string;
    scheduleLabel: string;
    bookShuttleLabel: string;
    openLinkLabel: string;
  };
  onOpenMap: (location: string) => void;
  onOpenUrl: (url: string) => void;
  /** A parking or shuttle row opened its detail sheet (analytics hook). */
  onOpenTransport?: (key: RacebookAccessTransport['key']) => void;
};

function SectionCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card style={styles.sectionCard}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </Card>
  );
}

function PriorityCard({ title, items }: { title: string; items: { label: string; value: string }[] }) {
  return (
    <View style={styles.priorityCard}>
      <View style={styles.priorityHeader}>
        <View style={styles.priorityIcon}>
          <Ionicons name="alert-circle-outline" size={18} color={Colors.warning} />
        </View>
        <Text style={styles.priorityTitle}>{title}</Text>
      </View>
      <View style={styles.priorityList}>
        {items.map((item, index) => (
          <View key={item.label} style={[styles.priorityItem, index > 0 ? styles.priorityItemBorder : null]}>
            <Text style={styles.priorityLabel}>{item.label}</Text>
            <Text style={styles.priorityText}>{item.value}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function LocationsCard({
  title,
  locations,
  generalMapUrl,
  openMapsLabel,
  openGeneralMapLabel,
  onOpenMap,
  onOpenUrl,
}: {
  title: string;
  locations: RacebookAccessLocation[];
  generalMapUrl: string | null;
  openMapsLabel: string;
  openGeneralMapLabel: string;
  onOpenMap: (location: string) => void;
  onOpenUrl: (url: string) => void;
}) {
  return (
    <SectionCard title={title}>
      <View style={styles.locationList}>
        {locations.map((location, index) => (
          <View key={location.key} style={[styles.locationItem, index > 0 ? styles.locationItemBorder : null]}>
            <View style={[styles.locationIcon, { backgroundColor: Colors.brandSurface }]}>
              <Ionicons name="location-outline" size={18} color={Colors.brandPrimary} />
            </View>
            <View style={styles.locationContent}>
              <Text style={styles.locationLabel}>{location.label}</Text>
              <Text style={styles.locationValue}>{location.value}</Text>
              {location.actionUrl ? (
                <TrailSignButton
                  accessibilityRole="link"
                  accessibilityLabel={`${openMapsLabel} - ${location.label}`}
                  icon={<Ionicons name="navigate-outline" size={15} color={Colors.brandPrimary} />}
                  label={openMapsLabel}
                  onPress={() => {
                    onOpenMap(location.key);
                    onOpenUrl(location.actionUrl!);
                  }}
                  style={styles.signAction}
                />
              ) : null}
            </View>
          </View>
        ))}
      </View>
      {generalMapUrl ? (
        <TrailSignButton
          accessibilityRole="link"
          accessibilityLabel={openGeneralMapLabel}
          fullWidth
          icon={<Ionicons name="map-outline" size={17} color={Colors.textOnBrand} />}
          label={openGeneralMapLabel}
          onPress={() => {
            onOpenMap('general');
            onOpenUrl(generalMapUrl);
          }}
          variant="solid"
        />
      ) : null}
    </SectionCard>
  );
}

function TransportLinks({
  links,
  label,
  onOpenUrl,
}: {
  links: { url: string; host: string }[];
  label: string;
  onOpenUrl: (url: string) => void;
}) {
  return (
    <>
      {links.map((link) => (
        <TrailSignButton
          key={link.url}
          accessibilityRole="link"
          accessibilityLabel={`${label} - ${link.host}`}
          icon={<Ionicons name="open-outline" size={16} color={Colors.brandPrimary} />}
          label={label}
          onPress={() => onOpenUrl(link.url)}
          style={styles.signAction}
        />
      ))}
    </>
  );
}

function AccessDetailBlocks({
  blocks,
  openLinkLabel,
  onOpenUrl,
}: {
  blocks: RacebookAccessDetailBlock[];
  openLinkLabel: string;
  onOpenUrl: (url: string) => void;
}) {
  return (
    <View style={styles.blockList}>
      {blocks.map((block, index) => {
        const note = block.note ? extractTextLinks(block.note) : null;
        return (
          <View key={block.key} style={[styles.block, index > 0 ? styles.blockBorder : null]}>
            <Text style={styles.blockTitle}>{block.title}</Text>
            {block.rows.map((row) => (
              <DetailSheetRow key={`${row.icon}-${row.value}`} icon={row.icon} value={row.value} />
            ))}
            {note && note.text ? <DetailSheetNote>{note.text}</DetailSheetNote> : null}
            {block.actions.length > 0 || (note && note.links.length > 0) ? (
              <View style={styles.blockActions}>
                {block.actions.map((action) => (
                  <TrailSignButton
                    key={action.key}
                    accessibilityRole="link"
                    accessibilityLabel={action.accessibilityLabel}
                    icon={<Ionicons name={action.icon} size={16} color={Colors.brandPrimary} />}
                    label={action.label}
                    onPress={() => onOpenUrl(action.url)}
                  />
                ))}
                {note ? <TransportLinks label={openLinkLabel} links={note.links} onOpenUrl={onOpenUrl} /> : null}
              </View>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

function TransportCard({
  title,
  items,
  onOpenDetail,
  showDetailsLabel,
  bookShuttleLabel,
  openLinkLabel,
  onOpenUrl,
}: {
  title: string;
  items: RacebookAccessTransport[];
  onOpenDetail: (item: RacebookAccessTransport) => void;
  showDetailsLabel: string;
  bookShuttleLabel: string;
  openLinkLabel: string;
  onOpenUrl: (url: string) => void;
}) {
  return (
    <SectionCard title={title}>
      <View style={styles.transportList}>
        {items.map((item, index) => {
          const structured = Boolean(item.blocks && item.blocks.length > 0);
          const note = structured ? { text: item.description, links: [] } : extractTextLinks(item.description);
          return (
            <View key={item.key} style={[styles.transportItem, index > 0 ? styles.transportItemBorder : null]}>
              {/* The list keeps a two-line preview; the full text and the schedule live in the detail sheet. */}
              <Pressable
                accessibilityHint={showDetailsLabel}
                accessibilityLabel={item.title}
                accessibilityRole="button"
                onPress={() => onOpenDetail(item)}
                style={({ pressed }) => [styles.transportRow, pressed ? styles.transportRowPressed : null]}
              >
                <View style={styles.locationIcon}>
                  <Ionicons name={item.icon} size={18} color={Colors.brandPrimary} />
                </View>
                <View style={styles.transportCopy}>
                  <Text style={styles.transportTitle}>{item.title}</Text>
                  <Text numberOfLines={2} style={styles.transportText}>{note.text}</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
              </Pressable>
              {note.links.length > 0 ? (
                <View style={styles.transportLinks}>
                  <TransportLinks
                    label={item.key === 'shuttles' ? bookShuttleLabel : openLinkLabel}
                    links={note.links}
                    onOpenUrl={onOpenUrl}
                  />
                </View>
              ) : null}
            </View>
          );
        })}
      </View>
    </SectionCard>
  );
}

export function RacebookAccessSection({
  presentation,
  copy,
  onOpenMap,
  onOpenUrl,
  onOpenTransport,
}: RacebookAccessSectionProps) {
  // One detail sheet for the section, never one Modal per row.
  const detail = useDetailSheetItem<RacebookAccessTransport>();
  const detailBlocks = detail.item?.blocks && detail.item.blocks.length > 0 ? detail.item.blocks : null;
  const detailNote = detail.item && !detailBlocks ? extractTextLinks(detail.item.description) : null;

  if (!presentation?.hasContent) {
    return (
      <SectionCard title={copy.accessTitle}>
        <Text style={styles.emptyText}>{copy.emptyMessage}</Text>
      </SectionCard>
    );
  }

  return (
    <>
      {presentation.priorityItems.length > 0 ? (
        <PriorityCard title={copy.essentialTitle} items={presentation.priorityItems} />
      ) : null}
      {presentation.locations.length > 0 || presentation.generalMapUrl ? (
        <LocationsCard
          title={copy.locationsTitle}
          locations={presentation.locations}
          generalMapUrl={presentation.generalMapUrl}
          openMapsLabel={copy.openMapsLabel}
          openGeneralMapLabel={copy.openGeneralMapLabel}
          onOpenMap={onOpenMap}
          onOpenUrl={onOpenUrl}
        />
      ) : null}
      {presentation.transportItems.length > 0 ? (
        <TransportCard
          title={copy.gettingThereTitle}
          items={presentation.transportItems}
          onOpenDetail={(item) => {
            onOpenTransport?.(item.key);
            detail.open(item);
          }}
          showDetailsLabel={copy.showDetailsLabel}
          bookShuttleLabel={copy.bookShuttleLabel}
          openLinkLabel={copy.openLinkLabel}
          onOpenUrl={onOpenUrl}
        />
      ) : null}
      <DetailSheet
        footer={detailNote && detailNote.links.length > 0 ? (
          <TransportLinks
            label={detail.item?.key === 'shuttles' ? copy.bookShuttleLabel : copy.openLinkLabel}
            links={detailNote.links}
            onOpenUrl={onOpenUrl}
          />
        ) : undefined}
        onClose={detail.close}
        testID="racebook-access-detail-sheet"
        title={detail.item?.title ?? ''}
        visible={detail.visible}
      >
        {detailBlocks ? (
          <AccessDetailBlocks blocks={detailBlocks} openLinkLabel={copy.openLinkLabel} onOpenUrl={onOpenUrl} />
        ) : null}
        {detailNote ? <DetailSheetNote>{detailNote.text}</DetailSheetNote> : null}
        {detail.item?.schedule ? (
          <DetailSheetRow icon="time-outline" label={copy.scheduleLabel} value={detail.item.schedule} />
        ) : null}
      </DetailSheet>
    </>
  );
}

const styles = StyleSheet.create({
  sectionCard: { gap: 12 },
  sectionTitle: { color: Colors.textPrimary, fontSize: 15, fontWeight: '700' },
  emptyText: { color: Colors.textSecondary, fontSize: 14, lineHeight: 20 },
  priorityCard: { gap: 12, padding: 16, borderRadius: 18, borderWidth: 1, borderColor: '#E7C97A', backgroundColor: Colors.warningSurface },
  priorityHeader: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  priorityIcon: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center', borderRadius: 15, backgroundColor: '#FFF8E7' },
  priorityTitle: { color: Colors.textPrimary, fontSize: 16, fontWeight: '800' },
  priorityList: { gap: 12 },
  priorityItem: { gap: 4 },
  priorityItemBorder: { paddingTop: 12, borderTopWidth: 1, borderTopColor: '#E7C97A' },
  priorityLabel: { color: '#8A4B08', fontSize: 12, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.4 },
  priorityText: { color: Colors.textPrimary, fontSize: 14, lineHeight: 20 },
  locationList: { gap: 0 },
  locationItem: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 4 },
  locationItemBorder: { marginTop: 12, paddingTop: 16, borderTopWidth: 1, borderTopColor: Colors.border },
  locationIcon: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center', borderRadius: 17, backgroundColor: Colors.brandSurface },
  locationContent: { flex: 1, gap: 4 },
  locationLabel: { color: Colors.textSecondary, fontSize: 12, fontWeight: '700' },
  locationValue: { color: Colors.textPrimary, fontSize: 15, fontWeight: '600', lineHeight: 21 },
  signAction: { marginTop: 3 },
  transportList: { gap: 0 },
  transportItem: { paddingVertical: 4 },
  transportItemBorder: { marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: Colors.border },
  transportRow: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 12 },
  transportRowPressed: { opacity: 0.64 },
  transportCopy: { flex: 1, minWidth: 0, gap: 2 },
  transportTitle: { color: Colors.textPrimary, fontSize: 15, fontWeight: '700' },
  transportLinks: { marginLeft: 46, gap: 6 },
  transportText: { color: Colors.textSecondary, fontSize: 14, lineHeight: 20 },
  blockList: { gap: 0 },
  block: { gap: 8 },
  blockBorder: { marginTop: 16, paddingTop: 16, borderTopWidth: 1, borderTopColor: Colors.border },
  blockTitle: { color: Colors.textPrimary, fontSize: 16, fontWeight: '700' },
  blockActions: { gap: 6, marginTop: 2 },
});
