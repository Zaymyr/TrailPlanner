import { useCallback, useRef, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ErrorState } from '../../components/themed/ErrorState';
import { IconAction } from '../../components/themed/IconAction';
import { LoadingState } from '../../components/themed/LoadingState';
import { NutritionContent } from '../../components/nutrition/NutritionContent';
import { RootScreenActionMenu } from '../../components/navigation/RootScreenActionMenu';
import {
  ROOT_HEADER_EXPANDED_BODY_HEIGHT,
  RootCollapsibleHeader,
} from '../../components/navigation/RootCollapsibleHeader';
import { Colors } from '../../constants/colors';
import { useNutritionScreen } from '../../hooks/useNutritionScreen';
import { useRacePack } from '../../hooks/useRacePack';
import { useQuickReturnHeader } from '../../hooks/useQuickReturnHeader';
import { captureAnalyticsEvent } from '../../lib/posthog';
import { useI18n } from '../../lib/i18n';
import { OnboardingGuideCard } from '../../components/onboarding/OnboardingGuideCard';
import {
  loadOnboardingProgress,
  saveOnboardingProgress,
  skipOnboardingKind,
} from '../../lib/onboardingStatus';

export default function NutritionScreen() {
  const router = useRouter();
  const { from, onboarding } = useLocalSearchParams<{ from?: 'plan'; onboarding?: 'plan' }>();
  const [onboardingBusy, setOnboardingBusy] = useState(false);
  const insets = useSafeAreaInsets();
  const scrollY = useRef(new Animated.Value(0)).current;
  const { locale } = useI18n();
  // The header stays put during the guided plan onboarding (its help menu is the guide's anchor).
  const quickReturn = useQuickReturnHeader({
    scrollY,
    threshold: ROOT_HEADER_EXPANDED_BODY_HEIGHT,
    enabled: onboarding !== 'plan',
  });
  // A shorter view clamps the list without a scroll event on Android: reset the header with it.
  const { reveal } = quickReturn;
  const handleViewChange = useCallback(() => {
    reveal();
    scrollY.setValue(0);
  }, [reveal, scrollY]);
  const {
    t,
    loading,
    refreshing,
    error,
    userId,
    isAdmin,
    favorites,
    products,
    favoriteIds,
    fuelFilter,
    catalogSearch,
    showCreateModal,
    selectedProduct,
    selectedProductFavoriteUsage,
    savingProduct,
    deletingProduct,
    creating,
    newName,
    newBrand,
    newFuelType,
    newCarbsG,
    newSodiumMg,
    newCaloriesKcal,
    newImageDraft,
    filteredProducts,
    availableBrands,
    handleRetry,
    handleRefresh,
    toggleFavorite,
    setFuelFilter,
    setCatalogSearch,
    setShowCreateModal,
    setNewName,
    setNewBrand,
    setNewFuelType,
    setNewCarbsG,
    setNewSodiumMg,
    setNewCaloriesKcal,
    pickNewImage,
    clearNewImage,
    handleCreateProduct,
    handleCancelCreateProduct,
    openProductDetail,
    closeProductDetail,
    handleUpdateSelectedProduct,
    handleDeleteSelectedProduct,
  } = useNutritionScreen();
  // Only on the tab itself: opened from a plan or the onboarding, this screen serves that plan.
  const racePack = useRacePack({ enabled: !from && !onboarding && userId !== null, products, favorites });
  const packRace = racePack.race;
  const packSource = racePack.pack?.source ?? null;
  const handleOpenPackDistribution = useCallback(() => {
    if (!packRace) return;
    captureAnalyticsEvent('race pack opened', { source: packSource, has_plan: packRace.planId !== null, race_id: packRace.raceId });
    if (packRace.planId) router.push(`/(app)/plan/${packRace.planId}/edit?distribute=1`);
    else if (packRace.raceId) router.push(`/(app)/plan/new?catalogRaceId=${packRace.raceId}&distribute=1`);
  }, [packRace, packSource, router]);
  const handleAnswerPackQuestion = useCallback(() => {
    if (!packRace?.missing) return;
    router.navigate({
      pathname: '/(app)/plans',
      params: packRace.missing === 'pace' ? { ask: 'estimate' } : { ask: 'distance', askKey: packRace.key },
    });
  }, [packRace, router]);
  // A root tab with its help menu, except as a detour from the plan workspace,
  // where the root bar is hidden and a back action returns to the plan.
  const rootHelpAction = from === 'plan' ? (
    <IconAction
      accessibilityLabel={t.common.back}
      onPress={() => (router.canGoBack() ? router.back() : router.replace('/(app)/plans'))}
      style={styles.backButton}
      testID="nutrition-back"
      tone="onBrand"
      variant="back"
    />
  ) : (
    <RootScreenActionMenu
      contextLabel={t.nutrition.title}
      help={{
        type: 'message',
        title: t.rootActionMenu.nutritionHelpTitle,
        body: t.rootActionMenu.nutritionHelpBody,
      }}
      topInset={insets.top}
    />
  );

  async function continuePlanOnboarding() {
    setOnboardingBusy(true);
    try {
      const progress = await loadOnboardingProgress();
      if (!progress?.selectedRaceId) throw new Error('Missing onboarding race');
      await saveOnboardingProgress({
        kind: 'plan',
        stage: 'plan',
        selectedRaceId: progress.selectedRaceId,
      });
      router.replace(
        `/(app)/plan/new?catalogRaceId=${progress.selectedRaceId}&onboarding=plan`,
      );
    } catch (caught) {
      console.error('Unable to continue plan onboarding:', caught);
      setOnboardingBusy(false);
    }
  }

  async function skipPlanOnboarding() {
    setOnboardingBusy(true);
    try {
      await skipOnboardingKind('plan', 'nutrition');
      // Leave the guided step for "Ma saison", where the plans live.
      router.replace('/(app)/plans');
    } finally {
      setOnboardingBusy(false);
    }
  }

  if (loading) {
    return (
      <View style={styles.screen}>
        <LoadingState
          label={t.common.loading}
          style={[styles.screen, { paddingTop: insets.top + ROOT_HEADER_EXPANDED_BODY_HEIGHT }]}
        />
        <RootCollapsibleHeader
          helpAction={rootHelpAction}
          icon="nutrition-outline"
          scrollY={scrollY}
          title={t.nutrition.title}
          topInset={insets.top}
        />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.screen}>
        <ErrorState
          title={t.nutrition.loadError}
          retryLabel={t.common.retry}
          onRetry={handleRetry}
          style={[styles.screen, { paddingTop: insets.top + ROOT_HEADER_EXPANDED_BODY_HEIGHT }]}
        />
        <RootCollapsibleHeader
          helpAction={rootHelpAction}
          icon="nutrition-outline"
          scrollY={scrollY}
          title={t.nutrition.title}
          topInset={insets.top}
        />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <NutritionContent
        contentTopInset={insets.top + ROOT_HEADER_EXPANDED_BODY_HEIGHT}
        locale={locale}
        catalogSearch={catalogSearch}
        creating={creating}
        deletingProduct={deletingProduct}
        emptyCatalogDescription={t.nutrition.emptyCatalogDescription}
        emptyCatalogTitle={t.nutrition.emptyCatalogTitle}
        favoriteIds={favoriteIds}
        refreshing={refreshing}
        favorites={favorites}
        filteredProducts={filteredProducts}
        fuelFilter={fuelFilter}
        isAdmin={isAdmin}
        otherBrandsLabel={t.nutrition.otherBrandsLabel}
        verifiedLabel={t.nutrition.verifiedLabel}
        newCaloriesKcal={newCaloriesKcal}
        newBrand={newBrand}
        availableBrands={availableBrands}
        newCarbsG={newCarbsG}
        newFuelType={newFuelType}
        newImageDraft={newImageDraft}
        newName={newName}
        newSodiumMg={newSodiumMg}
        onCancelCreateProduct={handleCancelCreateProduct}
        onChangeCatalogSearch={setCatalogSearch}
        onChangeFuelFilter={setFuelFilter}
        onChangeNewCaloriesKcal={setNewCaloriesKcal}
        onChangeNewBrand={setNewBrand}
        onChangeNewCarbsG={setNewCarbsG}
        onChangeNewFuelType={setNewFuelType}
        onChangeNewName={setNewName}
        onChangeNewSodiumMg={setNewSodiumMg}
        onPickNewImage={() => void pickNewImage()}
        onRemoveNewImage={clearNewImage}
        onRefresh={handleRefresh}
        onScroll={quickReturn.onScroll}
        onViewChange={handleViewChange}
        onCloseProductDetail={closeProductDetail}
        racePack={racePack}
        onOpenPackDistribution={handleOpenPackDistribution}
        onAnswerPackQuestion={handleAnswerPackQuestion}
        onDeleteSelectedProduct={handleDeleteSelectedProduct}
        onOpenProductDetail={openProductDetail}
        onSubmitCreateProduct={() => void handleCreateProduct()}
        onToggleFavorite={(productId, productOverride) => void toggleFavorite(productId, productOverride)}
        onUpdateProduct={handleUpdateSelectedProduct}
        products={products}
        savingProduct={savingProduct}
        selectedProduct={selectedProduct}
        selectedProductFavoriteUsage={selectedProductFavoriteUsage}
        showCreateModal={showCreateModal}
        userId={userId}
      />

      <RootCollapsibleHeader
        action={{
          accessibilityLabel: locale === 'fr' ? 'Nouveau produit' : 'New product',
          icon: 'add',
          onPress: () => setShowCreateModal(true),
        }}
        helpAction={rootHelpAction}
        hideProgress={quickReturn.hideProgress}
        icon="nutrition-outline"
        scrollY={scrollY}
        title={t.nutrition.title}
        topInset={insets.top}
      />

      {onboarding === 'plan' ? (
        <OnboardingGuideCard
          title={t.onboarding.tours.productsTitle}
          body={t.onboarding.tours.productsBody}
          actionLabel={t.onboarding.tours.continueToPlan}
          actionKind="navigate"
          onAction={() => void continuePlanOnboarding()}
          skipLabel={t.onboarding.tours.skip}
          onSkip={() => void skipPlanOnboarding()}
          busy={onboardingBusy}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  // The blade tip reaches into the header gutter so its body lines up with the title.
  backButton: { marginLeft: -6, marginTop: 1 },
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
});
