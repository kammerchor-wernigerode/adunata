## MODIFIED Requirements

### Requirement: Notice while a section is deleted
During the withdraw period a warning alert with `role="status"` below the button SHALL say "Alt will be deleted shortly. Press the button again to withdraw it. The list of sections opens afterwards. The deletion cannot be withdrawn then.", in German "Alt wird gleich gelöscht. Drücke den Knopf noch einmal, um das zu widerrufen. Danach geht es zur Liste der Register. Das Löschen lässt sich dann nicht mehr widerrufen." While the time stands, its first sentence SHALL read "Alt is not deleted while the time stands still.", in German "Alt wird nicht gelöscht, solange die Zeit steht.", and the other sentences SHALL stay.

#### Scenario: Period to withdraw
- **WHEN** an organizer presses "Delete section", in German "Register löschen", on the form of Alt
- **THEN** no request to delete goes out, the button has the accessible name "Withdraw deletion", in German "Löschen widerrufen", and the warning alert shows that text

#### Scenario: Time stands
- **WHEN** the organizer then presses "Pause the time", in German "Zeit anhalten"
- **THEN** the warning alert says "Alt is not deleted while the time stands still. Press the button again to withdraw it. The list of sections opens afterwards. The deletion cannot be withdrawn then.", and after "Let the time run", in German "Zeit weiterlaufen lassen", it says "Alt will be deleted shortly. Press the button again to withdraw it. The list of sections opens afterwards. The deletion cannot be withdrawn then." again
