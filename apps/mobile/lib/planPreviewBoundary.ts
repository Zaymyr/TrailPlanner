export type PlanPreviewStation = { id?: string | null };
export type PreviewLimitReason = 'scroll' | 'press';

export type PlanPreviewBoundary = {
  departureIndex: number;
  firstSectionStartIndex: number | null;
  /** First aid station shown in clear with its products; null while it stays behind the veil. */
  clearAidStationIndex: number | null;
  /** Aid stations (system stations excluded) left behind the veil. */
  hiddenAidStationCount: number;
  ghostStationIndexes: number[];
  hasGhostContent: boolean;
};

export function getPreviewBoundaryTop(activeViewTop: number, boundaryLocalTop: number): number {
  return activeViewTop + boundaryLocalTop;
}

export function resolvePlanPreviewBoundary(
  stations: readonly PlanPreviewStation[],
  departId: string,
  { arriveeId, productsDistributed = false }: { arriveeId?: string; productsDistributed?: boolean } = {},
): PlanPreviewBoundary {
  const departureIndex = stations.findIndex((station) => station.id === departId);
  const firstSectionStartIndex = departureIndex >= 0 && stations[departureIndex + 1]
    ? departureIndex
    : null;
  const aidStationIndexes = departureIndex < 0 ? [] : stations
    .map((_, index) => index)
    .filter((index) => index > departureIndex && stations[index].id !== arriveeId);
  // Once the products are spread, the first aid station shows how it works. A course with a single one
  // keeps it hidden: nothing would be left to unlock.
  const clearAidStationIndex = productsDistributed && aidStationIndexes.length > 1 ? aidStationIndexes[0] : null;
  const ghostStationIndexes = stations
    .map((_, index) => index)
    .filter((index) => index !== departureIndex && index !== clearAidStationIndex);

  return {
    departureIndex,
    firstSectionStartIndex,
    clearAidStationIndex,
    hiddenAidStationCount: aidStationIndexes.length - (clearAidStationIndex === null ? 0 : 1),
    ghostStationIndexes,
    hasGhostContent: ghostStationIndexes.length > 0,
  };
}

type PreviewUnlockPlacementInput = {
  boundaryHeight: number;
  boundaryTopInSection: number | null;
  scrollY: number;
  sectionTop: number;
  targetCenterY: number;
  toolbarIsSticky: boolean;
};

export function resolvePreviewUnlockPlacement({
  boundaryHeight,
  boundaryTopInSection,
  scrollY,
  sectionTop,
  targetCenterY,
  toolbarIsSticky,
}: PreviewUnlockPlacementInput): 'inline' | 'sticky' {
  if (!toolbarIsSticky || boundaryTopInSection === null) return 'inline';
  const boundaryCenterInViewport = sectionTop + boundaryTopInSection + boundaryHeight / 2 - scrollY;
  return boundaryCenterInViewport <= targetCenterY ? 'sticky' : 'inline';
}

export type CenteredPreviewUnlockGeometry = {
  centerY: number;
  top: number;
  usefulBottom: number;
  usefulTop: number;
};

export function resolveCenteredPreviewUnlockGeometry(
  viewportHeight: number,
  pinnedTabsBottom: number,
  ctaHeight: number,
  margin = 12,
): CenteredPreviewUnlockGeometry {
  const safeViewportHeight = Math.max(0, viewportHeight);
  const safeCtaHeight = Math.max(0, ctaHeight);
  const usefulTop = Math.min(safeViewportHeight, Math.max(0, pinnedTabsBottom + margin));
  const usefulBottom = Math.max(usefulTop, safeViewportHeight - margin);
  const idealTop = usefulTop + (usefulBottom - usefulTop - safeCtaHeight) / 2;
  const maxTop = Math.max(0, safeViewportHeight - safeCtaHeight);
  const top = Math.min(maxTop, Math.max(0, idealTop));

  return {
    centerY: top + safeCtaHeight / 2,
    top,
    usefulBottom,
    usefulTop,
  };
}

export function getPreviewReachableContentMinHeight(
  boundaryContentTop: number | null,
  boundaryHeight: number,
  viewportHeight: number,
  targetCenterY: number,
): number | undefined {
  if (
    boundaryContentTop === null
    || !Number.isFinite(boundaryContentTop)
    || viewportHeight <= 0
    || !Number.isFinite(viewportHeight)
    || !Number.isFinite(boundaryHeight)
    || !Number.isFinite(targetCenterY)
  ) {
    return undefined;
  }
  const boundaryCenter = boundaryContentTop + Math.max(0, boundaryHeight) / 2;
  return Math.max(0, Math.ceil(boundaryCenter + viewportHeight - targetCenterY + 1));
}
