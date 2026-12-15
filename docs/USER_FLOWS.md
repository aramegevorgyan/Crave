# Key journeys

```mermaid
flowchart TD
 Home --> Guide[Cravings, context, optional diet]
 Home --> Quick[Choose for me]
 Home --> Explore
 Guide --> Choices[One to three meals]
 Quick --> Choices
 Choices -->|reject or revise| Choices
 Choices --> Details
 Explore --> Details
 Details --> Decision
 Decision --> Directions
 Decision --> Feedback
 Decision --> Account
 Account --> Review
 Review --> Reservation
 Home --> Group[Invite and collect private requirements]
 Group --> Vote[Compatible meals only]
 Vote --> Decision
```

```mermaid
stateDiagram-v2
 [*] --> Confirmed: Demo
 [*] --> Pending: Partner simulation
 Pending --> Confirmed: Manager accepts
 Pending --> Declined: Manager declines
 Pending --> Cancelled: Before start
 Pending --> Expired: Start reached
 Confirmed --> Cancelled: Before start
 Confirmed --> Completed: Half hour elapsed
```

Choose a meal as a guest. To save or book, sign in and review before confirming. Refresh group results after friends join and vote. A host can finalize a compatible choice. Profile offers history, reuse, language, research consent, deletion and authorized workspaces. Managers can edit assigned menus and availability. Administrators can review venues, switch simulated booking workflows, moderate content, suspend accounts and export research data.
