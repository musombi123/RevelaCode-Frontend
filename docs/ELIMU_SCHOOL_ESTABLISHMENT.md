# Elimu school establishment workflow

New Elimu schools should be configured in this order:

1. Register and verify the school identity.
2. Invite the school's Principal from **Staff & access**. The backend must see an active Principal membership or a pending Principal invitation before academic structure can be saved.
3. Add every class level the school offers.
4. Add one or more streams for every class level.
5. Configure the courses / subjects offered at each class level.
6. Configure academic year, terms, grading and assessment policies.
7. Assign staff responsibilities and class / subject teaching appointments.
8. Configure attendance and the school calendar.
9. Register or import learners, then migrate assessments and historical records.
10. Activate the Exam Centre and Elimu Intelligence workflows after their required records exist.

## Academic structure editor

The Owner / Principal dashboard exposes the School establishment panel. Enter one class level per line. Streams and courses use one line per level:

`Grade 6: North, South`

`Grade 6: English, Kiswahili, Mathematics`

Every listed level must have at least one stream and one course / subject. The backend validates the payload, creates missing class-stream records idempotently, stores the school-scoped course map, and writes an audit event.

The setup API is:

- `GET /api/jumuiya/elimu/setup`
- `PUT /api/jumuiya/elimu/setup/academic-structure`

The API derives school ownership from the authenticated account. The client does not supply a school ID. Only the school owner or appointed Principal can save the academic structure, and the backend requires a Principal invitation or active Principal membership.

## Operational safeguards

- A stream cannot be configured without its parent class level.
- Every level requires at least one stream and at least one course / subject.
- Re-saving the setup does not create duplicate class-stream records.
- Existing class records are retained; structural changes must not silently delete historical classes or learner links.
- Future learner and assessment import validation should resolve against these canonical class / stream / subject records and report unmatched values for review rather than inventing records.
- Academic year, term, grading policy, and assessment policy remain separate configuration steps; this editor does not infer them from learner or exam spreadsheets.
