import { memo, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  SectionList,
  StyleSheet,
  TouchableOpacity,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  colors,
  radius,
  spacing
} from '@pace-yourself/design-system';
import { AccordionHeader } from '../themed/AccordionHeader';
import { ActionButton } from '../themed/ActionButton';
import { Button } from '../themed/Button';
import { Card } from '../themed/Card';
import { EmptyState } from '../themed/EmptyState';
import { Field } from '../themed/Field';
import { Heading } from '../themed/Heading';
import { IconAction } from '../themed/IconAction';
import { SheetHeader } from '../themed/SheetHeader';
import { Text } from '../themed/Text';
import { TrailSignButton } from '../themed/TrailSignButton';
import { formatDistance } from '../../lib/displayFormat';
import {
  computePlanReadiness,
  type PlanReadiness,
  type ReadinessProduct,
} from '../../lib/planReadiness';
import { getPlanCardTitle } from './plansHelpers';
import {
  formatDepartureCountdown,
  resolveNoRaceWarning,
  resolvePlanPrimaryAction,
  resolvePlanReadinessLabels,
  resolvePlanSecondaryAction,
  type DepartureCountdownCopy,
  type PlanPrimaryAction,
} from '../../lib/plansListPresentation';
import { usePlanProductMap } from '../../hooks/usePlanProductMap';
import { PlanFacts } from './PlanFacts';
import type { PlanRow, RaceSection } from './types';

/**
 * Every plan of this list is accessible today (the list applies no free-tier
 * lock). Card and manage sheet read this one value so a locked plan would keep
 * exactly the same guarded paths (`isAccessible ? action : onLockedPress`).
 */
const PLAN_LIST_ACCESSIBLE = true;

type PlansListProps = {
  contentTopInset?: number;
  listHeaderComponent?: ReactNode;
  listFooterComponent?: ReactNode;
  onScroll?: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
  sections: RaceSection[];
  collapsedSections: Set<string>;
  activePlanId: string | null;
  locale: 'fr' | 'en';
  refreshing: boolean;
  sharingPlanId: string | null;
  noRaceWarningLabel: string;
  /** "Sans course" subtitle when the group holds several plans. */
  noRaceWarningPluralLabel: string;
  /** "⋯" accessibility label (« <label> — <plan name> ») and fallback sheet title. */
  manageLabel: string;
  renameLabel: string;
  liveLabel: string;
  inProgressLabel: string;
  startButtonLabel: string;
  editButtonLabel: string;
  recapButtonLabel: string;
  shareButtonLabel: string;
  saveButtonLabel: string;
  savingLabel: string;
  deleteButtonLabel: string;
  /** False when the header already shows races. */
  showEmptyState?: boolean;
  emptyTitle: string;
  emptySubtitle: string;
  browseRacesLabel: string;
  departureCountdownCopy: DepartureCountdownCopy;
  departureLabel: string;
  onRefresh: () => void;
  onToggleSection: (key: string) => void;
  onDeletePlan: (planId: string) => void;
  onRenamePlan: (planId: string, name: string) => Promise<boolean>;
  onOpenEditPlan: (planId: string) => void;
  onOpenRacePlan: (planId: string) => void;
  onOpenSummary: (planId: string) => void;
  onSharePlan: (planId: string) => void;
  onBrowseRaces: () => void;
  /** Opens the format's RaceBook; plans of catalog formats lead with it. */
  onOpenRacebook?: (raceId: string) => void;
  racebookButtonLabel?: string;
  /** Status wristband labels; default to built-in FR/EN copy. */
  readyLabel?: string;
  draftLabel?: string;
  /** "Plan en cours" wristband (not the live race one). */
  inProgressStatusLabel?: string;
};

export const PlansList = memo(function PlansList({
  contentTopInset = 0,
  listHeaderComponent,
  listFooterComponent,
  onScroll,
  sections,
  collapsedSections,
  activePlanId,
  locale,
  refreshing,
  sharingPlanId,
  noRaceWarningLabel,
  noRaceWarningPluralLabel,
  manageLabel,
  renameLabel,
  liveLabel,
  inProgressLabel,
  startButtonLabel,
  editButtonLabel,
  recapButtonLabel,
  shareButtonLabel,
  saveButtonLabel,
  savingLabel,
  deleteButtonLabel,
  showEmptyState = true,
  emptyTitle,
  emptySubtitle,
  browseRacesLabel,
  departureCountdownCopy,
  departureLabel,
  onRefresh,
  onToggleSection,
  onDeletePlan,
  onRenamePlan,
  onOpenEditPlan,
  onOpenRacePlan,
  onOpenSummary,
  onSharePlan,
  onBrowseRaces,
  onOpenRacebook,
  racebookButtonLabel,
  readyLabel,
  draftLabel,
  inProgressStatusLabel,
}: PlansListProps) {
  const readinessLabels: Record<PlanReadiness, string> = resolvePlanReadinessLabels(locale, {
    draft: draftLabel,
    inProgress: inProgressStatusLabel,
    ready: readyLabel,
  });
  const listedPlans = useMemo(() => sections.flatMap((section) => section.data), [sections]);
  const productMap = usePlanProductMap(listedPlans);
  const [managedPlan, setManagedPlan] = useState<ManagedPlan | null>(null);
  const [manageSheetVisible, setManageSheetVisible] = useState(false);
  const [manageMode, setManageMode] = useState<'menu' | 'rename'>('menu');
  const [managedPlanName, setManagedPlanName] = useState('');
  const [renamingPlan, setRenamingPlan] = useState(false);
  /** Same handlers for the card and its manage sheet (one source per action). */
  const planActions = (planId: string, isActivePlan: boolean) => ({
    onDelete: () => onDeletePlan(planId),
    onLockedPress: () => onOpenEditPlan(planId),
    onOpenMain: () => (isActivePlan ? onOpenRacePlan(planId) : onOpenEditPlan(planId)),
    onOpenSummary: () => onOpenSummary(planId),
    onShare: () => onSharePlan(planId),
    onStart: () => onOpenRacePlan(planId),
  });
  const [nowMs, setNowMs] = useState(Date.now());
  useEffect(() => {
    if (sections.every((section) => section.data.length === 0)) return undefined;
    const hasDepartureWithinAnHour = sections.some((section) =>
      section.data.some((plan) => {
        const departureMs = plan.departureAt ? new Date(plan.departureAt).getTime() : Number.NaN;
        return Number.isFinite(departureMs) && departureMs > nowMs && departureMs - nowMs < 3_600_000;
      }),
    );
    const timer = setInterval(() => setNowMs(Date.now()), hasDepartureWithinAnHour ? 1_000 : 60_000);
    return () => clearInterval(timer);
  }, [nowMs, sections]);
  // The managed plan outlives `manageSheetVisible` so the sheet keeps its
  // content while it slides out.
  const closeManagePlan = () => {
    if (!renamingPlan) setManageSheetVisible(false);
  };
  /** Closes the sheet, then runs a card action (navigation, share, delete). */
  const closeManagePlanThen = (action: () => void) => {
    setManageSheetVisible(false);
    action();
  };

  const submitPlanName = async () => {
    if (!managedPlan || !managedPlanName.trim() || renamingPlan) return;
    setRenamingPlan(true);
    const renamed = await onRenamePlan(managedPlan.plan.id, managedPlanName.trim());
    setRenamingPlan(false);
    if (renamed) setManageSheetVisible(false);
  };

  // Sheet guards are derived exactly like the card's (same handlers, same
  // primary-action resolution, same accessibility value).
  const managedPlanSheet = managedPlan
    ? {
      plan: managedPlan.plan,
      isAccessible: PLAN_LIST_ACCESSIBLE,
      isSharing: sharingPlanId === managedPlan.plan.id,
      actions: planActions(managedPlan.plan.id, activePlanId === managedPlan.plan.id),
      secondaryAction: resolvePlanSecondaryAction(resolvePlanPrimaryAction(managedPlan.plan, nowMs, activePlanId)),
      lockIcon: <Ionicons color={colors.accent.amber} name="lock-closed" size={18} />,
    }
    : null;
  const managedPlanDistanceKm = managedPlan?.plan.planner_values?.raceDistanceKm;
  const managedPlanDistance = managedPlanDistanceKm != null ? formatDistance(managedPlanDistanceKm, locale) : null;

  return (
    <View style={styles.screen}>
      <SectionList
        contentContainerStyle={[
          styles.list,
          { paddingTop: contentTopInset + spacing[2] },
          sections.length === 0 && styles.listEmpty,
        ]}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={listHeaderComponent ? <View style={styles.listHeader}>{listHeaderComponent}</View> : null}
        ListFooterComponent={listFooterComponent ? <View style={styles.listFooter}>{listFooterComponent}</View> : null}
        onScroll={onScroll}
        refreshControl={
          <RefreshControl
            onRefresh={onRefresh}
            progressViewOffset={contentTopInset}
            refreshing={refreshing}
            tintColor={colors.brand.forest}
          />
        }
        renderItem={({ item, section }) => {
          const key = section.sectionKey;
          if (collapsedSections.has(key)) return null;

          const isActivePlan = activePlanId === item.id;
          const planEventName = section.eventName;
          const displayName = getPlanCardTitle(item, planEventName, locale);
          const actions = planActions(item.id, isActivePlan);

          // Only the borne header marks the event: cards keep the full width (no trail line).
          return (
            <View>
              <PlanCard
                displayName={displayName}
                departureCountdownCopy={departureCountdownCopy}
                departureLabel={departureLabel}
                editButtonLabel={editButtonLabel}
                inProgressLabel={inProgressLabel}
                isAccessible={PLAN_LIST_ACCESSIBLE}
                isActivePlan={isActivePlan}
                isSharing={sharingPlanId === item.id}
                item={item}
                liveLabel={liveLabel}
                locale={locale}
                manageLabel={manageLabel}
                nowMs={nowMs}
                onLockedPress={actions.onLockedPress}
                onManage={() => {
                  setManagedPlan({ plan: item, displayName, eventName: planEventName });
                  setManagedPlanName(item.name);
                  setManageMode('menu');
                  setManageSheetVisible(true);
                }}
                onOpenMain={actions.onOpenMain}
                onOpenSummary={actions.onOpenSummary}
                onStart={actions.onStart}
                onOpenRacebook={
                  onOpenRacebook && racebookButtonLabel && item.race_id && item.races?.race_events
                    ? () => onOpenRacebook(item.race_id!)
                    : undefined
                }
                racebookButtonLabel={racebookButtonLabel}
                primaryAction={resolvePlanPrimaryAction(item, nowMs, activePlanId)}
                productMap={productMap}
                readinessLabels={readinessLabels}
                recapButtonLabel={recapButtonLabel}
                startButtonLabel={startButtonLabel}
              />
            </View>
          );
        }}
        renderSectionHeader={({ section }) => {
          const key = section.sectionKey;
          const isCollapsed = collapsedSections.has(key);

          return (
            <AccordionHeader
              count={section.data.length}
              expanded={!isCollapsed}
              onToggle={() => onToggleSection(key)}
              style={styles.sectionHeader}
              subtitle={section.sectionKey === '__orphan__'
                ? resolveNoRaceWarning(section.data.length, noRaceWarningLabel, noRaceWarningPluralLabel)
                : null}
              title={section.eventName}
            />
          );
        }}
        sections={sections.map((section) => ({ ...section, key: section.sectionKey }))}
        scrollEventThrottle={16}
        stickySectionHeadersEnabled={false}
        ListEmptyComponent={showEmptyState ? (
          <EmptyState
            actionLabel={browseRacesLabel}
            description={emptySubtitle}
            onActionPress={onBrowseRaces}
            signLabel={departureLabel}
            style={styles.emptyState}
            title={emptyTitle}
          />
        ) : null}
      />

      <Modal
        animationType="slide"
        onRequestClose={closeManagePlan}
        transparent
        visible={manageSheetVisible && managedPlan !== null}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalWrapper}
        >
          <Pressable accessible={false} onPress={closeManagePlan} style={styles.modalOverlay} />
          <View accessibilityViewIsModal style={styles.manageSheet}>
            <SheetHeader
              closeDisabled={renamingPlan}
              closeLabel={locale === 'fr' ? 'Fermer' : 'Close'}
              onClose={closeManagePlan}
              subtitle={managedPlan ? [managedPlan.eventName, managedPlanDistance].filter(Boolean).join(' \u00b7 ') : null}
              title={managedPlan?.displayName ?? manageLabel}
            />
            {managedPlanSheet && manageMode === 'menu' ? (
              // Menu first; rename reveals the name field (focused only then).
              // Former watch-button actions, then rename; delete stays apart.
              <View style={styles.manageActions}>
                {managedPlanSheet.secondaryAction === 'recap' ? (
                  <ActionButton
                    accessibilityLabel={`${recapButtonLabel} \u2014 ${managedPlanSheet.plan.name}`}
                    fullWidth
                    leading={managedPlanSheet.isAccessible
                      ? <Ionicons color={colors.brand.forest} name="document-text-outline" size={18} />
                      : managedPlanSheet.lockIcon}
                    onPress={() => closeManagePlanThen(managedPlanSheet.isAccessible
                      ? managedPlanSheet.actions.onOpenSummary
                      : managedPlanSheet.actions.onLockedPress)}
                    style={styles.manageRow}
                    testID="plan-manage-recap"
                    variant="outline"
                  >
                    {recapButtonLabel}
                  </ActionButton>
                ) : (
                  <ActionButton
                    accessibilityLabel={`${editButtonLabel} \u2014 ${managedPlanSheet.plan.name}`}
                    fullWidth
                    leading={managedPlanSheet.isAccessible
                      ? <Ionicons color={colors.brand.forest} name="create-outline" size={18} />
                      : managedPlanSheet.lockIcon}
                    onPress={() => closeManagePlanThen(managedPlanSheet.isAccessible
                      ? managedPlanSheet.actions.onOpenMain
                      : managedPlanSheet.actions.onLockedPress)}
                    style={styles.manageRow}
                    testID="plan-manage-edit"
                    variant="outline"
                  >
                    {editButtonLabel}
                  </ActionButton>
                )}
                <ActionButton
                  accessibilityLabel={`${shareButtonLabel} \u2014 ${managedPlanSheet.plan.name}`}
                  fullWidth
                  isLoading={managedPlanSheet.isSharing}
                  leading={<Ionicons color={colors.brand.forest} name="share-social-outline" size={18} />}
                  onPress={() => closeManagePlanThen(managedPlanSheet.isAccessible
                    ? managedPlanSheet.actions.onShare
                    : managedPlanSheet.actions.onLockedPress)}
                  style={styles.manageRow}
                  testID="plan-manage-share"
                  variant="outline"
                >
                  {shareButtonLabel}
                </ActionButton>
                <ActionButton
                  accessibilityLabel={`${renameLabel} \u2014 ${managedPlanSheet.plan.name}`}
                  fullWidth
                  leading={<Ionicons color={colors.brand.forest} name="pencil-outline" size={18} />}
                  onPress={() => setManageMode('rename')}
                  style={styles.manageRow}
                  testID="plan-manage-rename"
                  variant="outline"
                >
                  {renameLabel}
                </ActionButton>
                <ActionButton
                  accessibilityLabel={`${locale === 'fr' ? 'Supprimer le plan' : 'Delete plan'} \u2014 ${managedPlanSheet.plan.name}`}
                  fullWidth
                  onPress={() => closeManagePlanThen(managedPlanSheet.actions.onDelete)}
                  style={[styles.manageRow, styles.deleteButton]}
                  testID="plan-manage-delete"
                  variant="destructive-outline"
                >
                  {deleteButtonLabel}
                </ActionButton>
              </View>
            ) : manageMode === 'rename' ? (
              <>
                <Field
                  autoCapitalize="sentences"
                  autoFocus
                  containerStyle={styles.nameField}
                  editable={!renamingPlan}
                  label={locale === 'fr' ? 'Nom du plan' : 'Plan name'}
                  maxLength={120}
                  onChangeText={setManagedPlanName}
                  onSubmitEditing={() => void submitPlanName()}
                  placeholder={locale === 'fr' ? 'Nom du plan' : 'Plan name'}
                  returnKeyType="done"
                  selectTextOnFocus
                  value={managedPlanName}
                />
                <Button
                  disabled={!managedPlanName.trim() || renamingPlan}
                  fullWidth
                  onPress={() => void submitPlanName()}
                  style={styles.saveButton}
                >
                  {renamingPlan ? savingLabel : saveButtonLabel}
                </Button>
              </>
            ) : null}
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
});

/** The plan the manage sheet acts on, captured when it opens. */
type ManagedPlan = {
  plan: PlanRow;
  displayName: string;
  eventName: string;
};

type PlanCardProps = {
  item: PlanRow;
  displayName: string;
  departureCountdownCopy: DepartureCountdownCopy;
  departureLabel: string;
  locale: 'fr' | 'en';
  isAccessible: boolean;
  isActivePlan: boolean;
  /** A share started from the sheet is running: the "⋯" shows the hourglass. */
  isSharing: boolean;
  primaryAction: PlanPrimaryAction;
  nowMs: number;
  liveLabel: string;
  startButtonLabel: string;
  editButtonLabel: string;
  recapButtonLabel: string;
  inProgressLabel: string;
  manageLabel: string;
  onManage: () => void;
  onOpenMain: () => void;
  onOpenSummary: () => void;
  onStart: () => void;
  onLockedPress: () => void;
  onOpenRacebook?: () => void;
  racebookButtonLabel?: string;
  productMap: Record<string, ReadinessProduct> | null;
  readinessLabels: Record<PlanReadiness, string>;
};

/**
 * Calm plan card: name with a flat "⋯" (manage sheet: recap or edit, share,
 * rename, delete), then wristband + cotes + mini profile, the data strip at
 * full width, and the actions: the solid Livret coureur sign followed by the
 * plan action as a quiet outline button, or the plan action alone as a
 * full-width sign when the plan has no Livret.
 */
function PlanCard({
  item,
  displayName,
  departureCountdownCopy,
  departureLabel,
  locale,
  isAccessible,
  isActivePlan,
  isSharing,
  primaryAction,
  nowMs,
  liveLabel,
  startButtonLabel,
  editButtonLabel,
  recapButtonLabel,
  inProgressLabel,
  manageLabel,
  onManage,
  onOpenMain,
  onOpenSummary,
  onStart,
  onLockedPress,
  onOpenRacebook,
  racebookButtonLabel,
  productMap,
  readinessLabels,
}: PlanCardProps) {
  // Catalog formats lead with their RaceBook sign; the plan action then becomes a quiet outline button.
  const leadsWithRacebook = Boolean(onOpenRacebook && racebookButtonLabel);
  const countdown = formatDepartureCountdown(item.departureAt, nowMs, departureCountdownCopy);
  const readiness = useMemo(
    () => computePlanReadiness(item.planner_values, item.elevation_profile, productMap),
    [item.planner_values, item.elevation_profile, productMap],
  );
  const statusLabel = isActivePlan ? liveLabel : readinessLabels[readiness];
  const planKey = String(item.id);
  const primaryLabel = primaryAction === 'start'
    ? isActivePlan ? inProgressLabel : startButtonLabel
    : primaryAction === 'edit'
      ? editButtonLabel
      : recapButtonLabel;
  const handlePrimaryPress = primaryAction === 'start'
    ? onStart
    : primaryAction === 'edit'
      ? onOpenMain
      : onOpenSummary;
  const primaryAccessibilityLabel = `${primaryLabel} — ${item.name}`;
  const primaryOnPress = isAccessible ? handlePrimaryPress : onLockedPress;

  return (
    <Card padded={false} surface="white" style={[styles.card, isActivePlan && styles.cardActive]} variationKey={String(item.id)}>
      <View style={styles.cardMainArea}>
        <TouchableOpacity
          accessibilityActions={[
            { name: 'activate', label: locale === 'fr' ? 'Ouvrir le plan' : 'Open plan' },
            {
              name: 'longpress',
              label: locale === 'fr' ? 'Afficher les actions du plan' : 'Show plan actions',
            },
          ]}
          accessibilityHint={
            locale === 'fr'
              ? 'Touchez deux fois pour ouvrir. Maintenez pour afficher les actions du plan.'
              : 'Double tap to open. Long press to show the plan actions.'
          }
          accessibilityLabel={`${item.name}, ${statusLabel}`}
          accessibilityRole="button"
          activeOpacity={0.8}
          delayLongPress={550}
          onAccessibilityAction={(event) => {
            if (event.nativeEvent.actionName === 'longpress') {
              onManage();
            } else if (event.nativeEvent.actionName === 'activate') {
              if (isAccessible) {
                onOpenMain();
              } else {
                onLockedPress();
              }
            }
          }}
          onLongPress={onManage}
          onPress={isAccessible ? onOpenMain : onLockedPress}
          style={styles.cardMainButton}
        >
          <View style={styles.cardContent}>
            {/* Row 1: the name; the "⋯" sits over its right end (sibling, own a11y element). */}
            <Heading variant="h2" numberOfLines={2} style={styles.planName}>
              {displayName}
            </Heading>
            <PlanFacts
              countdown={countdown}
              departureLabel={departureLabel}
              isActivePlan={isActivePlan}
              liveLabel={liveLabel}
              locale={locale}
              plan={item}
              readiness={readiness}
              readinessLabels={readinessLabels}
            />
          </View>
        </TouchableOpacity>
        <IconAction
          accessibilityLabel={`${manageLabel} — ${item.name}`}
          accessibilityState={{ busy: isSharing }}
          icon={<Ionicons color={colors.brand.forest} name={isSharing ? 'hourglass-outline' : 'ellipsis-horizontal'} size={22} />}
          onPress={onManage}
          style={styles.moreAction}
          testID="plan-card-more"
          variant="flat"
        />
      </View>

      {/* Row 4: the Livret sign goes elsewhere; the plan action stays a quiet button beside it. */}
      <View style={styles.cardActions}>
        {leadsWithRacebook ? (
          <>
            <TrailSignButton
              accessibilityLabel={`${racebookButtonLabel} — ${item.name}`}
              label={racebookButtonLabel ?? ''}
              onPress={onOpenRacebook}
              style={styles.cardRacebookSign}
              testID="plan-card-racebook"
              variant="solid"
              variationKey={`${planKey}|racebook`}
            />
            <ActionButton
              accessibilityLabel={primaryAccessibilityLabel}
              leading={isAccessible ? undefined : <Ionicons color={colors.accent.amber} name="lock-closed" size={15} />}
              onPress={primaryOnPress}
              style={styles.cardPrimaryOutline}
              testID="plan-card-primary"
              variant="outline"
            >
              {primaryLabel}
            </ActionButton>
          </>
        ) : (
          <TrailSignButton
            accessibilityLabel={primaryAccessibilityLabel}
            fullWidth
            icon={isAccessible ? undefined : <Ionicons color={colors.accent.amber} name="lock-closed" size={15} />}
            label={primaryLabel}
            onPress={primaryOnPress}
            style={styles.cardSign}
            testID="plan-card-primary"
            variant="solid"
            variationKey={`${planKey}|plan`}
          />
        )}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.surface.sand,
  },
  list: {
    padding: spacing[4],
    gap: 0,
    paddingBottom: spacing[8],
  },
  listHeader: {
    gap: spacing[3],
    marginBottom: spacing[1],
  },
  listFooter: {
    marginTop: spacing[4],
  },
  listEmpty: {
    flex: 1,
  },
  sectionHeader: {
    marginTop: spacing[2],
    backgroundColor: colors.surface.sand,
  },
  card: {
    flexDirection: 'column',
    marginBottom: spacing[2],
    marginLeft: 0,
  },
  cardActive: {
    borderColor: colors.border.brand,
  },
  cardMainButton: {
    flex: 1,
  },
  cardMainArea: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  /** Flat 44pt "⋯" over the right end of the name row (never inside the card button). */
  moreAction: {
    position: 'absolute',
    top: spacing[1],
    right: spacing[1],
  },
  cardContent: {
    flex: 1,
    justifyContent: 'center',
    gap: spacing[3],
    paddingLeft: spacing[4],
    paddingRight: spacing[4],
    paddingTop: spacing[3],
    paddingBottom: spacing[3],
  },
  /** Leaves room for the 44pt "⋯" on the right. */
  planName: {
    fontSize: 17,
    lineHeight: 21,
    minHeight: 36,
    paddingRight: 40,
    paddingTop: spacing[2],
  },
  /** Sign + outline share a row and wrap onto two lines when the card is too narrow. */
  cardActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing[2],
    paddingHorizontal: spacing[3],
    paddingBottom: spacing[3],
  },
  /** Natural width: the full « Livret coureur » label is never truncated. */
  cardRacebookSign: {
    alignSelf: 'center',
    flexShrink: 0,
  },
  /** Quiet plan action: takes the rest of the row, full width once wrapped. */
  cardPrimaryOutline: {
    flexGrow: 1,
    flexBasis: 110,
    minWidth: 110,
  },
  /** Plan with no Livret: its single sign spans the card. */
  cardSign: {
    flex: 1,
    minWidth: 0,
  },
  modalWrapper: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
  },
  manageSheet: {
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    backgroundColor: colors.surface.white,
    paddingHorizontal: spacing[5],
    paddingTop: spacing[2],
    paddingBottom: spacing[8],
  },
  manageActions: {
    gap: spacing[2],
    marginTop: spacing[4],
  },
  /** Sheet rows read as a list: icon and label from the left edge. */
  manageRow: {
    justifyContent: 'flex-start',
  },
  nameField: {
    marginTop: spacing[5],
  },
  saveButton: {
    marginTop: spacing[4],
  },
  deleteButton: {
    marginTop: spacing[3],
  },
  // Content-sized: with flex:1 the list squeezed the box and its action overflowed onto the next section.
  emptyState: {
    marginTop: spacing[2],
  },
});
