"use client";

import AdminGrowthSection from "../components/AdminGrowthSection";
import AdminRaceFavoritesCard from "../components/AdminRaceFavoritesCard";
import { useI18n } from "../../i18n-provider";
import { useAdminAccessToken } from "../_components/shell/AdminAccess";
import { AdminPageHeader } from "../_components/shell/AdminPageHeader";

/** Analytique: the growth section (KPI, curves, revenue, funnel, organizers to follow up) and the races runners favorite. */
export default function AdminAnalyticsPage() {
  const accessToken = useAdminAccessToken();
  const { t } = useI18n();
  return (
    <>
      <AdminPageHeader title="Analytique" description="Croissance, activation, revenus, organisateurs à relancer et courses les plus suivies." />
      <AdminGrowthSection accessToken={accessToken} t={t.admin.growth} />
      <div className="mt-6">
        <AdminRaceFavoritesCard accessToken={accessToken} />
      </div>
    </>
  );
}
