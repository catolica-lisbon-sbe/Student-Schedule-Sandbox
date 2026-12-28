/*
 * Schedule Sandbox – which site this page belongs to.
 * Each site (master/, undergraduate/) sets <html data-site="…">; the shared code
 * reads its settings from window.Site. Loaded in <head>, before the other scripts.
 */
(function (global) {
  'use strict';

  const SITES = {
    master: {
      id: 'master',
      keyPrefix: 'scheduleSandbox',      // the original keys, so saved drafts keep working
      examCycle: 'msc',                 // planner rows kept (Cycle column)
      examCycleLabel: 'Master (MSc)',
      seasonsByTerm: true,              // students see "Trimester 1", not "Midterms"
      hiddenPrograms: [],               // program codes left out of the Program dropdown
      startHint: '<strong>If the Master Affairs team has already enrolled you in a section, pick that section.</strong> ' +
        'You can only choose your own section for electives.',
      // Same new design as undergraduate (owner, 5 Dec 2026): two steps, trimmed page, colours by type
      // (mandatory = navy, electives = Master purple), full names on the timetable.
      twoSteps: true,
      trim: true,
      typeColors: { program: ['#22409E', '#E2E6F2', '#FFFFFF'], elective: ['#B78BFC', '#F1E9FE', '#2A1458'] },  // mandatory navy, electives Master purple (owner)
      step1Intro: 'Choose your program above, then tick the MANDATORY courses and section in which you were pre-enrolled, then go to ELECTIVES.',  // owner's words
      step2Intro: 'After selecting the Electives, print your draft or save it as a PDF. Have several options ready for your enrollment day.',  // under the Electives arrow (owner)
      fullNames: true,
    },
    undergraduate: {
      id: 'undergraduate',
      keyPrefix: 'scheduleSandbox.ug',
      examCycle: 'ug',
      examCycleLabel: 'Undergraduate (UG)',
      seasonsByTerm: false,             // several seasons share a trimester: keep the planner's names
      hiddenPrograms: ['PPE'],          // owner's choice: never offered in the Program dropdown
      startHint: '',
      // Two steps (owner's choice, Dec 2026): 1) tick the program courses Student Affairs enrolled
      // you in, with your section: they are locked, in every draft; 2) add electives.
      twoSteps: true,
      // Trimmed page (owner's choice, Dec 2026, "only what's needed"): Print and Clear all beside the
      // stamp, search + Period + a Filter button for Program, short tiles, a banner only when something is wrong.
      trim: true,
      // One colour per kind of course (owner's choice, Dec 2026): mandatory = navy, electives = Verde
      // Licenciaturas; [fill, tint, text on the fill]. Blue stays for buttons and commands.
      typeColors: { program: ['#22409E', '#E2E6F2', '#FFFFFF'], elective: ['#6CC9CC', '#E2F5F5', '#0B3D3E'] },  // mandatory navy, electives Verde Licenciaturas (owner)
      step1Intro: 'Choose your program above, then tick your MANDATORY courses and section, then go to ELECTIVES.',  // owner's words (no pre-enrolment on undergraduate)
      // Mandatory courses ordered by year (1st, 2nd, 3rd: the Y1_/Y2_/Y3_ of the student group), owner 9 Dec 2026.
      byYear: true,
      step2Intro: 'After selecting the Electives, print your draft or save it as a PDF. Have several options ready for your enrollment day.',
      // Timetable blocks show the full course name, not the short one (owner, Dec 2026).
      fullNames: true,
    },
  };

  const site = SITES[document.documentElement.dataset.site] || SITES.master;
  // TRIAL (28 Dec 2026), only with ?trial=sections in the undergraduate address: years 1 and 2 enroll by section,
  // as in Fenix (Y1_IUP_BA_SECTION_1): the student picks the section and its courses are added. Its own saved
  // data, so real drafts are untouched. Without ?trial=sections nothing changes.
  if (site.id === 'undergraduate' && new URLSearchParams(location.search).get('trial') === 'sections') {
    site.bySection = true;
    site.keyPrefix += '.trialSections';
    site.step1Intro = 'Choose your program and your section, as in Fenix. Your MANDATORY courses are added for you. Then go to ELECTIVES.';
  }
  // Browser storage key for this site: key('student.v1') -> 'scheduleSandbox.student.v1' on master.
  site.key = name => site.keyPrefix + '.' + name;
  global.Site = site;
})(window);
