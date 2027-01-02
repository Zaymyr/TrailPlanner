import {
  FACEBOOK_TOKEN_ERROR_MESSAGE,
  getInstagramCredentials,
  getInstagramGraphVersion,
  INSTAGRAM_TOKEN_ERROR_MESSAGE,
  isInstagramPublishDryRun,
  REQUIRED_PUBLISHING_PERMISSIONS,
} from "../../../../lib/instagram/config";
import { createFacebookGraphClient } from "../../../../lib/facebook/graph";
import { createInstagramGraphClient, InstagramGraphError, type AccountProfile, type PublishingLimit } from "../../../../lib/instagram/graph";
import { authorizeVideoAdmin, renderJson } from "../../../../lib/video-render-api";

const describeGraphError = (error: unknown, authMessage = INSTAGRAM_TOKEN_ERROR_MESSAGE) => {
  if (error instanceof InstagramGraphError) {
    return error.kind === "auth" ? `${authMessage} (${error.message}).` : error.message;
  }
  return "Meta injoignable.";
};

/**
 * Read-only status card: whether the System User credentials are configured, the account profile
 * and publishing quota (read from Meta only when credentials exist), and the publishing mode.
 * The token is never returned.
 */
export async function GET(request: Request) {
  const gate = await authorizeVideoAdmin(request);
  if (!gate.ok) return gate.response;

  const credentials = getInstagramCredentials();
  let profile: AccountProfile | null = null;
  let quota: PublishingLimit | null = null;
  let profileError: string | null = null;
  let facebook: { ready: boolean; error: string | null } | null = null;
  let missingPermissions: string[] | null = null;

  if (credentials) {
    const client = createInstagramGraphClient();
    const [profileResult, quotaResult, pageResult, permissionsResult] = await Promise.allSettled([
      client.getAccountProfile(credentials.igUserId, credentials.accessToken),
      client.getPublishingLimit(credentials.igUserId, credentials.accessToken),
      // Only proves the access: the page token is neither kept nor returned.
      credentials.pageId
        ? createFacebookGraphClient().getPageAccessToken(credentials.pageId, credentials.accessToken).then(() => true)
        : Promise.resolve(false),
      client.getGrantedPermissions(credentials.accessToken),
    ]);
    if (profileResult.status === "fulfilled") profile = profileResult.value;
    else profileError = describeGraphError(profileResult.reason);
    if (quotaResult.status === "fulfilled") quota = quotaResult.value;
    if (pageResult.status === "rejected") facebook = { ready: false, error: describeGraphError(pageResult.reason, FACEBOOK_TOKEN_ERROR_MESSAGE) };
    else facebook = pageResult.value ? { ready: true, error: null } : { ready: false, error: "FB_PAGE_ID absent : rien ne peut partir sur Facebook." };
    if (permissionsResult.status === "fulfilled") {
      const granted = new Set(permissionsResult.value);
      missingPermissions = REQUIRED_PUBLISHING_PERMISSIONS.filter((permission) => !granted.has(permission));
    }
  }

  return renderJson({
    credentialsConfigured: credentials !== null,
    igUserId: credentials?.igUserId ?? null,
    pageId: credentials?.pageId ?? (process.env.FB_PAGE_ID?.trim() || null),
    graphVersion: getInstagramGraphVersion(),
    profile,
    profileError,
    quota,
    facebook,
    missingPermissions,
    dryRun: isInstagramPublishDryRun(),
  });
}
