#!/usr/bin/env bash
set -euo pipefail
export STAGE=${STAGE:-dev} AWS_REGION=${AWS_REGION:-eu-north-1} AWS_PAGER=""
[[ $STAGE = dev || $STAGE = prod ]] || exit 1
hosting=Crave-$STAGE-Hosting
service=Crave-$STAGE-Service
output(){ aws cloudformation describe-stacks --stack-name "$1" --query "Stacks[0].Outputs[?OutputKey=='$2'].OutputValue" --output text; }
deploy(){ aws cloudformation deploy --no-fail-on-empty-changeset --template-file "build/$1.json" --stack-name "$1" "${@:2}"; }
if [[ ${1:-all} != web ]]; then
 bash scripts/bundle.sh
 deploy "$hosting"
 bucket=$(output "$hosting" AssetBucket)
 release="releases/$(sha256sum build/service.zip | cut -d ' ' -f 1).zip"
 aws s3 cp build/service.zip "s3://$bucket/$release" --only-show-errors
 deploy "$service" --capabilities CAPABILITY_IAM --parameter-overrides "AssetBucket=$bucket" "Release=$release" "Origin=$(output "$hosting" Origin)"
fi
api=$(output "$service" Api)
pool=$(output "$service" Pool)
client=$(output "$service" Client)
origin=$(output "$hosting" Origin)
app=$(output "$hosting" AppId)
[[ "$api" == https://* && -n "$pool" && -n "$client" && "$origin" == https://*.amplifyapp.com ]] || exit 1
printf 'NEXT_PUBLIC_API=%s\nNEXT_PUBLIC_USER_POOL=%s\nNEXT_PUBLIC_CLIENT_ID=%s\n' "$api" "$pool" "$client" > apps/web/.env.production.local
curl -fsS --retry 3 "$api/health"
curl -fsS --retry 3 -X OPTIONS -H "Origin: $origin" -H "Access-Control-Request-Method: POST" -H "Access-Control-Request-Headers: content-type,x-guest" -D build/preflight.headers -o /dev/null "$api/recommendations"
grep -Fiq "access-control-allow-origin: $origin" build/preflight.headers
if [[ ${1:-all} == backend ]];then exit;fi
npm run build
archive="$PWD/build/site-$(date +%s).zip"
(cd apps/web/out && zip -q -r "$archive" .)
aws s3 sync apps/web/public/images "s3://$(output "$hosting" AssetBucket)/approved/" --only-show-errors
read -r job upload < <(aws amplify create-deployment --app-id "$app" --branch-name "$STAGE" --query '[jobId,zipUploadUrl]' --output text)
printf 'url = "%s"\n' "$upload" | curl -fsS --config - -T "$archive"
aws amplify start-deployment --app-id "$app" --branch-name "$STAGE" --job-id "$job" --query 'jobSummary.status' --output text
for i in {1..60};do
 state=$(aws amplify get-job --app-id "$app" --branch-name "$STAGE" --job-id "$job" --query 'job.summary.status' --output text)
 if [[ "$state" = SUCCEED ]];then curl -fsS --retry 5 "$origin/" -o build/live.html;grep -q 'Hungry' build/live.html;echo "$origin"; exit 0;fi
 [[ "$state" != FAILED && "$state" != CANCELLED ]] || exit 1
 sleep 5
done
exit 1
