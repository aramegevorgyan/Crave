# Comparative usability protocol

Recruit consenting participants using an approved university protocol. Explain the simulated menu and reservations, voluntary participation and 90-day event retention. Use Profile, Usability study. Select one task and begin. A random bit assigns AB or BA. A begins with manual Explore and B begins with guided questions. Both use the same catalog. Each round has a fresh session and shares only a random study ID for paired analysis. Keep participants in the same browser tab.

Tasks cover a 30-minute lunch under 3,000 AMD, uncertain cravings, vegetarian food, replacing an option, a booking for three, cancellation, a guest decision and a group. For cancellation prepare a demo reservation first. For groups supply another device. For booking tasks use an existing test account. For a guest task sign out. Use the same starting location and settings in both conditions. Observe deviations since navigation is intentionally available. Finish task opens optional ratings followed by the standard ten-item SUS form for each condition.

## Outcomes

- Session timing starts when the assigned mode opens, excluding unrelated landing time. Completion is explicit meal selection. The first elapsed time to completion is used. A gap over 15 minutes invalidates that duration. A session without a valid completion is abandoned after 15 minutes idle or an internal gap that long. Active sessions are excluded from the completion and abandonment denominators.
- Median and arithmetic mean use valid completion seconds. The funnel counts distinct started sessions with display, selection and completion events. Average interaction count uses tracked clicks through first completion. Keyboard button activation generates a click. Typing and passive reading are not clicks.
- Rejection rate is the fraction of sessions with results that rejected at least one. Refinement frequency divides refinement events by starts. Errors are counts. Booking duration goes from the first booking start to first submission per session. Booking completion divides those valid durations by booking starts. A non-booking meal choice is also successful.
- Optional ease, effort, confidence and satisfaction are separate means from 1–5 ratings. Higher effort is worse. The four-level meal feedback question is separate. Missing ratings stay missing. SUS uses odd item response minus one and five minus even item response, summed and multiplied by 2.5. All ten responses are required. The result is a 0–100 scale, not a percentage.
- An administrator can filter by condition and inclusive Yerevan dates, inspect sample sizes and export the underlying events. Select a range containing the entire session. Compare paired condition durations and report missing pairs, order effects, medians, variation, completion and sample size. Use the research consent process to distinguish genuine participants from unsupervised submissions. The public endpoint does not certify participant identity.
- Manually record task-specific success such as cancelling a booking. The automated funnel measures meal choice. Server receipt timing includes network latency. The toolbar does not enforce the experiment protocol. Ordinary demo analytics require separate opt-in and are never pooled with A or B.

Proposed targets are a decision within 60 seconds, 90% task success, 30% lower decision time than browsing, satisfaction at least 4/5 and SUS at least 80. No participant outcomes are asserted. Check duplicate errors and accessibility separately.

References include John Brooke (1996), “SUS: A ‘quick and dirty’ usability scale”, in Usability Evaluation in Industry, and [MeasuringU’s scoring overview](https://measuringu.com/sus/).

## Direct actions on meal cards

For a decision task, ask the participant to press **Mark as chosen** when they have decided. The action saves the choice and presents feedback without leaving the list. It remains the explicit selection endpoint. Opening directions, details or comparison, saving a favorite and starting a booking do not complete a meal-selection task. Report direct actions separately. In particular, opening directions without marking a meal can reflect an unrecorded decision.

In consented demo sessions the tournament uses mode `game`. The A/B study still assigns Explore or guided search. Keep test runs separate by build date and do not pool data across interface versions without checking the protocol.
