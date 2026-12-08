"use client";

import { AdminBrandPromosSection } from "../../_components/AdminBrandPromosSection";
import { AdminPartnerLinksTab } from "../../_components/AdminPartnerLinksTab";
import { useAdminAccessToken } from "../../_components/shell/AdminAccess";
import { AdminPageHeader } from "../../_components/shell/AdminPageHeader";

export default function AdminCatalogPartnersPage() {
  const accessToken = useAdminAccessToken();
  return (
    <>
      <AdminPageHeader title="Liens partenaires" description="Liens Booking et Decathlon et codes promo des marques affichés aux coureurs." />
      <AdminPartnerLinksTab accessToken={accessToken} />
      <AdminBrandPromosSection accessToken={accessToken} />
    </>
  );
}
