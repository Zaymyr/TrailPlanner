import { memo, useCallback, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
  type ListRenderItemInfo,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { AccordionHeader, AccordionTrail } from '../themed/AccordionHeader';
import { ChoiceChip } from '../themed/ChoiceChip';
import { SearchField } from '../themed/SearchField';
import { Text } from '../themed/Text';
import { DataText } from '../themed/DataText';
import { EmptyState } from '../themed/EmptyState';
import { IconAction } from '../themed/IconAction';
import { StatusPill } from '../themed/StatusPill';
import { TrailTabs } from '../themed/TrailTabs';
import { HeartMark } from '../themed/trail/HeartMark';
import Ionicons from '@expo/vector-icons/Ionicons';
import { mobileComponents } from '@pace-yourself/design-system';
import { Colors } from '../../constants/colors';
import { FUEL_FILTERS, FUEL_TYPE_LABELS } from './nutritionConstants';
import { NutritionCreateProductModal } from './NutritionCreateProductModal';
import { ProductDetailModal } from './ProductDetailModal';
import { PromoCornerBadge, PromoPill, showBrandPromoPrompt } from './BrandPromo';
import { RacePackCard } from './RacePackCard';
import type { RacePackController } from '../../hooks/useRacePack';
import { useBrandPromos } from '../../hooks/useBrandPromos';
import { useI18n } from '../../lib/i18n';
import type { BrandPromo } from '../../lib/brandPromos';
import type { FavoriteRow, FuelType, Product, ProductEditDraft, ProductFavoriteUsage } from './types';
import { formatProductDisplayName } from '../../lib/productDisplayName';

const verifiedProductIcon = require('../../assets/verified-product.png');

type ProductBrandGroup<T> = {
  brandLabel: string;
  items: T[];
};

type CatalogListRow =
  | {
      type: 'brand';
      key: string;
      brandLabel: string;
      count: number;
      expanded: boolean;
      hasVerifiedProduct: boolean;
      brandImageUrl: string | null;
    }
  | {
      type: 'product';
      key: string;
      product: Product;
      brandLabel?: string;
    };

const KNOWN_BRAND_PREFIXES: { match: string; label: string }[] = [
  { match: 'precision fuel & hydration', label: 'Precision Fuel & Hydration' },
  { match: 'precision fuel', label: 'Precision Fuel & Hydration' },
  { match: 'science in sport', label: 'SiS' },
  { match: 'tailwind nutrition', label: 'Tailwind' },
  { match: 'huma chia', label: 'Huma' },
  { match: '1defy', label: '1DEFY' },
  { match: '226ers', label: '226ERS' },
  { match: 'naak', label: 'NAAK' },
  { match: 'maurten', label: 'Maurten' },
  { match: 'neversecond', label: 'Neversecond' },
  { match: 'overstims', label: 'Overstims' },
  { match: 'overstim', label: 'Overstims' },
  { match: 'powerbar', label: 'Powerbar' },
  { match: 'tailwind', label: 'Tailwind' },
  { match: 'meltonic', label: 'Meltonic' },
  { match: 'mulebar', label: 'Mulebar' },
  { match: 'andros', label: 'Andros' },
  { match: 'baouw', label: 'Baouw' },
  { match: 'decat', label: 'Decathlon' },
  { match: 'decathlon', label: 'Decathlon' },
  { match: 'aptonia', label: 'Aptonia' },
  { match: 'nduranz', label: 'Nduranz' },
  { match: 'nrgy', label: 'NRGY' },
  { match: 'clif', label: 'Clif' },
  { match: 'high5', label: 'HIGH5' },
  { match: 'sis', label: 'SiS' },
  { match: 'gu', label: 'GU' },
];

const GENERIC_BRAND_TOKENS = new Set([
  'bar',
  'barre',
  'boisson',
  'capsule',
  'capsules',
  'compote',
  'concentre',
  'decathlon',
  'drink',
  'electrolyte',
  'energy',
  'food',
  'fuel',
  'gel',
  'gels',
  'iso',
  'lait',
  'mix',
  'nutrition',
  'oats',
  'other',
  'pate',
  'product',
]);

// A quantity such as "40g", "500ml" or "2x" betrays a product name stored as a brand.
// Brands that merely start with a digit (1DEFY, 226ERS, 4endurance) are real brands.
const QUANTITY_TOKEN_PATTERN = /^\d+(?:[.,]\d+)?(?:g|mg|kg|ml|cl|l|x)?$/;

function normalizeBrandSource(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function findKnownNutritionBrand(value: string) {
  const normalizedSource = normalizeBrandSource(value);

  for (const brand of KNOWN_BRAND_PREFIXES) {
    if (
      normalizedSource === brand.match.trim() ||
      normalizedSource.startsWith(`${brand.match} `) ||
      normalizedSource.includes(` ${brand.match} `) ||
      normalizedSource.endsWith(` ${brand.match}`)
    ) {
      return brand.label;
    }
  }

  return null;
}

function inferNutritionBrand(product: Pick<Product, 'name' | 'brand'>, fallbackLabel: string) {
  const explicitBrand = product.brand?.trim();
  if (explicitBrand) {
    const knownBrand = findKnownNutritionBrand(explicitBrand);
    if (knownBrand) {
      return knownBrand;
    }

    const explicitTokens = normalizeBrandSource(explicitBrand).split(/\s+/).filter(Boolean);
    const looksLikeProductName =
      explicitTokens.length > 3 ||
      explicitTokens.some(
        (token) => GENERIC_BRAND_TOKENS.has(token) || QUANTITY_TOKEN_PATTERN.test(token),
      );

    if (!looksLikeProductName) {
      return explicitBrand;
    }
  }

  const productName = product.name;
  const fromDelimiter = productName.split(' - ')[0]?.trim();
  const source = fromDelimiter || productName.trim();
  return findKnownNutritionBrand(source) ?? fallbackLabel;
}

function groupItemsByBrand<T>(
  items: T[],
  getProduct: (item: T) => Product,
  fallbackLabel: string,
): ProductBrandGroup<T>[] {
  const groups = items.reduce((map, item) => {
    const brandLabel = inferNutritionBrand(getProduct(item), fallbackLabel);
    const currentGroup = map.get(brandLabel) ?? [];
    currentGroup.push(item);
    map.set(brandLabel, currentGroup);
    return map;
  }, new Map<string, T[]>());

  const normalizedGroups = Array.from(groups.entries())
    .map(([brandLabel, groupedItems]) => ({
      brandLabel,
      items: groupedItems,
    }));
  const consolidatedOther = normalizedGroups.flatMap((group) => (
    group.items.length === 1 && !isVerifiedProduct(getProduct(group.items[0])) ? group.items : []
  ));
  const visibleGroups = normalizedGroups.filter((group) => !(
    group.items.length === 1 && !isVerifiedProduct(getProduct(group.items[0]))
  ));
  if (consolidatedOther.length > 0) {
    const existingOther = visibleGroups.find((group) => group.brandLabel === fallbackLabel);
    if (existingOther) existingOther.items.push(...consolidatedOther);
    else visibleGroups.push({ brandLabel: fallbackLabel, items: consolidatedOther });
  }

  return visibleGroups.sort((left, right) => {
    if (left.brandLabel === fallbackLabel) return 1;
    if (right.brandLabel === fallbackLabel) return -1;
    const leftVerified = left.items.some((item) => isVerifiedProduct(getProduct(item)));
    const rightVerified = right.items.some((item) => isVerifiedProduct(getProduct(item)));
    if (leftVerified !== rightVerified) return leftVerified ? -1 : 1;
    return left.brandLabel.localeCompare(right.brandLabel);
  });
}

function isVerifiedProduct(product: Product) {
  return product.is_official === true;
}

function buildCatalogRows(
  groups: ProductBrandGroup<Product>[],
  expandedBrands: Set<string>,
  forceExpanded: boolean,
): CatalogListRow[] {
  const rows: CatalogListRow[] = [];

  groups.forEach((group) => {
    const expanded = forceExpanded || expandedBrands.has(group.brandLabel);
    rows.push({
      type: 'brand',
      key: `brand-${group.brandLabel}`,
      brandLabel: group.brandLabel,
      count: group.items.length,
      expanded,
      hasVerifiedProduct: group.items.some(isVerifiedProduct),
      brandImageUrl:
        group.items.find((product) => isVerifiedProduct(product) && product.image_url)?.image_url ??
        null,
    });

    if (expanded) {
      group.items.forEach((product) => {
        rows.push({
          type: 'product',
          key: `product-${product.id}`,
          product,
        });
      });
    }
  });

  return rows;
}

type NutritionContentProps = {
  contentTopInset?: number;
  locale: 'fr' | 'en';
  isAdmin: boolean;
  favorites: FavoriteRow[];
  products: Product[];
  filteredProducts: Product[];
  favoriteIds: Set<string>;
  fuelFilter: FuelType | 'all';
  catalogSearch: string;
  userId: string | null;
  showCreateModal: boolean;
  creating: boolean;
  newName: string;
  newBrand: string;
  availableBrands: string[];
  newFuelType: FuelType;
  newCarbsG: string;
  newSodiumMg: string;
  newCaloriesKcal: string;
  newImageDraft: { uri: string; name: string } | null;
  selectedProduct: Product | null;
  selectedProductFavoriteUsage: ProductFavoriteUsage;
  savingProduct: boolean;
  deletingProduct: boolean;
  emptyCatalogTitle: string;
  emptyCatalogDescription: string;
  refreshing: boolean;
  otherBrandsLabel: string;
  verifiedLabel: string;
  onToggleFavorite: (productId: string, productOverride?: Product) => void;
  onChangeFuelFilter: (value: FuelType | 'all') => void;
  onChangeCatalogSearch: (value: string) => void;
  onChangeNewName: (value: string) => void;
  onChangeNewBrand: (value: string) => void;
  onChangeNewFuelType: (value: FuelType) => void;
  onChangeNewCarbsG: (value: string) => void;
  onChangeNewSodiumMg: (value: string) => void;
  onChangeNewCaloriesKcal: (value: string) => void;
  onPickNewImage: () => void;
  onRemoveNewImage: () => void;
  onRefresh: () => void;
  /** The list just jumped back to its top because the view changed. */
  onViewChange?: () => void;
  onScroll?: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
  onSubmitCreateProduct: () => void;
  onCancelCreateProduct: () => void;
  onOpenProductDetail: (product: Product) => void;
  onCloseProductDetail: () => void;
  onUpdateProduct: (draft: ProductEditDraft) => Promise<boolean>;
  onDeleteSelectedProduct: () => void;
  racePack: RacePackController;
  onOpenPackDistribution: () => void;
  onAnswerPackQuestion: () => void;
};

const NO_ROWS: CatalogListRow[] = [];

export const NutritionContent = memo(function NutritionContent({
  contentTopInset = 0,
  locale,
  isAdmin,
  favorites,
  products,
  filteredProducts,
  favoriteIds,
  fuelFilter,
  catalogSearch,
  userId,
  showCreateModal,
  creating,
  newName,
  newBrand,
  availableBrands,
  newFuelType,
  newCarbsG,
  newSodiumMg,
  newCaloriesKcal,
  newImageDraft,
  selectedProduct,
  selectedProductFavoriteUsage,
  savingProduct,
  deletingProduct,
  emptyCatalogTitle,
  emptyCatalogDescription,
  refreshing,
  otherBrandsLabel,
  verifiedLabel,
  onToggleFavorite,
  onChangeFuelFilter,
  onChangeCatalogSearch,
  onChangeNewName,
  onChangeNewBrand,
  onChangeNewFuelType,
  onChangeNewCarbsG,
  onChangeNewSodiumMg,
  onChangeNewCaloriesKcal,
  onPickNewImage,
  onRemoveNewImage,
  onRefresh,
  onScroll,
  onViewChange,
  onSubmitCreateProduct,
  onCancelCreateProduct,
  onOpenProductDetail,
  onCloseProductDetail,
  onUpdateProduct,
  onDeleteSelectedProduct,
  racePack,
  onOpenPackDistribution,
  onAnswerPackQuestion,
}: NutritionContentProps) {
  const copy = useI18n().t.nutrition;
  // Mounted once the products are loaded: a runner without favorites starts by choosing.
  // Two views rather than one list: a heart touched in the catalog never moves the rows below it.
  const [view, setView] = useState<'favorites' | 'catalog'>(() => (favorites.length > 0 ? 'favorites' : 'catalog'));
  const listRef = useRef<FlatList<CatalogListRow>>(null);
  const changeView = useCallback((next: 'favorites' | 'catalog') => {
    setView(next);
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
    onViewChange?.();
  }, [onViewChange]);
  const [showCatalogHint] = useState(favorites.length === 0);
  const [expandedCatalogBrands, setExpandedCatalogBrands] = useState<Set<string>>(() => new Set());
  const { findPromo } = useBrandPromos();
  const promptedPromoBrands = useRef(new Set<string>());
  // Selecting a product of a brand with a promo code proposes the code once per brand and session.
  const handleToggleFavorite = useCallback(
    (productId: string, product: Product, brandLabel: string) => {
      const adding = !favoriteIds.has(productId);
      onToggleFavorite(productId, product);
      const promo = adding ? findPromo(brandLabel) : null;
      if (promo && !promptedPromoBrands.current.has(promo.brand)) {
        promptedPromoBrands.current.add(promo.brand);
        showBrandPromoPrompt(promo);
      }
    },
    [favoriteIds, findPromo, onToggleFavorite],
  );
  const selectedProductPromo = selectedProduct
    ? findPromo(inferNutritionBrand(selectedProduct, otherBrandsLabel))
    : null;
  const flatCatalogActive = catalogSearch.trim().length > 0 || fuelFilter !== 'all';
  const favoriteGroups = useMemo(
    () => groupItemsByBrand(favorites, (favorite) => favorite.products, otherBrandsLabel),
    [favorites, otherBrandsLabel],
  );
  const catalogGroups = useMemo(
    () => groupItemsByBrand(filteredProducts, (product) => product, otherBrandsLabel),
    [filteredProducts, otherBrandsLabel],
  );
  const catalogRows = useMemo(
    () => flatCatalogActive
      ? filteredProducts.map((product) => ({
          type: 'product' as const,
          key: `product-${product.id}`,
          product,
          brandLabel: inferNutritionBrand(product, otherBrandsLabel),
        }))
      : buildCatalogRows(catalogGroups, expandedCatalogBrands, false),
    [catalogGroups, expandedCatalogBrands, filteredProducts, flatCatalogActive, otherBrandsLabel],
  );
  const canManageSelectedProduct = Boolean(
    selectedProduct &&
      (isAdmin || (!isVerifiedProduct(selectedProduct) && selectedProduct.created_by === userId)),
  );

  const toggleCatalogBrand = useCallback((brandLabel: string) => {
    setExpandedCatalogBrands((current) => {
      const next = new Set(current);
      if (next.has(brandLabel)) {
        next.delete(brandLabel);
      } else {
        next.add(brandLabel);
      }
      return next;
    });
  }, []);

  const showQuantities = useCallback(() => changeView('favorites'), [changeView]);
  // The catalogue only carries the card while the runner makes a first choice.
  const showPack = racePack.race !== null && racePack.pack?.source !== 'plan';
  const packCard = useMemo(() => (
    <RacePackCard
      controller={racePack}
      favoriteCount={favorites.length}
      onAnswer={onAnswerPackQuestion}
      onOpenDistribution={onOpenPackDistribution}
      onShowQuantities={showQuantities}
      view={view}
    />
  ), [favorites.length, onAnswerPackQuestion, onOpenPackDistribution, racePack, showQuantities, view]);

  const listHeader = useMemo(
    () => (
      <>
        <TrailTabs
          activeKey={view}
          onChange={changeView}
          stretch
          style={styles.viewTabs}
          tabs={[
            { key: 'favorites' as const, label: `${copy.favoritesTab} (${favorites.length})`, testID: 'nutrition-tab-favorites' },
            { key: 'catalog' as const, label: copy.catalogTab, testID: 'nutrition-tab-catalog' },
          ]}
        />

        {view === 'favorites' || (showCatalogHint && showPack) ? packCard : null}
        {view === 'favorites' ? (
          favoriteGroups.map((group) => (
            <View key={group.brandLabel} style={styles.brandGroup}>
              <View style={styles.brandHeader}>
                <Text style={styles.brandTitle}>
                  {group.brandLabel}
                </Text>
                {group.items.some((favorite) => isVerifiedProduct(favorite.products)) ? (
                  <StatusPill label={verifiedLabel} tone="success" />
                ) : null}
                {findPromo(group.brandLabel) ? <PromoPill promo={findPromo(group.brandLabel) as BrandPromo} /> : null}
                <View style={styles.brandHeaderActions}>
                  <StatusPill label={String(group.items.length)} />
                </View>
              </View>

              <View style={styles.brandItems}>
                {group.items.map((favorite) => (
                  <ProductCard
                    key={favorite.product_id}
                    isFavorite
                    isOwnedByUser={favorite.products.created_by === userId}
                    onPress={() => onOpenProductDetail(favorite.products)}
                    onToggleFavorite={() => onToggleFavorite(favorite.product_id)}
                    product={favorite.products}
                    promo={findPromo(group.brandLabel)}
                  />
                ))}
              </View>
            </View>
          ))
        ) : (
          <>
            {showCatalogHint && !showPack ? <Text style={styles.catalogHint}>{copy.favoritesEmpty}</Text> : null}
            <SearchField
              containerStyle={styles.catalogSearchField}
              onChangeText={onChangeCatalogSearch}
              placeholder={copy.searchLabel}
              value={catalogSearch}
            />

            <View style={styles.filterBar}>
              <ScrollView
                contentContainerStyle={styles.filterContent}
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.filterScroll}
              >
                {FUEL_FILTERS.map((type) => (
                  <ChoiceChip
                    key={type}
                    label={FUEL_TYPE_LABELS[type]}
                    onPress={() => onChangeFuelFilter(type)}
                    selected={fuelFilter === type}
                    variant="pill"
                  />
                ))}
              </ScrollView>
            </View>
          </>
        )}
      </>
    ),
    [
      catalogSearch,
      changeView,
      copy,
      favoriteGroups,
      favorites.length,
      findPromo,
      fuelFilter,
      onChangeCatalogSearch,
      onChangeFuelFilter,
      onOpenProductDetail,
      onToggleFavorite,
      packCard,
      showCatalogHint,
      showPack,
      userId,
      view,
      verifiedLabel,
    ],
  );

  const renderCatalogRow = useCallback(
    ({ item }: ListRenderItemInfo<CatalogListRow>) => {
      if (item.type === 'brand') {
        return (
          <AccordionHeader
            accessibilityHint={
              flatCatalogActive
                ? undefined
                : item.expanded
                  ? 'Replier cette marque'
                  : 'Afficher les produits de cette marque'
            }
            accessibilityLabel={`${item.brandLabel}, ${item.count} produits`}
            count={item.count}
            disabled={flatCatalogActive}
            expanded={item.expanded}
            onToggle={() => toggleCatalogBrand(item.brandLabel)}
            style={styles.brandHeaderButton}
            title={item.brandLabel}
            trailing={
              item.hasVerifiedProduct || item.brandImageUrl || findPromo(item.brandLabel) ? (
                <View style={styles.brandHeaderActions}>
                  {findPromo(item.brandLabel) ? <PromoPill promo={findPromo(item.brandLabel) as BrandPromo} /> : null}
                  {item.hasVerifiedProduct ? <StatusPill label={verifiedLabel} style={styles.verifiedPill} tone="success" /> : null}
                  {item.brandImageUrl ? (
                    <Image source={{ uri: item.brandImageUrl }} style={styles.brandImage} />
                  ) : null}
                </View>
              ) : null
            }
          />
        );
      }

      const card = (
        <ProductCard
          isFavorite={favoriteIds.has(item.product.id)}
          isOwnedByUser={item.product.created_by === userId}
          onPress={() => onOpenProductDetail(item.product)}
          onToggleFavorite={() => handleToggleFavorite(item.product.id, item.product, item.brandLabel ?? inferNutritionBrand(item.product, otherBrandsLabel))}
          product={item.product}
          brandLabel={item.brandLabel}
          promo={findPromo(item.brandLabel ?? inferNutritionBrand(item.product, otherBrandsLabel))}
        />
      );
      // Grouped catalogue: products hang from the brand's open trail.
      return flatCatalogActive ? card : <AccordionTrail>{card}</AccordionTrail>;
    },
    [
      flatCatalogActive,
      favoriteIds,
      findPromo,
      handleToggleFavorite,
      onOpenProductDetail,
      otherBrandsLabel,
      toggleCatalogBrand,
      userId,
      verifiedLabel,
    ],
  );

  return (
    <View style={styles.container}>
      <FlatList
        ref={listRef}
        contentContainerStyle={[styles.content, { paddingTop: contentTopInset + 16 }]}
        contentInsetAdjustmentBehavior="never"
        data={view === 'catalog' ? catalogRows : NO_ROWS}
        extraData={favoriteIds}
        initialNumToRender={18}
        keyboardShouldPersistTaps="handled"
        keyExtractor={(item) => item.key}
        refreshControl={
          <RefreshControl
            onRefresh={onRefresh}
            progressViewOffset={contentTopInset}
            refreshing={refreshing}
            tintColor={Colors.brandPrimary}
          />
        }
        ListEmptyComponent={
          view === 'catalog' ? (
            <EmptyState
              description={emptyCatalogDescription}
              icon={<Ionicons color={Colors.brandPrimary} name="nutrition-outline" size={32} />}
              style={styles.emptyCategory}
              title={emptyCatalogTitle}
            />
          ) : favorites.length === 0 ? (
            <EmptyState
              actionLabel={copy.chooseProducts}
              description={copy.favoritesEmpty}
              icon={<Ionicons color={Colors.brandPrimary} name="heart-outline" size={32} />}
              onActionPress={() => changeView('catalog')}
              title={copy.favoritesEmptyTitle}
            />
          ) : null
        }
        ListHeaderComponent={listHeader}
        maxToRenderPerBatch={14}
        removeClippedSubviews
        renderItem={renderCatalogRow}
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        style={styles.list}
        updateCellsBatchingPeriod={32}
        windowSize={7}
      />

      <NutritionCreateProductModal
        caloriesKcal={newCaloriesKcal}
        brand={newBrand}
        brandOptions={availableBrands}
        carbsG={newCarbsG}
        creating={creating}
        fuelType={newFuelType}
        imageName={newImageDraft?.name ?? null}
        imagePreviewUri={newImageDraft?.uri ?? null}
        name={newName}
        onCancel={onCancelCreateProduct}
        onChangeCaloriesKcal={onChangeNewCaloriesKcal}
        onChangeBrand={onChangeNewBrand}
        onChangeCarbsG={onChangeNewCarbsG}
        onChangeName={onChangeNewName}
        onChangeSodiumMg={onChangeNewSodiumMg}
        onPickImage={onPickNewImage}
        onRemoveImage={onRemoveNewImage}
        onSelectFuelType={onChangeNewFuelType}
        onSubmit={onSubmitCreateProduct}
        sodiumMg={newSodiumMg}
        visible={showCreateModal}
      />

      <ProductDetailModal
        canManage={canManageSelectedProduct}
        deleting={deletingProduct}
        isFavorite={selectedProduct ? favoriteIds.has(selectedProduct.id) : false}
        favoriteUsage={
          isAdmin && selectedProductFavoriteUsage.productId === selectedProduct?.id
            ? selectedProductFavoriteUsage
            : null
        }
        onClose={onCloseProductDetail}
        onDelete={onDeleteSelectedProduct}
        onSave={onUpdateProduct}
        onToggleFavorite={() => {
          if (selectedProduct) {
            onToggleFavorite(selectedProduct.id, selectedProduct);
          }
        }}
        product={selectedProduct}
        promo={selectedProductPromo}
        saving={savingProduct}
        visible={selectedProduct !== null}
      />
    </View>
  );
});

function ProductCard({
  product,
  isFavorite,
  isOwnedByUser,
  onPress,
  onToggleFavorite,
  brandLabel,
  promo,
}: {
  product: Product;
  isFavorite: boolean;
  isOwnedByUser: boolean;
  onPress: () => void;
  onToggleFavorite: () => void;
  brandLabel?: string;
  promo?: BrandPromo | null;
}) {
  const isVerified = isVerifiedProduct(product);
  const nutritionStats = [
    product.carbs_g != null ? `${product.carbs_g}g glucides` : null,
    product.sodium_mg != null ? `${product.sodium_mg}mg sodium` : null,
    product.calories_kcal != null ? `${product.calories_kcal} kcal` : null,
  ].filter((value): value is string => value !== null);

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={onPress}
      style={styles.productCard}
    >
      <View style={styles.productMedia}>
        {product.image_url ? (
          <Image source={{ uri: product.image_url }} style={styles.productImage} />
        ) : (
          <View style={styles.productImagePlaceholder}>
            <Ionicons color={Colors.textMuted} name="image-outline" size={18} />
          </View>
        )}
        {isVerified ? (
          <View style={styles.verifiedIconBadge}>
            <Image source={verifiedProductIcon} style={styles.verifiedIconImage} />
          </View>
        ) : null}
        {promo ? <PromoCornerBadge style={styles.promoCornerBadge} /> : null}
      </View>
      <View style={styles.productInfo}>
        <View style={styles.productNameRow}>
          <Text numberOfLines={2} style={styles.productName}>
            {formatProductDisplayName(product.name)}
          </Text>
        </View>
        <Text style={styles.productType}>
          {brandLabel ? `${brandLabel} · ` : ''}
          {FUEL_TYPE_LABELS[product.fuel_type] ?? product.fuel_type}
          {isOwnedByUser ? <Text style={styles.myProductTag}> · Mon produit</Text> : null}
        </Text>
        {nutritionStats.length > 0 ? (
          <DataText numberOfLines={1} style={styles.statText}>
            {nutritionStats.join(' · ')}
          </DataText>
        ) : null}
      </View>

      <IconAction
        accessibilityLabel={`${isFavorite ? 'Retirer' : 'Ajouter'} ${product.name} ${isFavorite ? 'des' : 'aux'} favoris`}
        accessibilityState={{ selected: isFavorite }}
        icon={<HeartMark filled={isFavorite} size={22} />}
        onPress={(event) => {
          event.stopPropagation();
          onToggleFavorite();
        }}
        style={styles.favButton}
        tone="brand"
      />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  list: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    padding: 16,
    paddingBottom: 120,
  },
  limitBanner: {
    backgroundColor: Colors.surfaceSecondary,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  limitBannerText: {
    color: Colors.textSecondary,
    fontSize: 13,
    textAlign: 'center',
  },
  emptyCategory: {
    paddingVertical: 48,
  },
  viewTabs: {
    marginBottom: 16,
  },
  catalogHint: {
    color: Colors.textSecondary,
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 12,
  },
  catalogSearchField: {
    marginBottom: 12,
  },
  filterBar: {
    minHeight: 40,
    marginBottom: 12,
    zIndex: 1,
  },
  filterScroll: {
    flexGrow: 0,
  },
  filterContent: {
    alignItems: 'center',
    gap: 8,
    minHeight: 40,
    paddingRight: 8,
  },
  brandGroup: {
    marginBottom: 14,
  },
  brandHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
    marginBottom: 8,
  },
  brandHeaderButton: {
    marginBottom: 4,
  },
  brandHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  // The wristband is alignSelf:flex-start by default: without this it rode at the top next to a 40pt thumbnail.
  verifiedPill: {
    alignSelf: 'center',
  },
  brandImage: {
    width: 40,
    height: 40,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: Colors.brandBorder,
    backgroundColor: Colors.surfaceSecondary,
    resizeMode: 'contain',
  },
  brandTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  brandItems: {
    gap: 0,
  },
  productCard: {
    position: 'relative',
    backgroundColor: Colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    minHeight: 64,
    padding: 10,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  productMedia: {
    position: 'relative',
    marginRight: 12,
  },
  productImage: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: Colors.surfaceSecondary,
  },
  productImagePlaceholder: {
    width: 44,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surfaceSecondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  productInfo: {
    flex: 1,
    minWidth: 0,
    marginRight: 48,
  },
  productNameRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 2,
  },
  productName: {
    flexShrink: 1,
    fontSize: 15,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  verifiedIconBadge: {
    position: 'absolute',
    top: -5,
    right: -5,
    width: 24,
    height: 24,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 2,
  },
  promoCornerBadge: {
    position: 'absolute',
    top: -5,
    left: -5,
  },
  verifiedIconImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'contain',
  },
  productType: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 4,
  },
  myProductTag: {
    color: Colors.brandPrimary,
    textTransform: 'none',
    letterSpacing: 0,
  },
  statText: {
    fontSize: 11,
    color: Colors.textSecondary,
  },
  favButton: {
    position: 'absolute',
    right: 8,
    top: 8,
  },
});
