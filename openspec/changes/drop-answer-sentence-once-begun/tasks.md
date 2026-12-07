## 1. Texts

- [x] 1.1 Add `invitation-mail-calendar-begun = The attached file adds the gathering to your calendar.` to `server/locales/en.ftl` and `invitation-mail-calendar-begun = Die angehängte Datei trägt das Treffen in deinen Kalender ein.` to `server/locales/de.ftl`, each after `invitation-mail-calendar`

## 2. Mail

- [x] 2.1 In `server/src/invitations.rs`, let `invitation_mail` take the calendar sentence from `invitation-mail-calendar-begun` when the mail is an invitation and the gathering has begun, with a function next to `button_label`
- [x] 2.2 Add a unit test that a begun invitation in German and in English holds the short sentence after the description in the plain text part and in the muted paragraph of the HTML part, and that neither part holds "That does not answer the invitation yet." or "Damit hast du noch nicht geantwortet."
- [x] 2.3 Keep `calendar_sentence_after_the_description` passing unchanged for an invitation and a reminder of a gathering that has not begun
