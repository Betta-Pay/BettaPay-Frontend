import { isHomeDomain, isHttpsUrl, toAnchorPayload, toFormValues, validateAnchorForm, validateSepFields } from "../validation";

describe("anchor validation", () => {
  it.each([
    ["anchor.example.com", true],
    ["localhost", false],
    ["https://example.com", false],
    ["example.com/path", false],
    ["-bad.example.com", false],
    ["10.0.0.1", false],
    [`${"a".repeat(30)}.com`, false],
  ])("isHomeDomain(%s) is %s", (value, expected) => expect(isHomeDomain(value)).toBe(expected));

  it.each([
    ["https://api.example.com/sep24", true],
    ["http://api.example.com", false],
    ["javascript:alert(1)", false],
    ["https://user:pw@example.com", false],
    ["example.com", false],
  ])("isHttpsUrl(%s) is %s", (value, expected) => expect(isHttpsUrl(value)).toBe(expected));

  it("ignores and drops the endpoint of a protocol that is not selected", () => {
    const values = {
      ...toFormValues(null),
      name: "A", code: "AB", currency: "NGN", country: "Nigeria",
      protocols: ["SEP-24" as const],
      sep31Endpoint: "nonsense",
    };
    expect(validateAnchorForm(values)).toEqual({});
    expect(toAnchorPayload(values).sepEndpoints).toEqual({});
  });

  it("requires at least one KYC level and protocol", () => {
    const errors = validateAnchorForm({ ...toFormValues(null), kycLevels: [], protocols: [] });
    expect(errors.kycLevels).toBeDefined();
    expect(errors.protocols).toBeDefined();
  });

  it("validates SEP fields on the server", () => {
    expect(validateSepFields({})).toBeNull();
    expect(validateSepFields({ protocols: ["SEP-24"], websiteUrl: null, homeDomain: "a.example.com", sepEndpoints: { "SEP-24": "https://a.example.com" } })).toBeNull();
    expect(validateSepFields({ protocols: ["SEP-99"] })).toMatch(/protocols/);
    expect(validateSepFields({ websiteUrl: "javascript:alert(1)" })).toMatch(/websiteUrl/);
    expect(validateSepFields({ homeDomain: "https://x.com" })).toMatch(/homeDomain/);
    expect(validateSepFields({ sepEndpoints: { "SEP-24": 1 } })).toMatch(/sepEndpoints/);
    expect(validateSepFields({ sepEndpoints: null })).toMatch(/sepEndpoints/);
  });
});
