# Schedule Sandbox – notes for Claude

Web app for Católica Lisbon Master and undergraduate students (one site each, see below) to build a weekly timetable by
combining courses and choosing sections. The owner is not a developer: explain
changes in plain language.

**Wording:** always write "Master" (never "Master's") and "Program(s)" (never "Programme(s)")
in anything users or readers see: UI text, messages, templates, docs. Internal code names
(`programmeOf`, the `programme` filter id and saved setting) are kept so saved choices still work.
Say "overlap" (never "clash") in anything users see; internal names (`clash`, `findClashes`) stay.

## Tech constraints
- Plain HTML, CSS and JavaScript. No frameworks, no build step, no npm.
- Must work by opening `index.html` directly (file://). That is why the data is
  a `.js` file (`window.SCHEDULE_DATA = …`) and not JSON loaded with `fetch`.
- SheetJS is vendored in `vendor/xlsx.full.min.js` (0.20.3, Apache-2.0). Only
  `admin.html` loads it; the student page doesn't need it.
- Look follows the **Católica-Lisbon SBE Brand Guidelines 2026 (v2.3)**, with the layout
  structure of the Master Programs study plans (header bars, flat blocks; no colour legend under the timetable):
  - Institutional Blue `#0061FF` = main colour (header, bars, buttons, links, day headers).
  - Master purple `#B78BFC` (`#946FF1` on white, digital) = accent (header line, tags, notes, focus).
  - Complementary black `#131313`, grey `#F3F3F3`, white. Course colours = brand program
    colours as stripe + light tint (see `COLORS` in `js/student.js`). Overlaps use brand raspberry `#CC4A59` (text in the darker `#A93445` for readability), brand orange `#ED9438` is kept for warning banners (no orange highlighting of consecutive exam days); removing a course (Remove ✕, the × on blocks, drag-to-remove) uses black `#131313`.
  - Never use the logo's Bright Blue `#003CA5` outside the logo. No navy/gold (old identity), except a lighter brand navy `#22409E` for mandatory courses (owner's choice, Dec 2026).
  - Typeface Barlow, vendored in `vendor/fonts` (SIL OFL). Handwriting: Caveat (`vendor/fonts/caveat.woff2`,
    variable weight, latin subset, SIL OFL), used only for the draft stamp.
  - **Draft look** (owner's choice, "sketch C"): dashed timetable grid (dashed hour lines and day
    lines, straight, not wobbly) and a tilted hand-drawn **DRAFT stamp** in Master purple like the Beta tab (`--purple` #B78BFC; the draft name in `--purple-ink` #946FF1 for legibility) in the timetable toolbar, to
    the right of the buttons; it also prints, top right (CSS at the end of `styles.css`). No marker
    underlines (removed by the owner).
  - Logo: the version **with the seal** (owner's choice): `assets/logo-clsbe-seal-white.svg` on blue
    (brand pack `SVG/Logo CLSBE_Horiz_white_selo.svg`; colour version `assets/logo-clsbe-seal.svg` =
    `Logo CLSBE_Horiz_selo.svg` for white backgrounds). 240 px wide, 190 px on phones (the wordmark's
    150 px minimum); below 520px the logo sits on its own row above the title. The seal-less files
    (`logo-clsbe*.svg`) are kept but unused. Don't recolour, distort, outline or crowd it.
  - Browser-tab icon (owner's choice, "A"): the seal alone, white on a rounded Institutional Blue square,
    `assets/favicon.svg` (the seal's paths from `logo-clsbe-seal-white.svg`); `assets/apple-touch-icon.png`
    (180 px, square corners) for phone home screens. Linked in the `<head>` of all six HTML pages.
- Must stay mobile friendly (timetable shows one day at a time with day tabs below 860px).
- **Light / dark theme** (`js/theme.js`, loaded in `<head>` of both pages): a "Dark"/"Light" tab on the
  purple header line, left of "Beta version" (icon only below 520px). Default = the device setting; the
  student's choice is saved in localStorage `scheduleSandbox.theme` (preview) or the Studio tools' shared `studio-theme` (new versions). Dark colours are token overrides
  under `:root[data-theme="dark"]` inside `@media screen` at the end of `styles.css`, so **print is always
  light**. Brand blue and Master purple stay; course tints become `color-mix` of the course colour with
  the dark surface. Use tokens, not hard-coded colours: `--text` for text (`--ink` stays black for text on
  purple), `--blue-ink` for blue text/links, `--remove`/`--on-remove` for removing a course, `--page` for the page.

## Two sites: Master and Undergraduate
Each site lives in its own folder with its own pages and data; code, styles, fonts and logos are
shared from the root, so a fix reaches both. `master/` = Master Programs, `undergraduate/` =
Undergraduate Programs. The root `index.html` and `admin.html` only redirect to `master/` (old links keep working).
- Each page sets `<html data-site="master|undergraduate">`; `js/site.js` (loaded first in `<head>`) turns
  that into `window.Site`: localStorage key prefix (Master keeps the original `scheduleSandbox.*` keys;
  undergraduate uses `scheduleSandbox.ug.*`, so drafts and previews never mix; the theme and GitHub
  token are shared), exam cycle (MSc / UG), how exam seasons are named, and the empty-timetable hint.
  Publish writes to `<site id>/data/…`. Site differences go in `SITES` there, not in `if` checks scattered around.
- **Undergraduate differences** (owner's choices): accent = brand **Verde Licenciaturas `#6CC9CC`**
  (brand book p. 30; the national colour is used when national and international programs appear
  together) with `#1F7F82` on white — the `--purple*` tokens are overridden under
  `:root[data-site="undergraduate"]` at the end of `styles.css`. Program filter like Master (added Nov 2026,
  owner's choice): programs from StudentGroup (year and section dropped); electives (`ELEC_UG`, no program
  of their own, over half the courses) are their own choice "Undergraduate Electives", not shown under
  every program. **PPE is never in the dropdown** (owner's choice, `hiddenPrograms` in `js/site.js`; its
  courses still show under "All programs"). Exams = planner **Cycle UG**, all three seasons (Midterms,
  Endterms, Final Exams) shown **with the planner's names**, because Endterms and Final Exams fall in the
  same trimester. No pre-enrolment sentence. Wording: "Undergraduate Programs".
- **Exchange** (owner, 11 Dec 2026, testing on undergraduate first): Bullet group `Exchange Ug` (added to a course's
  StudentGroup list, e.g. `Y2_IUP_BA_SECTION_1,Exchange Ug`) → `programmeOf` gives `EXCHANGE`, shown as **"Exchange"** in
  "Your program", so exchange students see the courses open to them. **Master is ready too** (owner, 22 Dec 2026): add the group `Exchange Msc` to the courses in Bullet (`Exchange_MSc` and `MSc Exchange` also count) and "Exchange" appears in the
  program list after fetch + publish; nothing shows while no course has the group. Left out of the program names added to same-name courses (`nameNote`). With "Exchange" chosen there are no steps (owner, 17 Dec 2026): no Mandatory/Electives arrows; the sentence under "Your program" reads "Select your courses from the list below." (owner's words); then Period and the list; the student stays on step 1 (`isExchange()` in `js/student.js`; ticked courses still go in `fixed`), and they are shown as **electives** (owner, 17 Dec 2026): elective colour, no padlock, × to remove (`entry.mand` = shown as mandatory; `.step1.exchange` swaps the `--mand*` tokens for `--elec*`).
- **Title resets** (owner, 11 Dec 2026): "Schedule Sandbox" in the header is a link (`#home-link`, `href="./"`); clicking
  it does what Clear all does plus back to the start (no program, step 1, search and filters empty, top of page), with
  the same "Draft cleared · Undo" toast (Undo also brings the program back). Other drafts are kept. It looks exactly like the title: no underline on hover (owner). `clearAll(reset)` in `js/student.js`.
- Undergraduate groups look like `Y1_LIC_GEST_SECTION_2`, `Y2_IUP_BA_SECTION_REOFFER_1`, `Y1_PPE`;
  `programmeOf` drops the year and section → `LIC_GEST`, `IUP_BA`, `PPE` (names in `PROGRAM_NAMES`, shown on the admin page).

## Current versions (preview removed 10 Dec 2026)
- The November 2026 preview (`preview/master/`, `preview/undergraduate/`, own code in `preview/js/`, `preview/css/`) was
  deleted on 10 Dec 2026 (owner); it is in git history if ever needed (before that commit).
- `master/` and `undergraduate/` (the student addresses) = the **only versions**: they
  started as a copy of the November preview (its `student.js` and `styles.css` became the root `js/`/`css/`), and the
  Automation Studio design system (`01_PROJECTS\Design System\automation-studio-ds`) is applied here.
  Students see these addresses, so every push is visible to them. Admin pages use the same root code
  (checked 4 Dec: upload, Bullet load, "Preview in the student view").
- **Design system on the new versions** (owner's choices, 4 Dec 2026; Sandbox is for students, so it may
  differ from the staff tools): DS colours (white page, `#DADADA` borders, `#595959` muted, green `#0A8269`,
  blue focus ring 2px at 2px), corners 4px controls / 8px containers, DS dark theme (charcoal `#18191C`,
  cards `#212226`, header `#1E1F23`, blue `#3E98FF` fills with dark text: tokens `--on-blue`, `--header`,
  `--on-header`), ThemeToggle (32px square moon/sun button at the header's top right, D key; same saved key),
  small labels in **Geist Mono** uppercase (`vendor/fonts/geist-mono.woff2`, SIL OFL), **footer for launch (owner, 9 Dec 2026): only "© Católica-Lisbon SBE 2026"; the ">_ Automation Studio" part is removed until Automation Studio is launched** (to bring it back, restore the `sc-studio` span from git history, commit 9a43314), StudioCredit footer
  line "Brought to you by >_ Automation Studio © Católica Lisbon School of Business and Economics 2026"
  (**no email**, `js/studio.js` scrambles the name; the >_ sits in its 16px blue square, white on `#0061FF`, as the favicon, owner 05/12/2026), and DS motion (new tile pops in, "Added" draws its
  check, a new overlap block pulses once, menus grow in, toast slides up; nothing moves under reduced
  motion). Not taken: ToolHeader breadcrumb/version, legend, DS overlap colours, ">_" favicon.
- New versions only: the **draft stamp** is the preview's hand-drawn box again, in dark blue `#22409E` (light blue `#A9B8EC` in dark; owner, Dec 2026) (owner, Dec 2026; default name "Draft 1", then "Draft 2"…; older "Draft name" saves are renamed so); "Clear all" (both sites) also clears the locked program courses, **the program choice** (and Year) and returns to step 1 (owner, 21 Dec 2026); Undo restores them all; with only a program chosen it still clears it;
  subtitle "Plan classes and exams, compare
  options, avoid overlaps." + bold "This tool is for planning only: you still need to enroll on Fenix." (owner's words); the overlap summary banner
  sits **under** the timetables; there is **no exam-overlap banner** (the exam list and tiles already show
  same-day exams in red).
- **Header like the Studio tools** (DS ToolHeader layout, owner's choice, 4 Dec 2026, all four pages): logo
  (200px) alone on top; the theme toggle at the bottom right of the header box; "Schedule Sandbox" left-aligned with square mono tags
  (the program, "Admin" on admin pages, "Beta" filled in the program colour); the description right under it (no white
  line, owner: too much with the program line); the **4px program line** under the header (green on Undergraduate, purple on Master) stays to tell the
  sites apart. No breadcrumb or version. The old "Beta version" tab on the line is gone.
- **Trimmed page (both sites, `trim` in `js/site.js`, Dec 2026, owner: "only what's needed, like
  Japanese design"):** quiet section titles (mono label over a thin blue line, no blue bars); "Weekly timetable"
  as the timetable title; header text as on Master (below); Print / PDF and Clear all stay as
  buttons beside the stamp (owner put them back); search and a Period dropdown always shown (owner, Dec 2026); no Program filter in the course list (removed by the owner: step 1 already picks the program); tiles show
  short name and section only (full name on hover, exams only in the exam lists); the banner appears only
  when something is wrong (overlaps, missing sections); no "Press + Add…" hint; no "Times to be confirmed" (removed by the owner); no "No exam date found for …" line; footer "**Disclaimer:** This is a beta planning tool, not an enrollment platform. Your drafts are saved only in your browser, are visible only to you and do not replace your enrollment on Fenix. Timetables and exam dates are subject to change. Always confirm the information on the official platforms." (owner's words), shown quietly (mono "DISCLAIMER" label, muted text, no tinted band); step 1 says
  "Choose your program above, then tick your MANDATORY courses and section, then go to ELECTIVES." on undergraduate (owner 7 Dec 2026) (no pre-enrolment there) (Master, owner 7 Dec 2026: "Choose your program above, then tick the MANDATORY courses and section in which you were pre-enrolled, then go to ELECTIVES." — the capitalised step names become small mono buttons in the step colours (no underline, no background, owner): pointing at one fills its arrow with the step colour; the arrows stay in line (no lift), clicking opens that step, `step1Intro` in `js/site.js`); Undergraduate step 1 (`byYear` in `js/site.js`, owner 9 Dec 2026): mandatory courses ordered by **year** (Y1_/Y2_/Y3_ of the student groups of the chosen program, the earliest if several), headings "1st year · Semester 2", and a **Year** filter (All years / 1st year…) before Period, side by side under the arrows (`#my-year`, saved as `year`; only shown when the program has more than one year); no course counts in the course-list headings (step 1 periods "TRIMESTER 3", step 2 "ELECTIVES", "OTHER COURSES"; owner, 9 Dec 2026); step 1 order (owner, 9 Dec 2026): Your program, the sentence, the arrows, Period, the list (Program in `#step1-fields` with the moved `#step-tip`, Period in `#step1-period` under `#stepper`); step 2 order (owner, 23 Dec 2026): the "All courses" title, the tip, the arrows, Suggest an elective (`#suggest-bar`), Period (`.filters-period`), Search (`.filters`), the list; in step 2, both sites: "After selecting the Electives, print your draft or save it as a PDF. Have several options ready for your enrollment day." (`step2Intro`) Master has the same trimmed page since 5 Dec 2026.
- **Master = same new design (owner, 5 Dec 2026, "apply the same changes to master"):** `master/index.html` is the
  undergraduate page with `data-site="master"` and the "Master Programs" tag; `js/site.js` gives master the same flags
  (`twoSteps`, `trim`, `typeColors`, `fullNames`). Mandatory courses are **navy `#22409E`** (brand navy `#05217F` lightened, owner) on both sites (white text);
  electives take the site colour: **Master purple `#B78BFC`** on master, **Verde Licenciaturas `#6CC9CC`** on undergraduate (owner, Dec 2026). The new-design CSS uses `[data-site]` (both sites); only the accent
  tokens (`--purple*` green on undergraduate, `--elec*` purple on master) differ. Electives on master = `ELEC_MSC_MAN`.
- **Two steps (both sites since 5 Dec; first built on undergraduate, `twoSteps` in `js/site.js`, Dec 2026):** step 1 = the student picks their
  program (and a Period dropdown, the same choice as step 2's) (or "All programs": every program's courses) and ticks the program courses Student Affairs enrolled them in, with their section (a missing
  section blocks going on); those courses are **locked** (padlock, no ×, not draggable) and shared by
  **every draft** (`fixed`, `myProgram`, `step` in the saved data). Step 2 = course list (a **tick box** on each card instead of "+ Add", owner's choice; ticking a course with several
  sections shows them, added on pick; unticking removes) with "Electives"
  first, then "Other courses" (a course can be compulsory in one program and elective in another).
  The panel is titled "All courses" (drafts panel: "Your drafts"; chips panel: "Your courses and sections", owner); the stepper shows two chevron arrows ("Mandatory" navy → "Electives" in the site colour, no numbers; current and finished steps filled in their colour; a finished Mandatory step shows a padlock after the word, an open padlock while choosing; every padlock (chips, blocks, exam chips) follows it: open in step 1, closed in step 2 (owner); the colours of their
  timetable blocks); elective cards use the same template as the step-1 rows (ticked = white, outlined in the elective colour).
  No "Lock and add electives" button (owner). Motion "D": when the page opens the two arrows slide in one after the
  other, then stay still (owner tried a progress fill and a sweep, rejected). Labels in mono capitals, fixed 40px height. Clicking Electives goes on (blocked while a section is missing; hover text "Lock your mandatory courses and go to Electives"); the step 1 link reads "I have no program courses: go to Electives" (plain word, owner); two courses with the same name show their program(s) in the course lists (`nameNote`); each arrow opens its own step, like the instructions (owner, 7 Dec 2026; it used to be a lock switch, which confused users): Mandatory = back to step 1 (unlocks), Electives = step 2 (locks, same missing-section check); the current step does nothing (no pointer), pointing at the other fills it in its colour; in step 1 the open padlock on Mandatory (only the padlock, not the arrow) locks the mandatory courses and opens Electives (`.step-unlock`, pointer + small hover, owner 11 Dec 2026); hover texts say "You are here…" / "Go to Electives (your mandatory courses get locked)" / "Back to Mandatory: unlock and change…".
  The steps are called "Mandatory" and "Electives"; the ✓ Mandatory tab reopens step 1. Mandatory courses show a padlock;
  in step 1 they also get a × (chips and blocks) to remove them, in step 2 they cannot be removed. In step 1 an unticked course can also be dragged onto the timetable
  (ticks it), and a mandatory block dragged back to the list removes it. A ticked or dropped course with several sections
  shows its sections as a list (as in step 2, `state.pickFixed`, not saved) and is added only when a section is picked; the first section shows dashed on the timetable straight away (both steps); pointing at one shows it dashed on the timetable; after picking, a button with the chosen section opens the same list again to change it (`state.editFixed`), with the dashed preview (owner); clicking the course name does the same (only the tick box unticks); the current section is highlighted in the type colour and marked "Your section". Step 2 does the same for added electives with several sections (section button on the card, name click; `state.editSel`, not saved). Step 2 has a **"Suggest an elective"** button above the electives (owner, Dec 2026), in its own `#suggest-bar` outside the list so it stays in place while only the courses scroll (on phones it sticks under the tabs; owner, 22 Dec 2026): it opens a box with one elective section that fits (not added, in the chosen period, no overlap in the reference weeks, no exam on the same day as one of the student's), shown dashed on the timetable, with Add and Another (walks through every fitting section, shuffled once per visit; `state.suggest`, not saved). Fixed rules in the browser, no AI.
  **Colours by type** (`typeColors`): mandatory courses navy `#22409E`, electives
  in the site colour (purple on master, green on undergraduate; owner tried orange and pink first) (blocks, chips, exam chips, steps, list; tokens `--mand*`/`--elec*`; blue only for buttons and commands), instead of one colour per course; overlaps stay red.
  **Chips and solid blocks** (owner's choice "B + 2", Dec 2026, CSS at the end of `styles.css`): "Your courses"
  are grouped by period (owner's choice "B"): one column per trimester like the grids (stacking where they stack), semester courses once in a row "Semester 1 · Both trimesters" across; a course appears there only once its section is picked; a saved course whose section is no longer offered sits in an orange "⚠ Choose a new section" box on top (dashed chip with its section dropdown and ×, owner); the groups hold outlined chips (short name + section, ⚠ and red outline on overlap, lock or ×); grid blocks are
  filled with the type colour (text colour = third value in `TYPE_COLORS`), overlapping blocks raspberry stripes (`#CC4A59`/`#B83E4D`, owner's choice "E").
  Exam chips look like the "Your courses" chips (outlined in the type colour, same padlock/× rule, red outline on a same-day exam; the ⚠ only on the date).
  Blocks show the **full course name** (`fullNames` in `js/site.js`, up to two lines, 11px) with the **section** (shift number, e.g. TP1) on its own line under it (`.ev-sec`, owner, 7 Dec 2026).
- Some notes below describe the old pages (e.g. "added courses pinned at the top"); the preview and new versions differ:
  "Your courses" tiles above the timetable, and added courses also stay in the course list with a black
  "Added ✓" / "Remove ✕" button; section lists never grow wider than the course card. Subtitle, in bold:
  "This does not replace your enrollment on Fenix." (owner's words) under the original subtitle "Plan your classes and exams, try different schedule options, and avoid overlaps before enrollment."
  (only the bold line on phones; both lines when printed). Footer note (owner's text, lines balanced with
  `text-wrap: balance`): "**Disclaimer:** Schedule Sandbox is a beta planning tool, created for your convenience. … The timetables shown are not
  binding and may change later."
- **Printing**: one A4 landscape page per part: page 1 = compact header + both trimester grids
  (blocks 56px, names 13px); page 2 = exam lists, overlap/exam warnings (moved after the grids), course list,
  disclaimer. While printing, the page title (which the browser prints at the top of each page) is "Católica Lisbon School of Business and Economics" (owner). The course list has a "Your courses" heading ("Your courses and sections" on the new versions). New versions (owner, Dec 2026): mono "WEEKLY TIMETABLE" title over a thin blue line with the draft stamp at the right (no "My timetable" line, the draft name is only in the stamp); "Your courses" = one line per course with a 3px bar in its type colour, the section in a small mono box and day/time/room muted below. Printout in line with the Sandbox DS (owner, 9 Dec 2026, CSS block at the end of `styles.css`): exam list headings like the other section titles (mono over a thin blue line) and naming their trimester ("Exams · Trimester 1", `.print-term`, print only, since the grids are on page 1), 8px corners and `#DADADA` lines, an overlap box as readable as on screen (11px), and the disclaimer followed by the credit line (now only "© Católica-Lisbon SBE 2026") at the end of page 2. Checked with headless Chrome print-to-PDF: two pages on both sites. The phone rules also apply when printing, so the print CSS forces the timetable to show
  (it was hidden in Chrome, which printed only the header). Checked with Chrome "print to PDF".

## Undergraduate enrollment by section (live since 28 Dec 2026, owner)
- `site.bySection` + `sectionIntro` in `js/site.js` (undergraduate only); code in `js/student.js`: `sectionChoices`,
  `sectionOption`, `yearShifts`, `chooseSection`, `#my-section`; saved as `section`. Drafts saved before this open on the matching
  section, or on "No section" with their courses untouched.
- Years 1 and 2: "Your section" under "Your program" lists the groups `Y1_IUP_BA_SECTION_1`… by year; choosing one adds
  all its courses with that section's classes (fixed class, can be unticked, no change of section per course). Year 3 (no
  sections; owner, 28 Dec 2026) = every shift of the chosen program's 3rd-year courses is shown straight away, without ticking first
  (`yearShifts`: only shifts whose groups include `Y3_<program>`); clicking one adds it, clicking another changes it. "No section" = each course by hand, as today. Retaken courses (`_SECTION_REOFFER_`) sit under "Other courses".
  Not shown for All programs or Exchange. The Year filter is hidden when there is a section list.
- To go back (the owner wanted this possible): remove the `bySection` and `sectionIntro` lines and bump the `?v=` version; the
  Year filter and course-by-course ticking return and drafts keep working. The showcase has it too (its `SCRUB` drops
  "as in Fenix"; if you remove the lines, remove that entry).

## Showcase (demo version, owner 19 Dec 2026)
- Public demo for the Automation Studio portfolio: repo `catolica-lisbon-sbe/schedule-sandbox-showcase`, live at
  https://catolica-lisbon-sbe.github.io/schedule-sandbox-showcase/master/ and `/undergraduate/` (`index.html` forwards to master).
- **Generated, never edited by hand:** `python scripts/build_showcase.py` rebuilds `Showcase/` (its own git repo,
  git-ignored here) from the current root `css/`, `js/`, `assets/`, fonts and the two student pages; then commit and push
  inside `Showcase/`. Rebuild after design changes so the demo matches the real tool.
- Made-up data in the script: real course names, invented sections/times/rooms/exam dates, chosen so a visitor finds
  overlapping classes and same-day exams (e.g. MSc Business Analytics with FinTech or Strategy in the Age of AI TP1;
  IUP Business Administration 2nd year Section 1 with Sports Economics TP1; 3rd-year shifts that overlap each other).
  Undergraduate demo by section since 28 Dec 2026: 1st and 2nd year sections, 3rd-year shifts. Add new demo courses at the end of the list (codes follow the order).
- Owner's choices: student pages only (no admin); a "Demo version" tag in the title row (white, after Beta); **starts
  empty** like the real Sandbox (the example draft was dropped); footer note "Demo version: …"; no Fenix sentence in the
  header; the Automation Studio footer of the other Studio tools (">_ AUTOMATION STUDIO   © Católica-Lisbon SBE 2026   ✉");
  opens **light**, or in the theme given by the link (`?theme=dark|light`, which the portfolio's demo links add), before any
  saved choice. Saved data uses its own keys (`scheduleSandboxDemo2.*`, `js/demo.js` in the showcase), never mixed with
  real drafts on the same github.io address. No names of real systems on public pages (the portfolio and the demos).

## Files
- `master/index.html`, `undergraduate/index.html` + `js/student.js` – student screen.
- `master/admin.html`, `undergraduate/admin.html` + `js/admin.js` – (not linked from the student pages, owner's choice; `noindex`) upload, summary/warnings, preview, **Publish to students**, data file download, Excel template.
- `js/site.js` – which site a page belongs to (see above).
- `scripts/fetch_bullet.py` + `.github/workflows/fetch-bullet.yml` – fetch from the Bullet API (see below).
- `<site>/data/bullet-draft.js` – last fetch from Bullet, a draft for the admin page (written by the GitHub task).
- `js/parser.js` – **all timetable data rules**, shared by both screens. Change rules here only.
- `js/theme.js` – light/dark switch, shared by both screens.
- `js/dialog.js` – the site's own small windows (owner, 23 Dec 2026), after the DS ConfirmDialog: `Dialog.confirm / ask / tell`.
  Used for rename / delete draft, the 10-draft limit, and on admin Publish, Clear published data, remove token, preview not saved.
  Never use the browser's `alert` / `confirm` / `prompt`. Removing = black button (red stays for overlaps); Cancel is focused first.
  The browser's own Print window can't be restyled; the owner left Print / PDF as it is.
- `js/exams.js` – **all exam rules** (reading the planner, name matching, clashes), shared by both screens.
- `<site>/data/timetable-data.js` – the published timetable (cleaned rows). Replaced by the admin, never edited by hand.
- `<site>/data/exam-data.js` – the published exam calendar (`window.EXAM_DATA`: periods + exams). Same rule.
- `css/styles.css` – all styling, including print.
- `assets/` – official logos (SVG, from the brand pack).
- `.claude/launch.json` – local preview server (`python -m http.server 8123`) for testing.

## Data rules (input: "Bullet extraction" export, .xlsx or .csv)
Columns used: ModuleName, ModuleAcronym, ModuleCode, Typology (T, PL, TP, O, S),
SectionName, StudentGroup, Unit (e.g. S1, T2), Classroom, WeekdayName, StartTime,
EndTime, Week, Annotations. Other columns are ignored. Headers match case-insensitively.

- One row = one weekly session. Courses are grouped by **ModuleCode**, sections by
  **SectionName + trimester** within a course (trimester = Unit T1–T4; S1/S2 count as none).
  A section can have several sessions per week.
- **Course + term**: Bullet reuses section names across trimesters (Business Ethics TP1 in T1 and
  TP1 in T2 are different editions). A course taught in several trimesters offers one choice per
  section per trimester ("Trimester 1 · TP1", trimester shown first, option id `TP1@T1`); pairing happens within a
  trimester only. Single-edition courses keep plain ids (`TP1`, `PL1-A`).
- **Pairing (decided by the admin, never by the student)** happens only in courses that have PL sections:
  - The lecture typology is `T`; if the course has PLs but no T, `TP` plays that role (e.g. Macroeconomics: PL1 + TP1).
  - A lecture row whose Annotations mention PL section names (e.g. "For PL-G1, PL-G2 and PL-E1.") is paired with those PLs.
  - A PL row whose Annotations mention lecture section names (e.g. "PL1 is paired with TP1.") is paired with those too
    (owner, 17 Dec 2026). Pairing notes on either side are not shown to students. A PL note that names only PLs (e.g. an old
    "PL1 is paired with T1" after T became TP) is hidden too; it gets a warning only if the PL ends up unpaired.
    Name matching is exact-token: "PL1" does not match "PL1-A" or "PL10".
  - A PL not mentioned in any note is paired with the lecture section(s) that have no pairing note (usually the single T).
  - If several lecture sections have no note, PLs are matched by section number (PL1-A → T1) and the admin gets a warning. (The 2026/27 sample has no notes, so Business Research Methods and Marketing Research rely on this.)
  - If no match is possible, the PL is offered on its own and the admin gets a "not paired" warning.
  - The student picks one PL; its paired lecture(s) come with it. Option id = PL section name.
  - Lecture sections paired with no PL, and other typologies in a PL course, are not offered (warning).
- Courses with no PL sections (TP, O, S…) offer one option per section.
- Annotations that are not pairing notes (e.g. "Online course…") are shown to students.
- **Week** is a comma-separated list of Mondays (YYYY-MM-DD; dd/mm/yyyy and Excel dates also accepted).
  Real class date = that Monday + weekday. Skipped weeks (holidays) are simply absent;
  T2 units start mid-semester. A non-Monday date is moved to its Monday with a warning.
- **Full schedules**: the file may have one row per class date (all weeks). Rows of the same section
  with the same weekday, times, room and Unit are merged into one session with all their weeks
  (warnings appear once per slot), and the published file merges rows that differ only in Week
  (`mergeWeeks`).
- **Overlap**: two sessions overlap only if same weekday AND times overlap (back-to-back is fine)
  AND they share a **reference week** (see Trimesters). Clashes in other weeks are not shown (owner's choice).
- Admin warnings: unpaired PL, auto-paired by number, unpaired lecture, times outside 08:00–21:30
  (kept, clipped in the grid), non-weekday rows (skipped), invalid times, missing values, duplicates,
  same code with different names. The missing-value warning names the course, section and time, so it can be found in Bullet (owner, 22 Dec 2026). Errors (missing columns, no usable rows) block applying.
- Program filter: StudentGroup with the class/group suffix removed
  (`MP_Man_SEI_S1_PA` → `MP_Man_SEI`, `MSc_Econ_1` → `MSc_Econ`; finance tracks are two programs (owner, 22 Dec 2026): `MP_Fin_2_Intl_A/_B` → `MP_Fin_Intl` "Intl MSc Finance", the others
  (`MP_Fin_1_PE`, `MP_Fin_3_FinMkts`, `MP_Fin_4`, `MP_Fin_5_CorpFin`) → `MP_Fin_MSc` "MSc Finance"; Semester 1 groups like `MP_Fin_S1_PA` don't say which, so they stay `MP_Fin`; `ELEC_MSC_FIN` = "Electives in Finance",
  an elective group like every `ELEC_*`), shown with the full names in
  `PROGRAM_NAMES` (`js/parser.js`, names given by the owner, e.g. `MSc_Econ` → "MSc Economics").
  A code not in that list shows as the code and the admin gets a warning to send its name.
  Period filter = Unit (`S1` → "Semester 1 (S1)", `T1` → "Trimester 1 (T1)").

## Trimesters (one grid each)
- `computeTerms` in `js/parser.js`: semester 1 = Units S1/T1/T2 → Trimester 1 and 2; semester 2 =
  S2/T3/T4 → Trimester 3 and 4. A trimester's dates = weeks of the courses tagged with it; if one
  trimester has no courses, it is the semester's other weeks before/after (flagged "inferred" on the
  admin page). A semester with only S courses is one "Semester n" grid.
- **Reference week** (one per trimester): the planner grids, course cards, overlaps and "fits/overlaps"
  show only the classes of that week; the .ics has every week. The admin picks it in a dropdown under
  each trimester in the summary (weeks listed with their number of classes). Default = **first full
  week** = first week with ≥ 90% of the classes of the trimester's busiest week (`setReferenceWeeks`).
  Saved in the data file as `referenceWeeks: { T1: 'YYYY-MM-DD', … }`; a new upload keeps the
  published choice when that week still exists. Students see "Trimester 1 · reference week", no date.
  Course cards list a section's classes in the reference weeks, one line per slot.
- The timetable shows **one grid per trimester** (headed "Trimester 1", "Trimester 2"), side by side when
  there is room, one above the other otherwise (always side by side when printed). A class appears in
  every trimester grid it has weeks in (semester courses in both). No trimester dropdown.

## Exam rules (input: Integrated Exams Planner, .xlsm/.xlsx)
- Read the **ExamData** sheet (header row found by its labels, not by position): Period ID, Cycle,
  Season, Date, Course. Keep the site's cycle only (**MSc** on master, **UG** on undergraduate). One exam per Period + Date + Course (the planner
  repeats it per program/track). Season date ranges come from the **Periods** sheet (MSc, Active ≠ No;
  up to 3 ranges); a season without a Periods row uses its first–last exam date. Macros never run.
  If there is no ExamData sheet, any sheet with Date and Course columns is used.
- No course codes in the planner, so exams link to timetable courses **by name**, ignoring case,
  accents, `&`/`and`, punctuation/hyphens, text in brackets (`(IMSc)`) and a final "s" on words.
  "Language Courses" maps to every course whose name contains "language" or "extensive course".
- For a course with several trimester editions, each exam belongs to the edition that has started
  by the exam date and finished most recently (`examsForOption`): a 19 Oct midterm → T1 edition,
  a 19 Dec endterm → T2 edition. Students only see their chosen edition's exams.
- An exam dated **before the course's first class week** is ignored (same course name taught in an
  earlier term, e.g. a T1 midterm for the T2 edition) and listed as an admin note.
- Times are TBD: two of a student's exams on the **same day = overlap (red)**. Exams on consecutive days
  are **not** flagged on the student page (the owner removed the orange highlight).
- Admin: unmatched exam names = one combined warning; loose matches, ignored early exams and
  courses without exams = info notes. Errors (no ExamData/no MSc exams) block applying.
  Preview key `scheduleSandbox.examPreview.v1`. Raw planners (`*.xlsm`) are git-ignored.
- Student: "Exam Calendar" section under the timetable (Exams tab on phones): one **list by date**
  per season on both sites, screen and print (owner's choice; the old day strip was removed), only days
  with exams of the student's courses, same-day overlaps red with ⚠, exam dates on each course card, exams in the .ics as all-day events.
- Students never see the planner's season names: each season is named after the **trimester it falls
  in** (`seasonTerm` in `js/student.js`: the trimester whose weeks contain the season's first day, else
  the latest one started), so Midterms → "Trimester 1", Endterms → "Trimester 2" (cards and chips
  say "T1"/"T2"; .ics "Exam: Course (Trimester 1)"). The season lists sit in one column per trimester,
  under the matching timetable grid. The admin page keeps the planner's names.

## Student features
Search + program/period filters; "+ Add" or drag a card onto the timetable; drag a class
block from the timetable back onto the course list, or click the small × on a block, to remove
that course (the list turns red, "Drop here to remove …"); button shows
"Added ✓" and "Remove ✕" on hover; added courses pinned at the top; section dropdown on the card
with "✓ fits" / "⚠ overlaps"; a course with **several sections (or terms) must get its section before it
is added** (owner's choice): "+ Add" or dropping it on the timetable turns its card into a "Choose your
section" dropdown (`state.picking`, not saved; the card **stays in its place** in the course list, owner's choice, and
stays visible if the search/filters change; with Cancel) and the course moves to Your courses only when a section is picked; a one-section course is
added straight away. An added course with option `''` (older saves, or a section that disappeared from the
data) still shows "Choose a section…" and is left out of the timetable, overlaps, exams and .ics until
picked (banner lists "Pick a section for: …"); Mon–Fri 08:00–21:30 grid in 1h30 blocks (last row 20:00), 56px per block (three lines of a short name fit); overlaps in red (blocks,
cards, banner); one grid per trimester (no dropdown, no single weeks); class blocks show only the
short course name (section, time and room are in the hover tooltip and on the card), day headers
use short names (MON…FRI); the overlap banner lists every overlap once, starting with the
trimester(s) it happens in; course cards, timetable blocks, their hover tooltips, the overlap banner, the timetable header and the printed header show **no class dates** (only trimester names, days, times, sections, rooms); dates appear only in the exam calendar, Bullet notes and the .ics export. Course cards show day/time/section/room only
(no week counts); .ics export (one event per real date,
TZID Europe/Lisbon, file named after the draft); Print/PDF (header shows the draft name);
**named drafts**: the DRAFT stamp shows the current draft's name and opens a menu to switch drafts,
create a new empty one, duplicate, rename (max 30 characters) or delete (max 10 drafts); each draft
keeps its own courses and sections; "Clear all" clears the current draft only. Saved in localStorage
(`scheduleSandbox.student.v1` = `{ drafts: [{ id, name, selections }], draftId, programme, unit }`;
older saves with a single `selections` list become "Draft 1"; admin previews use separate keys). Header shows a **Beta version** tab (purple, on the line under the
header) and a centered beta disclaimer in the footer (replaces the old "Always confirm your final enrollment" line) ("Schedule Sandbox is a beta planning tool: it does not enroll you … always check"). Subtitle:
"Plan your classes and exams, try different schedule options, and avoid overlaps before enrollment."

## Publishing (admin page)
- **Publish to students** (timetable and exam sections) saves `<site>/data/timetable-data.js` /
  `<site>/data/exam-data.js` (`master/` or `undergraduate/`, from `window.Site`) straight into the GitHub repo via the REST contents API (GET for the sha, then
  PUT), commit message "Publish … from <file> (admin page)". GitHub Pages rebuilds in 1–2 minutes.
- Needs a fine-grained GitHub token (only Student-Schedule-Sandbox, Contents: Read and write, ≤1 year)
  saved under **Publishing settings**, stored only in that browser (`scheduleSandbox.publish.v1`:
  token, repo default `catolica-lisbon-sbe/Student-Schedule-Sandbox` (GitHub organisation, moved from `RitaQuintela` in Nov 2026; old saved settings switch automatically), branch default `main`). The token is
  only sent to api.github.com and never shown again. Errors are explained in plain words (401 expired,
  403 no permission, 404 wrong repo/branch). "Download data file" stays as the manual fallback.
- Never ask the owner to paste the token in chat; never put a token in the repo.
- **Clear published data** (owner, 22 Dec 2026): a panel on each admin page with Clear timetable / Clear exam calendar / Clear both
  (`doClear` in `js/admin.js`), for that site only (owner keeps the two sites separate). It publishes an empty file
  (`cleared: true`, no rows) with the same token, after a confirmation. With no courses the student page shows "There is no timetable
  available at the moment…" and `persist()` saves nothing, so students' drafts survive and come back with the next timetable.
- Each publish panel starts with **"Live for students now:"** (source, publish time, rows/exams), read from the
  published data file with `?t=` so it is never the browser's saved copy; after a publish it re-checks every
  20 s (up to 5 min) and then says "now live for students".

## Bullet API (alternative to the CSV export)
- API docs: https://clsbe-api.bulletscheduling.com/swagger-documentation/index.html (full read/write API;
  the client **Integration_4** is read-only, confirmed by the owner 2026-11-04). Sign-in: OAuth client
  credentials at `https://clsbe-is.bulletscheduling.com/connect/token`, scope `bestlegacy_api_scope`.
  Classes come from `createeventallcsv`, or `allRows` if that one is refused (403); when both are refused the
  run lists what the client may read, to send to Bullet. The API sends no CORS headers, so browsers (the admin page) can't call it: only the GitHub task does.
- **GitHub Action "Fetch from Bullet"** (`.github/workflows/fetch-bullet.yml`) runs **every day at 04:00 UTC**
  (owner, 11 Dec 2026, like bullet-timetable) in save mode for the semester in the repository variable
  **`SANDBOX_SEMESTER`** (1 or 2, set to 2 on 11 Dec 2026; the owner changes it when students start planning the
  other semester), committing only when the classes changed (`git diff -I'"fetchedAt"'`); it never publishes
  to students (owner chose daily fetch only, not auto-publish). It can still be run by hand. It runs `scripts/fetch_bullet.py` (Python standard library). Inputs: semester **1** (Units S1/T1/T2)
  or **2** (S2/T3/T4), academic year (empty = current; switches on 1 May), mode **check** (summary only)
  or **save**. It calls `GET /api/Events/createeventallcsv/{start}/{end}` **one week per request** (Bullet sends each class once per request, its first date in the range, so monthly requests kept only one week a month), keeps only rows of
  the chosen semester's Units, splits by event type: **"Aula Mestrado" → master, "Aula Licenciatura" →
  undergraduate** (owner's choice; other types skipped and counted), keeps only the 13 columns (teacher and
  student data dropped), merges weeks, and commits `<site>/data/bullet-draft.js` (`window.BULLET_DRAFT`).
  Students see one semester at a time: the draft holds one semester.
- The run's summary (Actions page) lists counts and samples per site; the repo is public, so it never shows
  personal data or the secret.
- Admin pages: a fold-out "Getting the Semester 2 timetables" (`.semester-help`, under the Bullet load button, both sites; owner, 9 Dec 2026) lists the steps (Run workflow: semester 2, year empty, check then save; load, preview, publish on both sites) and what to know first (reference week, students lose Semester 1, no exam dates until the Semester 2 planner is published), and a "Daily fetch" note: runs at 04:00, never publishes, change `SANDBOX_SEMESTER` on GitHub for the other semester (owner, 11 Dec 2026).
- Admin page: "Or: load the latest fetch from Bullet" loads the draft into the same summary/warnings as an
  upload; the admin then publishes as usual. The CSV upload stays as the fallback.
- Secrets `BULLET_CLIENT_ID`, `BULLET_CLIENT_SECRET` are GitHub repository secrets, set by the owner.
  Never ask for them in chat, never put them in the repo.
- Field mapping to check against the first real run: Typology ← `typologyName` (must be T/PL/TP/O/S),
  StudentGroup ← `studentGroupName`, Classroom ← `classroomName`, Week/weekday ← `eventDateOccurrence`.

## Privacy
Raw exports contain staff usernames/emails (CreatedUser, LastModifiedUser). They are
git-ignored (`Bullet extraction*`). Only the cleaned `<site>/data/timetable-data.js` files are committed.

## Cache busting
GitHub Pages lets browsers keep files for 10 minutes, so a new page can load with an old stylesheet.
Every page (`master/` and `undergraduate/`, `index.html` and `admin.html`) loads `../css/styles.css` and `../js/*.js` with `?v=YYYYMMDDx`.
**Whenever CSS or JS changes, bump that version in both HTML files** (same value everywhere).
Data files (`data/*.js`) are loaded with `?t=<current minute>` (a small `document.write` in each page; owner's exams looked
missing after a publish, 28 Dec 2026, because the browser kept the old file), so a publish shows on the next page load.

## Testing
Start the preview server from `.claude/launch.json`, then test both sites' `index.html` and `admin.html`
at desktop and 375px widths. `window.ScheduleSandbox` and `window.ScheduleAdmin` expose helpers
for console checks. Browsers cache scripts: reload with `fetch(url, {cache:'reload'})` first.
