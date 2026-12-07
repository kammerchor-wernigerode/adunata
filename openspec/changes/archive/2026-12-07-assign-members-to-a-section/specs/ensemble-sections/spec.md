## ADDED Requirements

### Requirement: Members of a deleted section
Deleting a section SHALL leave its members without a section. Their invitations, responses and every other field SHALL stay. The texts of the deletion SHALL stay as "Delete a section" describes.

#### Scenario: Delete a section with members
- **WHEN** an organizer deletes the section Alto while Anna Bergmann belongs to it
- **THEN** Anna Bergmann is still a member, `GET /api/members` returns `"sectionId": null` for her and her invitations and responses are unchanged
