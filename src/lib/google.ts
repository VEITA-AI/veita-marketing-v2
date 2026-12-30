import "server-only";
import { getVercelOidcToken } from "@vercel/oidc";

export const googleProject = () =>
  process.env.GOOGLE_CLOUD_PROJECT ?? process.env.GCLOUD_PROJECT ?? "";

/**
 * How the site signs in to Google Cloud from Vercel, for storage and the agent.
 *
 * Veita's Google Cloud doesn't allow keys, so nothing secret is stored. Vercel
 * gives each request a short-lived identity token, Google checks it against a
 * workload identity pool, and swaps it for access as one service account.
 *
 * Undefined when the four settings aren't there. The Google libraries then look
 * for Application Default Credentials, which is what local development uses.
 */
export function googleCredentials() {
  const number = process.env.GCP_PROJECT_NUMBER;
  const account = process.env.GCP_SERVICE_ACCOUNT_EMAIL;
  const pool = process.env.GCP_WORKLOAD_IDENTITY_POOL_ID;
  const provider = process.env.GCP_WORKLOAD_IDENTITY_POOL_PROVIDER_ID;
  if (!number || !account || !pool || !provider) return undefined;
  return {
    type: "external_account",
    audience: `//iam.googleapis.com/projects/${number}/locations/global/workloadIdentityPools/${pool}/providers/${provider}`,
    subject_token_type: "urn:ietf:params:oauth:token-type:jwt",
    token_url: "https://sts.googleapis.com/v1/token",
    service_account_impersonation_url: `https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/${account}:generateAccessToken`,
    subject_token_supplier: { getSubjectToken: () => getVercelOidcToken() },
  };
}
