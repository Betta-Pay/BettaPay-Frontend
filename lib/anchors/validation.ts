import type { Anchor, AnchorSepEndpoints, KycLevel, SepProtocol } from "@/lib/types";

export const KYC_LEVELS: KycLevel[] = ["basic", "intermediate", "advanced"];
export const SEP_PROTOCOLS: SepProtocol[] = ["SEP-24", "SEP-31"];

/** Stellar caps an account's `home_domain` at 32 characters. */
export const HOME_DOMAIN_MAX = 32;

const DOMAIN_LABEL = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i;

/** A bare hostname such as `anchor.example.com`: no scheme, port or path. */
export function isHomeDomain(value: string): boolean {
  if (value.length > HOME_DOMAIN_MAX) return false;
  const labels = value.split(".");
  return labels.length >= 2 && labels.every((l) => DOMAIN_LABEL.test(l)) && /[a-z]/i.test(labels[labels.length - 1]);
}

/** An absolute HTTPS URL on a public-looking host, without embedded credentials. */
export function isHttpsUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname.includes(".") && !url.username && !url.password;
  } catch {
    return false;
  }
}

export interface AnchorFormValues {
  name: string;
  code: string;
  currency: string;
  country: string;
  flag: string;
  settlementTime: string;
  kycLevels: KycLevel[];
  protocols: SepProtocol[];
  websiteUrl: string;
  homeDomain: string;
  sep24Endpoint: string;
  sep31Endpoint: string;
}

export type AnchorFormErrors = Partial<Record<keyof AnchorFormValues, string>>;

export function toFormValues(anchor: Anchor | null): AnchorFormValues {
  return {
    name: anchor?.name ?? "",
    code: anchor?.code ?? "",
    currency: anchor?.currency ?? "",
    country: anchor?.country ?? "",
    flag: anchor?.flag ?? "",
    settlementTime: anchor?.settlementTime ?? "",
    kycLevels: anchor?.kycLevels ?? ["basic"],
    protocols: anchor?.protocols ?? ["SEP-24"],
    websiteUrl: anchor?.websiteUrl ?? "",
    homeDomain: anchor?.homeDomain ?? "",
    sep24Endpoint: anchor?.sepEndpoints?.["SEP-24"] ?? "",
    sep31Endpoint: anchor?.sepEndpoints?.["SEP-31"] ?? "",
  };
}

const URL_ERROR = "Enter a full HTTPS URL, e.g. https://anchor.example.com";

export function validateAnchorForm(v: AnchorFormValues): AnchorFormErrors {
  const errors: AnchorFormErrors = {};
  if (!v.name.trim()) errors.name = "Name is required.";
  if (!v.code.trim()) errors.code = "Code is required.";
  else if (!/^[a-z0-9_-]{2,20}$/i.test(v.code.trim())) errors.code = "Use 2–20 letters, numbers, dashes or underscores.";
  if (!v.currency.trim()) errors.currency = "Currency is required.";
  else if (!/^[a-z0-9]{2,12}$/i.test(v.currency.trim())) errors.currency = "Use a currency code such as NGN.";
  if (!v.country.trim()) errors.country = "Country is required.";
  if (v.kycLevels.length === 0) errors.kycLevels = "Select at least one KYC level.";
  if (v.protocols.length === 0) errors.protocols = "Select at least one protocol.";
  if (v.websiteUrl.trim() && !isHttpsUrl(v.websiteUrl.trim())) errors.websiteUrl = URL_ERROR;
  if (v.homeDomain.trim() && !isHomeDomain(v.homeDomain.trim())) {
    errors.homeDomain = `Enter a bare domain of up to ${HOME_DOMAIN_MAX} characters, without https:// or a path.`;
  }
  // An endpoint is only shown, and only submitted, while its protocol is selected.
  if (v.protocols.includes("SEP-24") && v.sep24Endpoint.trim() && !isHttpsUrl(v.sep24Endpoint.trim())) {
    errors.sep24Endpoint = URL_ERROR;
  }
  if (v.protocols.includes("SEP-31") && v.sep31Endpoint.trim() && !isHttpsUrl(v.sep31Endpoint.trim())) {
    errors.sep31Endpoint = URL_ERROR;
  }
  return errors;
}

export function toAnchorPayload(v: AnchorFormValues) {
  const sepEndpoints: AnchorSepEndpoints = {};
  if (v.protocols.includes("SEP-24") && v.sep24Endpoint.trim()) sepEndpoints["SEP-24"] = v.sep24Endpoint.trim();
  if (v.protocols.includes("SEP-31") && v.sep31Endpoint.trim()) sepEndpoints["SEP-31"] = v.sep31Endpoint.trim();
  return {
    name: v.name.trim(),
    code: v.code.trim().toUpperCase(),
    currency: v.currency.trim().toUpperCase(),
    country: v.country.trim(),
    flag: v.flag.trim(),
    settlementTime: v.settlementTime.trim() || "Pending",
    kycLevels: v.kycLevels,
    protocols: v.protocols,
    websiteUrl: v.websiteUrl.trim() || null,
    homeDomain: v.homeDomain.trim().toLowerCase() || null,
    sepEndpoints,
  };
}

/** Server-side check of the optional SEP fields. Returns an error message or null. */
export function validateSepFields(body: {
  protocols?: unknown;
  websiteUrl?: unknown;
  homeDomain?: unknown;
  sepEndpoints?: unknown;
}): string | null {
  const { protocols, websiteUrl, homeDomain, sepEndpoints } = body;
  const isProtocol = (p: unknown) => SEP_PROTOCOLS.includes(p as SepProtocol);
  if (protocols !== undefined && !(Array.isArray(protocols) && protocols.every(isProtocol))) {
    return "protocols must only contain SEP-24 or SEP-31";
  }
  if (websiteUrl != null && !(typeof websiteUrl === "string" && isHttpsUrl(websiteUrl))) {
    return "websiteUrl must be an HTTPS URL";
  }
  if (homeDomain != null && !(typeof homeDomain === "string" && isHomeDomain(homeDomain))) {
    return "homeDomain must be a bare domain";
  }
  if (sepEndpoints !== undefined) {
    const valid =
      typeof sepEndpoints === "object" &&
      sepEndpoints !== null &&
      !Array.isArray(sepEndpoints) &&
      Object.entries(sepEndpoints).every(([k, url]) => isProtocol(k) && typeof url === "string" && isHttpsUrl(url));
    if (!valid) return "sepEndpoints must map SEP-24 or SEP-31 to HTTPS URLs";
  }
  return null;
}
