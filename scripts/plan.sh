#!/usr/bin/env bash
set -euo pipefail

terraform -chdir=infra plan -no-color -lock-timeout=2m -out=release.tfplan
# Keep the plan private to this runner. Compare the proposed actions across the approval boundary.
changes=$(terraform -chdir=infra show -json release.tfplan | jq -cS '{
  resources: (.resource_changes // [] | sort_by(.address)),
  outputs: .output_changes
}')
digest=$(printf '%s' "$changes" | sha256sum | cut -d' ' -f1)
if [[ -n "${EXPECTED_DIGEST:-}" && "$digest" != "$EXPECTED_DIGEST" ]]; then
  echo "Infrastructure changes differ from the reviewed plan. Re-run the workflow."
  exit 1
fi
echo "digest=$digest" >> "$GITHUB_OUTPUT"
jq -r '.resources[] | "- \(.address) · \(.change.actions | join(", "))"' <<< "$changes" >> "$GITHUB_STEP_SUMMARY"
