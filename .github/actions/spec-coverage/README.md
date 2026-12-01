# Spec coverage

Checks that every spec identifier a repository owns is cited by at least one
of its automated tests, in the test's name or its docblock. A spec is fully
covered when every identifier is owned by at least one repository and every
repository's check is green.

- `spec_coverage.py`: the check (Python 3, standard library only).
- `test_spec_coverage.py`: its unit tests, `python3 -m unittest -v` from this
  directory (run by Self CI).
- `action.yml`: the composite action, called by the reusable workflow
  `.github/workflows/spec-coverage.yml`.

## spec-coverage.json

At the root of the calling repository:

```json
{
  "$comment": "Membership PS spec: identifiers in Supplement-Bacon/.github, .github/actions/spec-coverage/README.md",
  "paths": ["tests"],
  "owned": ["RG-01.16", "CA-01.15", "CN-02", "CP-01.5", "CX-01"],
  "pending": ["RG-02.03"]
}
```

| Key        | Default     | Meaning |
| ---------- | ----------- | ------- |
| `paths`    | `["tests"]` | Test directories searched (`vendor`, `node_modules` and symbolic links skipped, nothing outside the repository read) |
| `owned`    | `[]`        | Identifiers this repository covers: one missing from every test fails the check |
| `pending`  | `[]`        | Identifiers this repository will cover once their feature is built: reported, never failing |

The check fails on a malformed identifier, an identifier listed twice or both
owned and pending, an unknown key or a missing test directory. A pending
identifier already cited by a test is reported with a notice: move it to
`owned`, so that deleting its last test later turns the check red.

## Citing an identifier in a test

An identifier is matched as a whole (`RG-01.1` is not cited by `RG-01.15`,
`CN-01` is not cited by `CN-01.2`), anywhere in a file under `paths`:

```php
/**
 * Offers paused by quiet hours (RG-01.16, CA-01.15).
 */
final class WaitlistQuietHoursTest extends TestCase
{
    public static function cases(): array
    {
        return ['CP-01.5 offer at 22:00 paused at 23:00' => [/* ... */]];
    }

    // PHP method names cannot hold "-" or ".": the snake form counts too.
    public function test_cx_01_spot_freed_during_quiet_hours(): void {}
}
```

```ts
it('CN-02 quota reached on the 25th, freed by a cancellation', () => {});
```

## Adding identifiers to a repository (worker checklist)

1. Pick the identifiers your pull request covers from the list below. An
   identifier may be owned by several repositories (a rule tested in core and
   in an API).
2. Cite each one in the name or docblock of at least one test.
3. In `spec-coverage.json`, move them from `pending` to `owned` (add them to
   `owned` if they were not pending). Keep both lists sorted.
4. Run the check locally from the repository root:
   `python3 path/to/.github/.github/actions/spec-coverage/spec_coverage.py`.

## Calling it

```yaml
# .github/workflows/spec-coverage.yml of the calling repository
name: Spec coverage

on:
  pull_request:
  push:
    branches: [main, dev]

permissions:
  contents: read

jobs:
  spec-coverage:
    uses: Supplement-Bacon/.github/.github/workflows/spec-coverage.yml@v4
    with:
      # Warnings only while the features are being built.
      fail-on-missing: false
```

A job calling a reusable workflow cannot set `continue-on-error`:
`fail-on-missing: false` is the equivalent, and keeps the check green while
listing the missing identifiers as warnings and in the job summary.

## Identifiers of the Membership PS spec

Source: *Évolutions Membership Paris Society : spécifications fonctionnelles*
(1er décembre 2026), 173 identifiers. `RG` and `CA` are numbered in the spec;
the scenario identifiers follow these conventions (plan, section 7):

- `CN-xx`: the *Cas nominal* of feature xx (features 07 and 08 have none);
- `CP-xx.n`: the n-th paragraph of the *Cas particuliers* of feature xx, in
  the spec's order (features 01, 02, 03 and 06 only);
- `CX-0n`: the *Scénarios croisés*, numbered in the spec.

Texts are cut: the spec is the reference.

### 01 · Liste d'attente

| Identifier | Start of the spec text |
| --- | --- |
| `RG-01.01` | La liste d'attente existe uniquement sur les événements en réservation in-app, publiés, avant l'heure de… |
| `RG-01.02` | Un événement est complet pour un membre quand il ne reste plus de place membre réservable : le nombre… |
| `RG-01.03` | Seul un membre qui a accès à l'événement (programme ou plan autorisé) et qui n'y participe pas déjà peut… |
| `RG-01.04` | L'inscription ne dépend pas des notifications. Si le membre ne les a pas autorisées pour l'app, un message… |
| `RG-01.05` | Ordre : la liste est classée par date et heure d'inscription ; le premier inscrit est le premier servi. Un… |
| `RG-01.06` | Déclencheur : quand une place membre redevient réservable (annulation par le membre, retrait par l'équipe,… |
| `RG-01.07` | Place bloquée : pendant le délai de réponse, la place proposée est réservée au membre ; personne d'autre… |
| `RG-01.08` | Compte à rebours : sur la fiche de l'événement, le membre voit le temps restant (heures, minutes,… |
| `RG-01.09` | Délai dépassé : sans réservation à l'échéance, l'inscription passe au statut « No reply », sans être… |
| `RG-01.10` | « Laisser ma place » : le membre renonce ; son inscription passe au statut « Declined » et la place est… |
| `RG-01.11` | Statuts : chaque inscription garde un statut, enregistré tel que saisi dans le back- office, et aucune… |
| `RG-01.12` | Quota : l'inscription sur la liste ne compte pas dans le quota de catégorie. Un membre qui a déjà atteint… |
| `RG-01.13` | Paiement : sur un événement payant, si le membre ouvre le paiement avant l'échéance de son délai de… |
| `RG-01.14` | Une augmentation de capacité faite par l'équipe sur un événement complet déclenche la liste d'attente :… |
| `RG-01.15` | Les titres et contenus des deux push et des deux emails se règlent dans le back- office, en français et en… |
| `RG-01.16` | Plage horaire sans notification : chaque programme peut définir une plage horaire, avec son fuseau horaire… |
| `RG-01.17` | Gestion manuelle : depuis l'onglet Participants de la fiche événement, l'équipe peut retirer un membre de… |
| `RG-01.18` | Email de confirmation d'inscription : dès qu'un membre rejoint la liste d'attente, il reçoit un email «… |
| `RG-01.19` | Fin des inscriptions : les membres en attente gardent leur priorité jusqu'à la fin des inscriptions ; une… |
| `RG-01.20` | Fin d'adhésion : l'adhésion du membre est vérifiée au moment de chaque proposition, comme le quota… |
| `CN-01` | Cas nominal : Claire et Marc sur « Dîner privé » : offre, réservation dans le délai, puis « No reply » (étapes 1–5) |
| `CP-01.1` | Cas particulier 1 : Deux annulations rapprochées : chaque place au membre suivant, avec son propre délai ; pas de seconde place pour un invité |
| `CP-01.2` | Cas particulier 2 : Invité seul annulé : aucune proposition ; remplacement d'un invité appliqué à la confirmation (RG-04.14) |
| `CP-01.3` | Cas particulier 3 : Inscriptions fermant à 20 h, place proposée à 19 h avec 2 h : délai jusqu'à 20 h, compte à rebours 1:00:00 |
| `CP-01.4` | Cas particulier 4 : Événement dépublié ou supprimé : toutes les inscriptions en « Closed », sans notification |
| `CP-01.5` | Cas particulier 5 : Plage sans notification 23 h–8 h : délai suspendu à 23 h ; place libérée à 1 h proposée à 8 h jusqu'à 10 h (RG-01.16) |
| `CA-01.01` | Sur un événement complet, un membre autorisé rejoint la liste puis la quitte ; l'ordre d'inscription est… |
| `CA-01.02` | Sans notifications autorisées, le message s'affiche et son bouton ouvre les réglages du téléphone ;… |
| `CA-01.03` | Une place membre libérée est proposée au seul premier membre en attente ; elle n'est réservable par… |
| `CA-01.04` | Le membre qui réserve dans le délai passe au statut par défaut choisi dans le back- office (par exemple «… |
| `CA-01.05` | À l'échéance sans réservation, l'inscription passe en « No reply », est conservée, le message s'affiche… |
| `CA-01.06` | Les réglages du back-office (activation, délai, textes des push, interrupteur de l'événement) s'appliquent… |
| `CA-01.07` | Aucune proposition ne part après la fin des inscriptions, ni pour l'annulation d'un invité seul. |
| `CA-01.08` | Toutes les inscriptions apparaissent dans l'onglet Participants du back-office avec leur statut ; le… |
| `CA-01.09` | La proposition d'une place et l'expiration du délai envoient le push et l'email correspondants, dans la… |
| `CA-01.10` | Un membre en attente qui atteint son quota de catégorie en réservant un autre événement est retiré de la… |
| `CA-01.11` | Un délai saisi sur l'événement remplace le délai général pour cet événement ; sans délai saisi, le délai… |
| `CA-01.12` | Dans le segment Waiting list, chaque inscription en attente affiche sa position et sa date et heure… |
| `CA-01.13` | L'inscription sur la liste envoie l'email de confirmation d'inscription, dans la langue du membre (RG-01.18). |
| `CA-01.14` | L'équipe retire, déplace et ajoute un membre dans la liste, et ajoute un membre aux participants, y… |
| `CA-01.15` | Avec une plage horaire sans notification, aucune proposition ne part pendant la plage, le délai est… |
| `CA-01.16` | Sur un événement payant : un membre qui ouvre le paiement avant son échéance garde la place pendant les 10… |
| `CA-01.17` | Un membre dont l'adhésion n'est plus active est retiré de la liste au moment de la proposition, et la… |

### 02 · Catégories d'événements et limites de participation

| Identifier | Start of the spec text |
| --- | --- |
| `RG-02.01` | Un événement en réservation in-app est rattaché à une seule catégorie, ou explicitement à « No quota » :… |
| `RG-02.02` | Le quota porte sur les participations propres du membre ; ses invités ne sont pas comptés. [Q-PS-06] |
| `RG-02.03` | Est comptée toute participation du membre à un événement de la catégorie non supprimée et dont le statut… |
| `RG-02.04` | Le décompte se fait sur la date des événements, pas sur la date de réservation. Sur n'importe quelle… |
| `RG-02.05` | Le contrôle s'applique quand le membre réserve dans l'app, y compris pour une place proposée par la liste… |
| `RG-02.06` | Une modification du quota ou de la période s'applique immédiatement aux réservations suivantes. Elle… |
| `RG-02.07` | Changer la catégorie d'un événement déjà réservé n'annule aucune participation ; les participations… |
| `RG-02.08` | Une catégorie rattachée à au moins un événement à venir ne peut pas être supprimée ; le back-office… |
| `RG-02.09` | Les catégories sont communes à tous les programmes (Paris et All Cities) ; le quota s'applique à tout… |
| `RG-02.10` | Carte « Quotas » du back-office : en tête de l'onglet des participations aux événements de la fiche… |
| `RG-02.11` | Mise en service : à la mise en production, les événements existants n'ont pas de catégorie et restent… |
| `RG-02.12` | Modification d'un événement : changer la date d'un événement n'annule aucune participation ; elles… |
| `CN-02` | Cas nominal : Catégorie « Expérience signature », quota 4 sur 30 jours : Julie bloquée le 25 mars, puis débloquée |
| `CP-02.1` | Cas particulier 1 : Quota atteint, mais un événement de la catégorie a lieu plus de 30 jours après : réservable |
| `CP-02.2` | Cas particulier 2 : Événement sans catégorie : toujours réservable |
| `CP-02.3` | Cas particulier 3 : Quota passé de 4 à 2 avec 4 participations : conservées, plus de réservation sur la période |
| `CP-02.4` | Cas particulier 4 : Réservations dans le désordre (25 mars d'abord) : le 22 mars est refusé (RG-02.04) |
| `CP-02.5` | Cas particulier 5 : Fenêtre suivante : l'événement du 2 avril est réservable (RG-02.04) |
| `CA-02.01` | L'équipe crée, modifie et supprime une catégorie selon RG-02.08, avec ses quatre champs. |
| `CA-02.02` | Un événement reçoit une catégorie et affiche le quota appliqué dans le formulaire. |
| `CA-02.03` | Le scénario du cas nominal se déroule tel que décrit, pour chacune des trois périodes. |
| `CA-02.04` | Une désinscription libère le quota ; un no-show ne le libère pas. |
| `CA-02.05` | Les invités ne consomment pas de quota. |
| `CA-02.06` | Sur la fiche d'un membre, la carte « Quotas » affiche pour chaque catégorie le même décompte que celui qui… |
| `CA-02.07` | Un événement en réservation in-app ne s'enregistre pas sans catégorie ni « No quota ». |
| `CA-02.08` | Le quota est respecté quel que soit l'ordre des réservations, sur toute période glissante (exemples des… |
| `CA-02.09` | Une participation ajoutée à la main, y compris sur un événement en chat request, compte dans le quota ;… |

### 03 · Filtres membres

| Identifier | Start of the spec text |
| --- | --- |
| `RG-03.01` | Le filtre Programme / Plan existant est un arbre où l'on coche plusieurs programmes et plusieurs plans. Le… |
| `RG-03.02` | Pour une même question, cocher plusieurs options retient les membres qui ont répondu l'une ou l'autre… |
| `RG-03.03` | Un membre qui n'a pas répondu à une question filtrée n'apparaît pas dans les résultats. |
| `RG-03.04` | L'âge est calculé au jour de la recherche à partir de la date de naissance du profil membre ; bornes min… |
| `RG-03.05` | Le compteur affiche le nombre de membres correspondant à l'ensemble des critères actifs. Les filtres sont… |
| `RG-03.06` | Le filtre de statut existant s'applique avec les filtres avancés ; par défaut, seuls les membres actifs… |
| `RG-03.07` | Les filtres avancés sont accessibles aux rôles qui voient la liste des membres. Un Membership Program… |
| `CN-03` | Cas nominal : Esther filtre les membres Paris par âge, sexe et centres d'intérêt (84 membres) |
| `CP-03.1` | Cas particulier 1 : Questionnaire modifié par Pléthore : le panneau suit les questions à choix |
| `CP-03.2` | Cas particulier 2 : Paris et All Cities cochés : questions des deux formulaires en deux groupes ; décocher retire questions et critères |
| `CA-03.01` | Les questions à choix des formulaires des programmes couverts par la sélection de l'arbre apparaissent… |
| `CA-03.02` | Les combinaisons ET et OU de RG-03.02 renvoient les bons membres, vérifiés sur un jeu de cinq membres de test. |
| `CA-03.03` | Le filtre d'âge respecte RG-03.04. |
| `CA-03.04` | La liste filtrée s'affiche en moins de 3 secondes sur le volume de membres de production. |

### 04 · Paiement des événements (carte et Apple Pay)

| Identifier | Start of the spec text |
| --- | --- |
| `RG-04.01` | Un événement est payant quand le prix par participant est renseigné. Le prix est identique pour le membre… |
| `RG-04.02` | Le montant payé est égal au prix multiplié par le nombre de places réservées en une fois (le membre et ses… |
| `RG-04.03` | Le paiement est encaissé immédiatement, sans pré-autorisation. Aucune carte n'est enregistrée : le membre… |
| `RG-04.04` | Le paiement est encaissé sur le compte marchand Adyen de l'événement, quel que soit le programme du membre… |
| `RG-04.05` | Avant d'ouvrir le paiement, l'app vérifie les places disponibles, le quota de catégorie (fonctionnalité… |
| `RG-04.06` | Dès que le paiement est validé sur l'interface de paiement Adyen dans l'app, les places sont acquises au… |
| `RG-04.07` | Si le membre valide son paiement après les 10 minutes de blocage (par exemple après une authentification… |
| `RG-04.08` | Une annulation par le membre, ou un retrait par l'équipe, ne déclenche aucun remboursement. L'app indique… |
| `RG-04.09` | L'action « Rembourser » rembourse toujours la commande entière, c'est-à-dire la totalité d'un paiement :… |
| `RG-04.10` | Le prix peut être modifié à tout moment ; le nouveau prix s'applique aux réservations suivantes et ne… |
| `RG-04.11` | Les participations payées ne sont jamais annulées automatiquement par la fonctionnalité 06. |
| `RG-04.12` | L'onglet Booking de la fiche événement est renommé « Overview », nom valable pour un événement payant… |
| `RG-04.13` | Le tunnel de participation est le même pour un événement payant ou gratuit : 1 · le membre ajoute ses… |
| `RG-04.14` | Ajout d'un invité après l'inscription. Sur un événement gratuit, l'invité est ajouté directement depuis la… |
| `CN-04` | Cas nominal : « Masterclass vin » à 60 € : Thomas paie 2 places, puis remboursement de la commande entière (étapes 1–6) |
| `CA-04.01` | Un événement sans prix se réserve comme aujourd'hui. |
| `CA-04.02` | Un événement avec prix se paie par carte et par Apple Pay, en environnement de test Adyen puis en production. |
| `CA-04.03` | Les participations sont créées en « paiement en attente » à l'ouverture du paiement et bloquent les places… |
| `CA-04.04` | Le montant et le statut s'affichent dans l'onglet Participants ; le remboursement apparaît dans Adyen et… |
| `CA-04.05` | Le paiement arrive sur le compte marchand de l'événement : celui de son programme, ou celui choisi dans le… |
| `CA-04.06` | L'onglet « Overview » affiche les places sur tout événement et, sur un événement payant, un revenu et des… |
| `CA-04.07` | Le taux de TVA saisi sur l'événement s'affiche au récapitulatif ; le programme n'a plus de réglage de TVA. |
| `CA-04.08` | Selon le réglage du programme, l'email et le téléphone des invités sont obligatoires (avec astérisque) ou… |
| `CA-04.09` | La case « Retirer aussi les participants » rembourse et retire en une seule action ; un remboursement… |
| `CA-04.10` | Un paiement validé dans l'app garde la place même si la confirmation d'Adyen arrive après les 10 minutes ;… |

### 05 · Programmation et duplication des campagnes

| Identifier | Start of the spec text |
| --- | --- |
| `RG-05.01` | Une campagne peut être programmée à une date et une heure situées au moins 15 minutes après l'heure… |
| `RG-05.02` | Une campagne programmée part automatiquement à l'heure prévue, au plus tard 5 minutes après (en pratique à… |
| `RG-05.03` | L'audience est calculée au moment de l'envoi, pas au moment de la programmation : un utilisateur entré… |
| `RG-05.04` | Tant qu'elle n'est pas partie, une campagne programmée reste modifiable (nom, audience, action, textes,… |
| `RG-05.05` | Le test sur appareil reste disponible pour une campagne programmée. |
| `RG-05.06` | « Dupliquer » crée une campagne au statut Brouillon, nommée « [nom d'origine] (copy) », avec la même… |
| `RG-05.07` | Programmer, modifier, annuler et dupliquer sont ouverts aux rôles qui peuvent aujourd'hui envoyer une… |
| `RG-05.08` | Suivi de l'envoi : quand une campagne programmée est bien partie, son auteur reçoit un email de… |
| `CN-05` | Cas nominal : Campagne « Planning de la semaine » programmée jeudi 10 h, puis dupliquée |
| `CA-05.01` | Une campagne programmée part à l'heure prévue à 5 minutes près, et ses statistiques s'affichent. |
| `CA-05.02` | Une date passée ou trop proche, c'est-à-dire à moins de 15 minutes de l'heure d'enregistrement, est refusée. |
| `CA-05.03` | Une campagne programmée se modifie et s'annule avant son envoi ; une campagne annulée ne part pas. |
| `CA-05.04` | La duplication reprend audience, action et textes FR et EN, au statut Brouillon. |
| `CA-05.05` | L'auteur reçoit l'email de confirmation d'envoi d'une campagne programmée partie, et l'email d'alerte… |

### 06 · Confirmation et annulation automatique

| Identifier | Start of the spec text |
| --- | --- |
| `RG-06.01` | L'annulation automatique ne fonctionne que si la demande de confirmation est active, c'est-à-dire si elle… |
| `RG-06.02` | Le réglage est général : il s'applique à tous les événements et à tous les membres, comme la notification… |
| `RG-06.03` | Le délai est le temps laissé au membre pour confirmer sa venue après l'envoi de la demande de confirmation… |
| `RG-06.04` | À l'échéance, si la participation est toujours au statut d'inscription par défaut (« Booked » chez Paris… |
| `RG-06.05` | Le membre peut confirmer jusqu'à ce que l'annulation soit effective. Tant que l'échéance n'est pas passée,… |
| `RG-06.06` | Les invités du membre sont annulés en même temps que lui. |
| `RG-06.07` | Ne sont jamais annulées automatiquement : les participations créées après l'envoi de la demande de… |
| `RG-06.08` | Chaque annulation automatique libère les places ; la place membre est proposée au premier membre de la… |
| `RG-06.09` | Le membre annulé est prévenu par push et par email (RG-06.13). Il peut réserver de nouveau par le parcours… |
| `RG-06.10` | Activer, désactiver ou changer le délai s'applique aux demandes de confirmation envoyées ensuite ; les… |
| `RG-06.11` | Le délai s'affiche dans la demande de confirmation grâce à une nouvelle variable %CONFIRMATION_DELAY% (par… |
| `RG-06.12` | L'email de demande de confirmation part au même moment que le push de confirmation, à chaque membre qui le… |
| `RG-06.13` | Le push et l'email d'annulation partent au moment de l'annulation automatique, au membre qui avait… |
| `RG-06.14` | Les emails partent à l'adresse email de l'utilisateur, celle de son compte de connexion (et non l'adresse… |
| `RG-06.15` | La confirmation se fait dans l'app, sur la fiche de l'événement, comme aujourd'hui. Avec l'option Liens… |
| `RG-06.16` | Le titre et le contenu de chaque email sont obligatoires dans chaque langue : des textes par défaut (voir… |
| `RG-06.17` | Les emails reprennent l'expéditeur et le modèle des emails existants du programme, sans image. |
| `RG-06.18` | Plage horaire sans notification : la plage du programme du membre (RG-01.16) s'applique aussi à cette… |
| `RG-06.19` | Interrupteur par événement : quand l'annulation automatique est activée dans les réglages, le formulaire… |
| `RG-06.20` | Rappel avant l'échéance : quand le rappel est activé, un push et un email de rappel partent, un délai… |
| `CN-06` | Cas nominal : Demande de confirmation 2 jours avant, délai 8 h : Sophie confirme, Paul est annulé, sa place va à la liste |
| `CP-06.1` | Cas particulier 1 : Réservation après l'envoi des demandes : créée directement « Confirmed », jamais annulée (RG-06.05) |
| `CP-06.2` | Cas particulier 2 : Interrupteur « Annulation automatique » de l'événement désactivé : demande sans délai, aucune annulation (RG-06.19) |
| `CP-06.3` | Cas particulier 3 : Délai d'envoi réduit sous le délai d'annulation : enregistrement refusé par le back-office |
| `CP-06.4` | Cas particulier 4 : Push non remis : l'email de demande le double, l'annulation s'applique (RG-06.12) |
| `CA-06.01` | Le réglage s'enregistre dans les bornes du tableau Réglages et refuse un délai supérieur au délai de… |
| `CA-06.02` | Le scénario du cas nominal se déroule tel que décrit, avec un délai réduit pour le test. |
| `CA-06.03` | Les exclusions de RG-06.05 et RG-06.07 sont respectées : seule une participation encore au statut… |
| `CA-06.04` | L'annulation automatique déclenche la proposition de la place à la liste d'attente et l'envoi du push et… |
| `CA-06.05` | Les deux emails et le push d'annulation se modifient dans le back-office en français et en anglais. |
| `CA-06.06` | La demande de confirmation envoie le push et l'email simultanément, y compris à un membre sans notifications. |
| `CA-06.07` | L'annulation automatique envoie le push et l'email d'annulation ; une annulation manuelle n'en envoie pas. |
| `CA-06.08` | Les variables sont remplacées ; le lien de l'email de demande ouvre la fiche de l'événement dans l'app… |
| `CA-06.09` | Un interrupteur « Annulation automatique » désactivé sur un événement empêche toute annulation automatique… |
| `CA-06.10` | Le push et l'email de rappel partent au délai réglé avant l'échéance, seulement aux membres qui n'ont pas… |
| `CA-06.11` | Avec une plage horaire sans notification, l'échéance est repoussée de la durée de la plage et aucune… |

### 07 · Statistiques des événements

| Identifier | Start of the spec text |
| --- | --- |
| `RG-07.01` | Indicateurs, pour la sélection des filtres : inscriptions sur liste d'attente, places proposées et… |
| `RG-07.02` | Filtres cumulables : période (sur la date des événements), programme (Paris et All Cities sont ainsi… |
| `RG-07.03` | Classement des membres : un tableau trié par défaut par nombre d'annulations automatiques, triable par… |
| `CA-07.01` | Chaque indicateur correspond aux données de test du lot (listes d'attente, annulations, refus,… |
| `CA-07.02` | Les filtres se cumulent et le classement des membres se met à jour en conséquence. |

### 08 · Liens directs vers les événements

| Identifier | Start of the spec text |
| --- | --- |
| `RG-08.01` | Chaque email de la liste d'attente (place proposée, délai dépassé, confirmation d'inscription) et de la… |
| `RG-08.02` | Si le lien est ouvert sur un appareil où l'app n'est pas installée, il renvoie vers la page de l'app sur… |
| `CA-08.01` | Sur iPhone et sur Android, le lien d'un email ouvre la fiche de l'événement dans l'app ; sans l'app, il… |

### Scénarios croisés

| Identifier | Start of the spec text |
| --- | --- |
| `CX-01` | Une place se libère pendant la plage horaire sans notification : aucune proposition n'est envoyée ; la… |
| `CX-02` | Un membre accepte une place, paie dans l'app, et la confirmation d'Adyen arrive en retard : la place reste… |
| `CX-03` | L'équipe ajoute manuellement un membre qui a atteint son quota : l'ajout est possible après confirmation… |
| `CX-04` | Un membre dont l'adhésion prend fin est en liste d'attente : il sort de la liste et ne reçoit plus de… |
| `CX-05` | Parcours complet sur un événement payant complet : un membre annule sa participation ; la place est… |
| `CX-06` | Annulation automatique puis liste d'attente, sur un événement gratuit : la participation d'un membre qui… |
