import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import type { CustomerInfo, PurchasesOffering, PurchasesPackage } from 'react-native-purchases';
import { supabase } from '../lib/supabase';
import {
  addRevenueCatCustomerInfoListener,
  canUseRevenueCat,
  getRevenueCatCurrentOffering,
  getRevenueCatCourseProduct,
  getRevenueCatCustomerInfo,
  getRevenueCatPremiumEntitlement,
  hasRevenueCatPremiumEntitlement,
  isRevenueCatPurchaseCancelled,
  isRevenueCatPurchaseUnavailable,
  pickRevenueCatPrimaryPackage,
  purchaseRevenueCatPackage,
  purchaseRevenueCatCourse,
  restoreRevenueCatPurchases,
} from '../lib/revenueCat';
import { getCurrentRevenueCatProviderHint, syncRevenueCatSubscriptionToServer } from '../lib/revenueCatSync';
import { emitPremiumStatusChange } from '../lib/premiumEvents';
import { captureAnalyticsEvent } from '../lib/posthog';
import { WEB_API_BASE_URL } from '../lib/webApi';
import { isAnonymousSession } from '../lib/appSession';
import {
  REVENUECAT_PAYMENT_PENDING_CODE,
  REVENUECAT_PRODUCT_ALREADY_PURCHASED_CODE,
  resolveAuthorizationRefusal,
  type PremiumPurchaseStatus,
} from '../lib/premiumPurchaseFlow';

type PurchasePlacement = 'feature_gate' | 'profile';

type PurchaseResult = { status: PremiumPurchaseStatus };

type RestoreResult = 'restored' | 'cancelled' | 'unavailable';
export type CoursePriceStatus = 'loading' | 'available' | 'unavailable';
export type CoursePriceFailureReason = 'revenuecat_unavailable' | 'missing_user' | 'product_missing' | 'network_error' | null;

function getBillingStore() {
  if (Platform.OS === 'ios') return 'app_store';
  if (Platform.OS === 'android') return 'play_store';
  return Platform.OS;
}

type BillingState = {
  isAvailable: boolean;
  isLoading: boolean;
  isPurchasing: boolean;
  isRestoring: boolean;
  customerInfo: CustomerInfo | null;
  offering: PurchasesOffering | null;
  currentPackage: PurchasesPackage | null;
  managementUrl: string | null;
  isPremium: boolean;
  coursePriceString: string | null;
  coursePriceStatus: CoursePriceStatus;
  coursePriceFailureReason: CoursePriceFailureReason;
};

const DEFAULT_STATE: BillingState = {
  isAvailable: canUseRevenueCat(),
  isLoading: canUseRevenueCat(),
  isPurchasing: false,
  isRestoring: false,
  customerInfo: null,
  offering: null,
  currentPackage: null,
  managementUrl: null,
  isPremium: false,
  coursePriceString: null,
  coursePriceStatus: canUseRevenueCat() ? 'loading' : 'unavailable',
  coursePriceFailureReason: canUseRevenueCat() ? null : 'revenuecat_unavailable',
};

export function useRevenueCatBilling() {
  const [state, setState] = useState<BillingState>(DEFAULT_STATE);

  async function loadBillingSnapshot(userId: string) {
    const [customerInfo, offering, courseProductResult] = await Promise.all([
      getRevenueCatCustomerInfo(userId).catch((error) => {
        console.warn('Unable to load RevenueCat customer info.', error);
        return null;
      }),
      getRevenueCatCurrentOffering(userId).catch((error) => {
        console.warn('Unable to load RevenueCat offering.', error);
        return null;
      }),
      getRevenueCatCourseProduct(userId)
        .then((product) => ({ product, reason: product ? null : 'product_missing' as const }))
        .catch(() => ({ product: null, reason: 'network_error' as const })),
    ]);

    return {
      customerInfo,
      offering,
      currentPackage: pickRevenueCatPrimaryPackage(offering),
      coursePriceString: courseProductResult.product?.priceString ?? null,
      coursePriceStatus: courseProductResult.product ? 'available' as const : 'unavailable' as const,
      coursePriceFailureReason: courseProductResult.reason,
    };
  }

  async function syncRevenueCatStateToServer(customerInfo: CustomerInfo | null | undefined) {
    if (!customerInfo) return;

    if (hasRevenueCatPremiumEntitlement(customerInfo)) {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      await syncRevenueCatSubscriptionToServer(session?.access_token ?? null, getCurrentRevenueCatProviderHint());
    }

    emitPremiumStatusChange({ customerInfo });
  }

  useEffect(() => {
    let cancelled = false;
    let removeCustomerInfoListener: (() => void) | null = null;

    async function refresh() {
      if (!canUseRevenueCat()) {
        if (!cancelled) {
          setState((current) => ({
            ...current,
            isAvailable: false,
            isLoading: false,
            offering: null,
            currentPackage: null,
            managementUrl: null,
            isPremium: false,
            customerInfo: null,
            coursePriceString: null,
            coursePriceStatus: 'unavailable',
            coursePriceFailureReason: 'revenuecat_unavailable',
          }));
        }
        return;
      }

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        if (!cancelled) {
          setState((current) => ({
            ...current,
            isAvailable: true,
            isLoading: false,
            offering: null,
            currentPackage: null,
            managementUrl: null,
            isPremium: false,
            customerInfo: null,
            coursePriceString: null,
            coursePriceStatus: 'unavailable',
            coursePriceFailureReason: 'missing_user',
          }));
        }
        return;
      }

      const { customerInfo, offering, currentPackage, coursePriceString, coursePriceStatus, coursePriceFailureReason } = await loadBillingSnapshot(user.id);

      if (cancelled) return;

      await syncRevenueCatStateToServer(customerInfo);

      setState((current) => ({
        ...current,
        isAvailable: true,
        isLoading: false,
        customerInfo,
        offering,
        currentPackage,
        managementUrl: customerInfo?.managementURL ?? null,
        isPremium: hasRevenueCatPremiumEntitlement(customerInfo),
        coursePriceString,
        coursePriceStatus,
        coursePriceFailureReason,
      }));

      removeCustomerInfoListener?.();
      removeCustomerInfoListener =
        (await addRevenueCatCustomerInfoListener(user.id, (nextCustomerInfo) => {
          if (cancelled) return;

          void syncRevenueCatStateToServer(nextCustomerInfo);

          setState((current) => ({
            ...current,
            customerInfo: nextCustomerInfo,
            managementUrl: nextCustomerInfo.managementURL ?? null,
            isPremium: hasRevenueCatPremiumEntitlement(nextCustomerInfo),
          }));
        })) ?? null;
    }

    void refresh();

    return () => {
      cancelled = true;
      removeCustomerInfoListener?.();
    };
  }, []);

  async function refresh() {
    setState((current) => ({
      ...current,
      isLoading: current.isAvailable,
      coursePriceStatus: current.isAvailable ? 'loading' : 'unavailable',
      coursePriceFailureReason: current.isAvailable ? null : 'revenuecat_unavailable',
    }));

    if (!canUseRevenueCat()) {
      setState((current) => ({ ...current, isAvailable: false, isLoading: false, coursePriceString: null, coursePriceStatus: 'unavailable', coursePriceFailureReason: 'revenuecat_unavailable' }));
      return;
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setState((current) => ({
        ...current,
        isLoading: false,
        customerInfo: null,
        offering: null,
        currentPackage: null,
        managementUrl: null,
        isPremium: false,
        coursePriceString: null,
        coursePriceStatus: 'unavailable',
        coursePriceFailureReason: 'missing_user',
      }));
      return;
    }

    const { customerInfo, offering, currentPackage, coursePriceString, coursePriceStatus, coursePriceFailureReason } = await loadBillingSnapshot(user.id);

    await syncRevenueCatStateToServer(customerInfo);

    setState((current) => ({
      ...current,
      isAvailable: true,
      isLoading: false,
      customerInfo,
      offering,
      currentPackage,
      managementUrl: customerInfo?.managementURL ?? null,
      isPremium: hasRevenueCatPremiumEntitlement(customerInfo),
      coursePriceString,
      coursePriceStatus,
      coursePriceFailureReason,
    }));
  }

  async function purchase(placement: PurchasePlacement): Promise<PurchaseResult> {
    const baseAnalyticsProperties = {
      billing_provider: 'revenuecat',
      placement,
      store: getBillingStore(),
    };

    const {
      data: { session },
    } = await supabase.auth.getSession();

    // A guest cannot buy: the server refuses anonymous sessions. Ask for the account first, before any API call.
    if (isAnonymousSession(session)) {
      captureAnalyticsEvent('premium checkout account required', { placement });
      return { status: 'account_required' };
    }

    captureAnalyticsEvent('premium checkout started', {
      ...baseAnalyticsProperties,
      package_id: state.currentPackage?.identifier,
      product_id: state.currentPackage?.product.identifier,
    });

    if (!canUseRevenueCat()) {
      captureAnalyticsEvent('premium checkout unavailable', {
        ...baseAnalyticsProperties,
        reason: 'revenuecat_unavailable',
      });
      return { status: 'unavailable' };
    }

    const user = session?.user;
    if (!session || !user) {
      captureAnalyticsEvent('premium checkout unavailable', {
        ...baseAnalyticsProperties,
        reason: 'missing_user',
      });
      return { status: 'unavailable' };
    }

    setState((current) => ({ ...current, isPurchasing: true }));

    try {
      let selectedPackage = state.currentPackage;
      let currentCustomerInfo = state.customerInfo;

      if (!selectedPackage) {
        const refreshedSnapshot = await loadBillingSnapshot(user.id);
        selectedPackage = refreshedSnapshot.currentPackage;
        currentCustomerInfo = refreshedSnapshot.customerInfo;

        setState((current) => ({
          ...current,
          customerInfo: refreshedSnapshot.customerInfo,
          offering: refreshedSnapshot.offering,
          currentPackage: refreshedSnapshot.currentPackage,
          managementUrl: refreshedSnapshot.customerInfo?.managementURL ?? current.managementUrl,
          isPremium: hasRevenueCatPremiumEntitlement(refreshedSnapshot.customerInfo),
          coursePriceString: refreshedSnapshot.coursePriceString,
          coursePriceStatus: refreshedSnapshot.coursePriceStatus,
          coursePriceFailureReason: refreshedSnapshot.coursePriceFailureReason,
        }));
      }

      if (!selectedPackage) {
        setState((current) => ({
          ...current,
          isPurchasing: false,
          managementUrl: currentCustomerInfo?.managementURL ?? current.managementUrl,
        }));
        captureAnalyticsEvent('premium checkout unavailable', {
          ...baseAnalyticsProperties,
          reason: 'missing_package',
        });
        return { status: 'unavailable' };
      }

      const provider = Platform.OS === 'ios' ? 'apple' : 'google';
      const authorization = await fetch(`${WEB_API_BASE_URL}/api/runner/purchase-authorization?provider=${provider}`, {
        headers: { Authorization: `Bearer ${session.access_token}` },
      }).catch(() => null);
      const authorizationPayload = authorization?.ok
        ? await authorization.json().catch(() => null) as { allowed?: boolean; productId?: string } | null
        : null;
      const configuredAnnual = authorizationPayload?.allowed === true
        && authorizationPayload.productId === selectedPackage.product.identifier
        && selectedPackage.product.currencyCode?.toUpperCase() === 'EUR'
        && Math.abs(selectedPackage.product.price - 29.99) < 0.001;
      if (resolveAuthorizationRefusal({ status: authorization?.status, isAnonymous: isAnonymousSession(session) }) === 'account_required') {
        setState((current) => ({ ...current, isPurchasing: false }));
        captureAnalyticsEvent('premium checkout account required', { placement });
        return { status: 'account_required' };
      }
      if (!configuredAnnual) {
        setState((current) => ({ ...current, isPurchasing: false }));
        captureAnalyticsEvent('premium checkout unavailable', { ...baseAnalyticsProperties, reason: 'purchase_not_authorized' });
        return { status: 'unavailable' };
      }

      const result = await purchaseRevenueCatPackage(user.id, selectedPackage);
      const customerInfo = result?.customerInfo ?? null;

      await syncRevenueCatStateToServer(customerInfo);

      setState((current) => ({
        ...current,
        isPurchasing: false,
        customerInfo,
        managementUrl: customerInfo?.managementURL ?? current.managementUrl,
        isPremium: hasRevenueCatPremiumEntitlement(customerInfo) || current.isPremium,
      }));

      if (!result) {
        captureAnalyticsEvent('premium checkout unavailable', {
          ...baseAnalyticsProperties,
          package_id: selectedPackage.identifier,
          product_id: selectedPackage.product.identifier,
          reason: 'empty_purchase_result',
        });
        return { status: 'unavailable' };
      }

      const premiumEntitlement = getRevenueCatPremiumEntitlement(customerInfo);
      if (
        !premiumEntitlement?.isActive ||
        premiumEntitlement.productIdentifier !== result.productIdentifier
      ) {
        captureAnalyticsEvent('premium purchase unverified', {
          ...baseAnalyticsProperties,
          entitlement_product_id: premiumEntitlement?.productIdentifier,
          package_id: selectedPackage.identifier,
          product_id: result.productIdentifier,
          reason: premiumEntitlement?.isActive
            ? 'entitlement_product_mismatch'
            : 'inactive_premium_entitlement',
        });
        return { status: 'unverified' };
      }

      captureAnalyticsEvent('premium purchase verified', {
        ...baseAnalyticsProperties,
        entitlement_id: premiumEntitlement.identifier,
        environment: premiumEntitlement.isSandbox ? 'sandbox' : 'production',
        expiration_date: premiumEntitlement.expirationDate,
        ownership_type: premiumEntitlement.ownershipType,
        package_id: selectedPackage.identifier,
        period_type: premiumEntitlement.periodType,
        product_id: result.productIdentifier,
        purchase_date: result.transaction.purchaseDate,
        revenuecat_store: premiumEntitlement.store,
        transaction_id: result.transaction.transactionIdentifier,
        verification_source: 'revenuecat_customer_info',
      });

      return { status: 'purchased' };
    } catch (error) {
      setState((current) => ({ ...current, isPurchasing: false }));

      if (isRevenueCatPurchaseCancelled(error)) {
        captureAnalyticsEvent('premium checkout cancelled', baseAnalyticsProperties);
        return { status: 'cancelled' };
      }

      const purchaseErrorCode = String((error as { code?: unknown } | null)?.code ?? '');
      if (purchaseErrorCode === REVENUECAT_PAYMENT_PENDING_CODE) {
        captureAnalyticsEvent('premium checkout pending', baseAnalyticsProperties);
        return { status: 'pending' };
      }

      if (purchaseErrorCode === REVENUECAT_PRODUCT_ALREADY_PURCHASED_CODE) {
        captureAnalyticsEvent('premium checkout already active', baseAnalyticsProperties);
        await restore().catch(() => 'unavailable');
        return { status: 'already_active' };
      }

      if (isRevenueCatPurchaseUnavailable(error)) {
        captureAnalyticsEvent('premium checkout unavailable', {
          ...baseAnalyticsProperties,
          reason: 'purchase_error',
        });
        return { status: 'unavailable' };
      }

      captureAnalyticsEvent('premium purchase failed', baseAnalyticsProperties);

      throw error;
    }
  }

  async function restore(): Promise<RestoreResult> {
    if (!canUseRevenueCat()) return 'unavailable';

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return 'unavailable';

    setState((current) => ({ ...current, isRestoring: true }));

    try {
      const customerInfo = await restoreRevenueCatPurchases(user.id);

      await syncRevenueCatStateToServer(customerInfo);

      setState((current) => ({
        ...current,
        isRestoring: false,
        customerInfo,
        managementUrl: customerInfo?.managementURL ?? current.managementUrl,
        isPremium: hasRevenueCatPremiumEntitlement(customerInfo) || current.isPremium,
      }));

      return customerInfo ? 'restored' : 'unavailable';
    } catch (error) {
      setState((current) => ({ ...current, isRestoring: false }));

      if (isRevenueCatPurchaseCancelled(error)) {
        return 'cancelled';
      }

      if (isRevenueCatPurchaseUnavailable(error)) {
        return 'unavailable';
      }

      throw error;
    }
  }

  async function buyCourse(planId: string): Promise<'purchased' | 'cancelled' | 'unavailable' | 'unverified'> {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user || !canUseRevenueCat()) return 'unavailable';
    const baseUrl = WEB_API_BASE_URL;
    if (!baseUrl) return 'unavailable';
    const provider = Platform.OS === 'ios' ? 'apple' : 'google';
    const intentResponse = await fetch(`${baseUrl}/api/runner/purchase-intents`, { method: 'POST', headers: { Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ planId, provider }) });
    if (!intentResponse.ok) return 'unavailable';
    const intent = await intentResponse.json() as { intentId?: string; productId?: string; recovered?: boolean; storeStarted?: boolean };
    if (!intent.intentId || !intent.productId) return 'unavailable';
    const { data: ownedPlan } = await supabase
      .from('race_plans')
      .select('race_id')
      .eq('id', planId)
      .eq('user_id', session.user.id)
      .maybeSingle();
    const { data: race } = ownedPlan?.race_id
      ? await supabase.from('races').select('name').eq('id', ownedPlan.race_id).maybeSingle()
      : { data: null };
    const analyticsContext = {
      billing_provider: 'revenuecat',
      purchase_type: 'course',
      placement: 'course_paywall',
      store: getBillingStore(),
      product_id: intent.productId,
      plan_id: planId,
      race_id: ownedPlan?.race_id ?? undefined,
      race_name: race?.name ?? undefined,
    };
    try {
      setState((current) => ({ ...current, isPurchasing: true }));
      if (intent.recovered) {
        const recovered = await fetch(`${baseUrl}/api/runner/purchases/sync`, { method: 'POST', headers: { Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ intentId: intent.intentId }) });
        if (recovered.ok) {
          const state = await recovered.json() as { granted?: boolean };
          if (state.granted) return 'purchased';
        }
        if (intent.storeStarted) return 'unverified';
      }
      const startResponse = await fetch(`${baseUrl}/api/runner/purchase-intents`, { method: 'PATCH', headers: { Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ intentId: intent.intentId }) });
      if (!startResponse.ok) return 'unverified';
      captureAnalyticsEvent('runner course checkout started', analyticsContext);
      const result = await purchaseRevenueCatCourse(session.user.id, intent.productId);
      const transactionId = result?.transaction?.transactionIdentifier;
      if (!result || !transactionId) return 'unverified';
      const syncResponse = await fetch(`${baseUrl}/api/runner/purchases/sync`, { method: 'POST', headers: { Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ intentId: intent.intentId, transactionId }) });
      if (!syncResponse.ok) return 'unverified';
      const synced = await syncResponse.json().catch(() => null) as { granted?: boolean } | null;
      if (synced?.granted) {
        captureAnalyticsEvent('runner course purchase verified', {
          ...analyticsContext,
          verification_source: 'server_sync',
        });
        return 'purchased';
      }
      return 'unverified';
    } catch (error) {
      if (isRevenueCatPurchaseCancelled(error)) {
        await fetch(`${baseUrl}/api/runner/purchase-intents`, { method: 'DELETE', headers: { Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ intentId: intent.intentId }) }).catch(() => undefined);
        return 'cancelled';
      }
      if (isRevenueCatPurchaseUnavailable(error)) return 'unavailable';
      throw error;
    } finally {
      setState((current) => ({ ...current, isPurchasing: false }));
    }
  }

  return {
    ...state,
    refresh,
    purchase,
    restore,
    buyCourse,
  };
}
