const { toCanonicalAppVersion } = require("./appVersion");

const POLICY_CAPABILITY_VERSION = "1";

function withPolicyRequestHeaders(headers, appVersion) {
  const canonicalVersion = toCanonicalAppVersion(appVersion);
  if (!canonicalVersion) {
    throw new Error("Policy requests require a canonical app version");
  }
  return {
    ...headers,
    "x-openwhispr-policy-version": POLICY_CAPABILITY_VERSION,
    "x-openwhispr-version": canonicalVersion,
  };
}

module.exports = { POLICY_CAPABILITY_VERSION, withPolicyRequestHeaders };
