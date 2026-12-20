# Meal selection

The shared TypeScript module in packages/engine.ts is deterministic for a fixed menu, time and context. It runs on the backend for decisions and on a local catalog snapshot for Explore.

1. Validate the context in packages/model.ts. Time and money must be positive. Allergen and diet labels come from enumerations.
2. Remove unavailable items and closed venues, incompatible dining methods, explicit dislikes and rejections. Enforce diet, allergen, budget, distance and estimated-time limits. With an allergy or a gluten-free or dairy-free requirement, drop records with incomplete verification. Ingredient avoidance matches text and cannot certify absence of cross-contact.
3. Compute great-circle distance from a chosen area or rounded position. Minutes equal preparation plus the ceiling of 15 times distance in km. This approximates walking at 4 km/h along a straight line. It omits queues, route barriers and eating time. Opening hours are daily in UTC+4 and evaluated at request time.
4. The exported weights are 30% matched craving fraction, 25% budget headroom, 20% time headroom, 15% distance headroom, 10% preference compatibility. Each headroom is one minus actual divided by limit. Omit unset components and divide by active weight. A favorite scores 1, explicit dislike 0 and a neutral option 0.35 when a preference is active. Break ties by distance, time and item ID.
5. Greedily favor different meal categories, restaurants and cuisines, discounting repeats by 0.25, 0.13 and 0.06. The top choice is unchanged. Only make claims supported by the menu or constraints. Without a match, offer explicit adjustments.
6. Rejections exclude IDs and optionally tighten a limit, avoid an ingredient, switch a craving or exclude a cuisine. This affects only the decision. Show more skips shown items. A new decision starts its own exclusions.

Groups intersect all eligible meal IDs, then average the minimum and mean member score with equal weights. Later votes never expand that set. A preference change clears the votes. Conflicts require voluntary edits. Rank weights and diversity penalties are design assumptions to test. No generative AI or Bedrock calls are used.

## Meal types

Selected meal types are alternatives. A dish needs at least one selected type and must still satisfy every hard constraint. Anything removes this filter. Shared decisions intersect the resulting eligible sets. Seed recipes include occasion and course labels. Older demo records fall back to the fixed recipe index if explicit labels are missing. Drinks are omitted because the current catalog has no drinks.

Only the first three guided suggestions carry ranks, using the server shortlist order after diversification. The first item is the best match. No percentage confidence is inferred from scores.
