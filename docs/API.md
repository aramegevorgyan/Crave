# HTTP API

Use JSON and the base URL from the Service stack Api output. Send a fresh random UUID per guest tab in X-Guest. Signed-in clients pass an Amazon Cognito access token in Authorization with the Bearer scheme. No cookie credentials are accepted. Production ignores X-Demo. Browser access is limited to the Amplify origin. Preflight uses OPTIONS without a token.

Responses are JSON. Errors include an error string. A 400 means invalid input, 401 means sign-in is needed, 403 means access is denied, 404 means absent or expired, 409 means a conflict and 429 asks the caller to slow down. Retry a booking with its original key after transport failure. Recover from a capacity conflict by selecting an available slot.

| Method and path | Access and input |
| --- | --- |
| GET /health | Public, service mode |
| GET /catalog, /restaurants, /restaurants/{id}, /restaurants/{id}/menu, /meals/{id} | Guest or user. The small catalog feeds browser-side search and six-item pagination |
| GET /restaurants/{id}/availability?date=YYYY-MM-DD | Guest or user. Half hours with capacity and left |
| POST /recommendations | Guest or user. Supply context and quick. Returns id, matches, shown, more and explanation data |
| GET /recommendations/{id} | Session owner only |
| POST /recommendations/{id}/refine | Owner. Supply meal ID as meal, reason from packages/model.ts, optional ingredient and coords, or more set to true |
| POST /recommendations/{id}/select | Owner. Send meal from shown IDs |
| POST /reservations | Account. Send rid, date, time, guests, contact and a new UUID key per intended booking |
| GET /reservations/{id}, GET /me/reservations | Owner or assigned staff for a single record. Personal list requires its owner |
| POST /reservations/{id}/cancel | Owner or authorized staff before start |
| GET /me, DELETE /me | Current account. Resolve open reservations before deletion |
| GET /me/preferences, PUT /me/preferences | Account. Write preferences, personalize boolean and language en or hy |
| GET /me/favorites, POST /me/favorites, DELETE /me/favorites/{id} | Account. Post id for a meal or venue |
| GET /me/history, POST /me/history | Account. Post meal for a manual selection |
| POST /groups | Guest or user. Returns invitation id |
| POST /groups/{id}/join | Invitation bearer. Joins as current subject |
| GET /groups/{id}, GET /groups/{id}/results | Members only. Aggregate votes and compatible options |
| POST /groups/{id}/preferences | Member. Post context directly |
| POST /groups/{id}/vote, POST /groups/{id}/finalize | Member vote or owner final choice. Send meal |
| POST /feedback | Meal ID as meal, rating 1–4 and optional reason |
| POST /analytics/events | Strict event allowlist in packages/metrics.ts. Session UUID, kind, condition A, B or demo and optional study fields |
| PUT /manage/{id}, PUT /manage/{id}/meal | Assigned staff or admin. Restaurant details or a full mealSchema record |
| PUT /manage/{id}/slot | Assigned staff or admin. Date, time, capacity |
| GET /manage/{id}/bookings, POST /manage/{id}/bookings | Assigned staff or admin. Send id and target status |
| GET /admin | Admin. Summary, access controls, reservations, feedback and audit trail |
| GET /admin/analytics?condition=A&from=YYYY-MM-DD&to=YYYY-MM-DD | Admin. Metrics and events in the inclusive Yerevan date range |
| PUT /admin/users, POST /admin/reset | Admin. Write uid and blocked or reset demo catalog overrides |

A request that can be run locally follows.

```sh
curl -s http://127.0.0.1:4000/recommendations -H 'Content-Type: application/json' -H 'X-Guest: 303c7980-478f-462e-951e-d829bf2183b0' -d '{"quick":false,"context":{"budget":3000,"time":30,"diet":["Vegetarian"]}}'
```

The executable contracts are the Zod schemas in packages/model.ts, backend/api.ts and backend/booking.ts. See tests/api.test.ts for sample request sequences.
