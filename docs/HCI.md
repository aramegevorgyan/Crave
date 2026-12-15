# Designing for a short decision

A student with a twenty-minute break can go directly to a single choice. Someone who knows only how hungry they feel can start with cravings and skip the rest. Both paths leave the final action to the diner.

| Nielsen heuristic | Implementation | Evaluation task |
| --- | --- | --- |
| Visibility | Step counter, progress, loading announcements, explicit booking status and reference | Ask participants what will happen before confirming |
| Familiar language | AMD, meal names, dining method, Yerevan time | Interpret the time estimate without a facilitator |
| Control and freedom | Back, skip, revise, explicit review and cancellation | Recover from a wrong budget |
| Consistency | Shared chips, action styles, list controls, four navigation destinations | Move from Explore to saved preferences |
| Error prevention | Date bounds, required fields, idempotency and seat recheck | Try a past date and repeat submission |
| Recognition | Selected chips, summaries and comparison rows | Identify the active diet from results |
| Efficiency | Quick picks, history, manual search and opt-in reuse | Repeat a prior decision |
| Minimal design | One quick match or up to three guided results | Count choices before asking for more |
| Recovery | Specific conflict, offline, permission and empty-result messages | Deny location and pick a neighborhood |
| Help | Help & privacy, allergy caveats, prep and walking explanation | Explain one suggestion in the user's own words |

## Additional design checks

- Hick’s law and cognitive load informed the three-item shortlist and optional third step. Observe time and reported effort against browsing.
- Fitts’s law informed large main actions and bottom navigation. Count mistaps on a phone, including one-handed use.
- Gestalt proximity and common region put each price, venue, explanation and choice together. Check whether users associate the correct venue with a meal.
- Progressive disclosure keeps details, feedback and comparison secondary. Ask a participant to reject an option and return without restarting.
- Mental models start with hunger and constraints. Direct manipulation and signifiers include buttons with text, checkmarks, pressed states and instant filter changes. Check whether selections are understood without color.
- Human-centered recommendations show reasons and let people refuse or revise them. The system never automatically books. Explicit saved feedback can influence later ranking.
- Cooperative work uses private constraint submission, intersection before voting, and a host decision. Test a minority dietary need in a group of three.
- Inclusive interaction includes keyboard operation, native dialog focus handling, skip navigation, scalable text and reduced motion. Test at 200% and 400% zoom, with keyboard, screen reader and location permission denied. Automated checks are only one source of evidence.

References include [Nielsen’s ten usability heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/), [WCAG 2.2](https://www.w3.org/TR/WCAG22/), Hick (1952), “On the rate of gain of information”, Fitts (1954), “The information capacity of the human motor system in controlling the amplitude of movement”, and Sweller (1988), “Cognitive load during problem solving”.
