// Personal fork: official OpenWhispr workspace policy fail-closes local
// dictation while loading/error, and org allowlists do not apply to this binary.
// Keep preload `isOrgPolicyDisabled` in sync with this flag.
const DISABLE_ORG_POLICY = true;

function isOrgPolicyDisabled() {
  return DISABLE_ORG_POLICY === true;
}

module.exports = { DISABLE_ORG_POLICY, isOrgPolicyDisabled };
