/*
 * Schedule Sandbox – student screen.
 * Reads the published timetable (data/timetable-data.js), or an admin preview
 * saved in this browser, and lets the student build a weekly timetable.
 */
(function () {
  'use strict';

  const S = window.Schedule;
  const site = window.Site;
  const PREVIEW_KEY = site.key('adminPreview.v1');
  const BLOCKS = (S.DAY_END - S.DAY_START) / 90; // 8 blocks of 1h30
  const SPAN = S.DAY_END - S.DAY_START;

  // Course colours from the brand book's program palette: [stripe, light tint]
  const COLORS = [
    ['#0061FF', '#E5EFFF'], ['#946FF1', '#F0EAFE'], ['#6CC9CC', '#E2F5F5'], ['#5C8AF6', '#E6EEFE'],
    ['#64C5B8', '#E1F4F1'], ['#655FC4', '#E9E8F8'], ['#54B5D3', '#E1F2F8'], ['#B78BFC', '#F4EEFF'],
    ['#05217F', '#E2E6F2'], ['#5744DE', '#E9E6FB'],
  ];
  // site.typeColors: program courses in Institutional Blue, electives in Verde Licenciaturas.
  // Third value = text on the solid colour (grid blocks are filled on undergraduate).
  // Colours by type come from the site (js/site.js): mandatory navy, electives in the site's colour.
  const TYPE_COLORS = site.typeColors && typeof site.typeColors === 'object' ? site.typeColors : null;
  function colorFor(sel, locked) {
    if (site.typeColors) return locked ? TYPE_COLORS.program : TYPE_COLORS.elective;
    return COLORS[(sel ? sel.color : freeColor()) % COLORS.length];
  }

  /* ---------- Storage (wrapped: private windows can block it) ---------- */

  function load(key) {
    try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; }
  }
  function save(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* ignore */ }
  }
  function forget(key) {
    try { localStorage.removeItem(key); } catch (e) { /* ignore */ }
  }

  /* ---------- Data ---------- */

  let source = window.SCHEDULE_DATA || { rows: [] };
  const previewNotes = [];
  const preview = load(PREVIEW_KEY);
  if (preview && Array.isArray(preview.rows)) {
    source = preview;
    const when = preview.generatedAt ? new Date(preview.generatedAt).toLocaleString() : '';
    previewNotes.push(`the timetable uploaded on the admin page (“${preview.source || 'file'}”, ${when})`);
  }
  const data = S.buildDataset(source.rows || [], source.referenceWeeks);
  // Programs this site leaves out of the Program dropdown (their courses still show under All programs).
  data.programmes = data.programmes.filter(p => !(site.hiddenPrograms || []).includes(p.code));

  // Exam calendar: published file, or an admin preview saved in this browser.
  const EXAM_PREVIEW_KEY = site.key('examPreview.v1');
  const E = window.Exams;
  let examSource = window.EXAM_DATA || { periods: [], exams: [] };
  const examPreview = load(EXAM_PREVIEW_KEY);
  if (examPreview && Array.isArray(examPreview.exams)) {
    examSource = examPreview;
    const when = examPreview.generatedAt ? new Date(examPreview.generatedAt).toLocaleString() : '';
    previewNotes.push(`the exam calendar uploaded on the admin page (“${examPreview.source || 'file'}”, ${when})`);
  }
  const examLink = E.linkExams(examSource, data.courses);
  if (previewNotes.length) {
    document.getElementById('preview-text').textContent =
      `Preview: you are seeing ${previewNotes.join(' and ')}. Only this browser sees it.`;
    document.getElementById('preview-notice').hidden = false;
  }
  // Choices made while previewing are kept apart, so they never replace the real ones.
  const STORE_KEY = site.key(source === preview ? 'student.preview.v1' : 'student.v1');

  /* ---------- State ---------- */

  const saved = load(STORE_KEY) || {};

  // A course with one section gets it straight away; with several, the student must pick one.
  function firstOption(course) {
    return course.options.length === 1 ? course.options[0].id : '';
  }
  // Drafts are called "Draft 1", "Draft 2"… until the student renames them (owner's choice, Dec 2026).
  const DEFAULT_DRAFT = 'Draft 1';
  // Older default names ("Draft name", "Draft name 2"…) become "Draft 1", "Draft 2"…
  const renameOld = name => name === 'Draft name' ? 'Draft 1' : name.replace(/^Draft name (\d+)$/, 'Draft $1');
  const todayIdx = (new Date().getDay() + 6) % 7;
  const state = {
    // Drafts: named scenarios the student can switch between. Each keeps its own courses.
    drafts: [],          // [{ id, name, selections }]
    draftId: '',
    selections: new Map(), // the active draft's: course code -> { option: id ('' until picked), color: index }, in the order added
    search: '',
    programme: '',
    unit: '',
    year: 0,          // Year filter in step 1 (undergraduate, site.byYear)
    day: todayIdx < 5 ? todayIdx : 0,
    view: 'courses',
    // A course with several sections whose card shows "Choose your section" before it is
    // added: it moves to Your courses only once a section is picked. Not saved.
    picking: '',
    // Step 1: a mandatory course with several sections waiting for its section (not saved): it
    // is added only once a section is chosen.
    pickFixed: '',
    // Step 1: the locked course whose section list is open to change it (pointing shows it dashed). Not saved.
    editFixed: '',
    // Step 2: the added elective whose section list is open in the course list to change it. Not saved.
    editSel: '',
    // Step 2: "Suggest an elective" box: open or not, and which suggestion is shown. Not saved.
    suggest: { on: false, i: 0 },
    // The added course whose section dropdown is open in Your courses. Not saved.
    open: '',
    // The section being tried on the timetable while pointing at it: { code, option }. Not saved.
    preview: null,
    // Two steps (site.twoSteps, undergraduate): the program courses ticked in step 1, locked and
    // shared by every draft (code -> { option, color }), the student's program, and the step shown.
    fixed: new Map(),
    myProgram: '',
    section: '',      // by section (site.bySection): the student group ('Y1_IUP_BA_SECTION_1'), 'Y3' (no sections) or '-' (none)
    step: 1,
  };

  function restoreSelections(list) {
    const map = new Map();
    (list || []).forEach(([code, sel]) => {
      const course = data.byCode.get(code);
      if (!course || !course.options.length || !sel) return;
      const option = course.options.some(o => o.id === sel.option) ? sel.option : firstOption(course);
      map.set(code, { option, color: Number(sel.color) || 0 });
    });
    return map;
  }
  // Saves from before drafts existed (a single "selections" list) become "Draft 1".
  const savedDrafts = Array.isArray(saved.drafts) && saved.drafts.length
    ? saved.drafts
    : [{ id: 'd1', name: DEFAULT_DRAFT, selections: saved.selections }];
  state.drafts = savedDrafts.map(d => ({ id: String(d.id), name: renameOld(String(d.name || 'Draft')), selections: restoreSelections(d.selections) }));
  state.draftId = (state.drafts.find(d => d.id === saved.draftId) || state.drafts[0]).id;
  state.selections = currentDraft().selections;

  function currentDraft() {
    return state.drafts.find(d => d.id === state.draftId);
  }
  if (saved.programme && data.programmes.some(p => p.code === saved.programme)) state.programme = saved.programme;
  if (saved.unit && data.units.some(u => u.code === saved.unit)) state.unit = saved.unit;
  if (site.byYear && Number(saved.year) > 0) state.year = Number(saved.year);   // Year filter in step 1 (undergraduate)
  // Programs a student can belong to in step 1 (electives are not a program).
  const isElective = c => c.programmes.some(p => /^ELEC/i.test(p));
  const ownPrograms = data.programmes.filter(p => !/^ELEC/i.test(p.code));
  // Two different courses with the same name (e.g. "Marketing" in IUP and in the Licenciatura): their
  // lists add the program(s), so students can tell them apart (owner, Dec 2026).
  const progLabel = new Map(data.programmes.map(p => [p.code, p.label]));
  const nameCount = new Map();
  data.courses.forEach(c => nameCount.set(c.name, (nameCount.get(c.name) || 0) + 1));
  const nameNote = c => nameCount.get(c.name) > 1
    ? c.programmes.filter(p => !/^ELEC/i.test(p) && p !== 'EXCHANGE').map(p => progLabel.get(p) || p).join(' / ') : '';
  // Step 1 "All programs" (owner): the courses of every program, for students who don't find theirs.
  const ALL_PROGRAMS = '*';
  const inMyProgram = c => state.myProgram === ALL_PROGRAMS
    ? c.programmes.some(code => ownPrograms.some(p => p.code === code))
    : c.programmes.includes(state.myProgram);
  if (site.twoSteps) {
    state.fixed = restoreSelections(saved.fixed);
    if (saved.myProgram === ALL_PROGRAMS || ownPrograms.some(p => p.code === saved.myProgram)) state.myProgram = saved.myProgram;
    state.step = saved.step === 2 && !isExchange() ? 2 : 1;
    if (site.bySection) {
      const choices = sectionChoices();
      if (choices.some(x => x.id === saved.section)) state.section = saved.section;
      else if (choices.length && state.fixed.size) {
        // Saved before sections existed (or the section is gone): the section whose courses are all ticked with
        // its classes, otherwise "No section", so the student's courses stay as they were.
        const match = choices.find(x => x.n && data.courses.every(c => {
          const o = sectionOption(c, x.id);
          return !o || (state.fixed.get(c.code) || {}).option === o.id;
        }));
        state.section = match ? match.id : '-';
      }
    }
  }
  // By section (site.bySection): what the student can choose in "Your section" for the chosen program: its sections
  // (Y1_…_SECTION_1), a year without sections (Y3), or none. "Reoffer" groups (retaken courses) are ticked one by one.
  function sectionChoices() {
    if (!state.myProgram || state.myProgram === ALL_PROGRAMS || isExchange()) return [];
    const groups = [...new Set(data.courses.flatMap(c => c.groups))]
      .filter(g => S.programmeOf(g) === state.myProgram && /^Y\d+_/i.test(g));
    const list = groups.map(g => ({ g, m: g.match(/^Y(\d+)_.*_SECTION_(\d+)$/i) })).filter(x => x.m)
      .map(x => ({ id: x.g, year: Number(x.m[1]), n: Number(x.m[2]) }));
    if (!list.length) return [];
    const withSections = new Set(list.map(x => x.year));
    [...new Set(groups.map(g => Number(g.match(/^Y(\d+)_/i)[1])))].filter(y => !withSections.has(y))
      .forEach(y => list.push({ id: 'Y' + y, year: y, n: 0 }));
    return list.sort((a, b) => a.year - b.year || a.n - b.n).concat({ id: '-', year: 0, n: 0 });
  }
  // The class of a course for the chosen section (the PL with its lecture), or undefined.
  function sectionOption(course, group) {
    return /_SECTION_\d+$/i.test(group) ? course.options.find(o => o.sections.every(s => s.groups.includes(group))) : undefined;
  }
  // By section, a year without sections (3rd year; owner, 28 Dec 2026): every shift of the course for the chosen program
  // and year, all shown in the Mandatory list without ticking first. null for any other course.
  function yearShifts(course) {
    if (!/^Y\d+$/.test(state.section)) return null;
    const groups = course.groups.filter(g => g.toUpperCase().startsWith(state.section + '_') && S.programmeOf(g) === state.myProgram);
    if (!groups.length) return null;
    const sel = state.fixed.get(course.code);
    const list = course.options.filter(o => groups.some(g => o.sections.every(s => s.groups.includes(g))) || (sel && sel.option === o.id));
    return list.length ? list : null;
  }
  // Choosing a section replaces the previous section's courses; courses ticked one by one stay.
  function chooseSection(group) {
    data.courses.forEach(c => { if (sectionOption(c, state.section)) state.fixed.delete(c.code); });
    state.section = group;
    state.pickFixed = state.editFixed = '';
    state.preview = null;
    data.courses.forEach(c => {
      const o = sectionOption(c, group);
      if (!o) return;
      state.drafts.forEach(d => d.selections.delete(c.code));
      state.fixed.set(c.code, { option: o.id, color: freeColor() });
    });
  }
  // Exchange students (program "Exchange", owner 17 Dec 2026): no Mandatory/Electives steps, only Period and the
  // list of courses open to them; they stay on the first screen.
  function isExchange() { return state.myProgram === 'EXCHANGE'; }

  function persist() {
    // No timetable published (cleared on the admin page): keep the student's saved drafts untouched, so
    // they come back when a timetable with those courses is published (owner, 22 Dec 2026).
    if (!data.courses.length) return;
    save(STORE_KEY, {
      drafts: state.drafts.map(d => ({ id: d.id, name: d.name, selections: [...d.selections] })),
      draftId: state.draftId,
      programme: state.programme,
      unit: state.unit,
      year: state.year || 0,
      fixed: [...state.fixed],
      myProgram: state.myProgram,
      section: state.section,
      step: state.step,
    });
  }

  /* ---------- Helpers ---------- */

  const $ = id => document.getElementById(id);

  function esc(s) {
    return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function fold(s) {
    return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  }

  function timeRange(s) {
    return S.formatTime(s.start) + '–' + S.formatTime(s.end);
  }

  function courseTitle(course) {
    return (course.acronym || course.name).replace(/_/g, ' ');
  }
  // The name on a timetable block: the full name where the site asks for it (site.fullNames).
  function blockName(course) {
    return site.fullNames ? course.name : courseTitle(course);
  }

  // "T1" rather than "T T1"; "TP PL1" style only when the name doesn't say it.
  function sectionLabel(s) {
    return s.sectionName.toUpperCase().startsWith(s.typ) ? s.sectionName : `${s.typ} ${s.sectionName}`;
  }

  // Every added course: the locked program courses first, then the draft's, in the order added;
  // option is null until a section is picked.
  function allEntries() {
    const pairs = [...state.fixed].map(([code, sel]) => [code, sel, true])
      .concat([...state.selections].filter(([code]) => !state.fixed.has(code)).map(([code, sel]) => [code, sel, false]));
    return pairs.map(([code, sel, locked]) => {
      const course = data.byCode.get(code);
      const option = course.options.find(o => o.id === sel.option) || null;
      // mand = shown as mandatory (navy, padlock). Exchange students' courses are shown as electives (owner, 17 Dec 2026).
      const mand = locked && !isExchange();
      const color = colorFor(sel, mand);
      return { course, option, color, locked, mand };
    });
  }

  // A padlock (Lucide "lock", ISC licence) on locked program courses.
  const LOCK = '<svg class="lock-ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>';
  // Open padlock (Lucide "lock-open"): on the Mandatory arrow while the student is still choosing.
  const UNLOCK = '<svg class="lock-ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/></svg>';
  // Every padlock follows the Mandatory step (owner): open while choosing (step 1), closed after.
  const padlock = () => site.twoSteps && state.step === 1 ? UNLOCK : LOCK;

  // Courses with a section picked: the ones on the timetable, in overlaps and exams.
  function entries() {
    return allEntries().filter(e => e.option);
  }

  // One grid per trimester (one grid with everything if the file has no dates).
  function shownTerms() {
    return data.terms.length ? data.terms : [null];
  }

  // Each trimester grid shows its reference week only (chosen on the admin page).
  const refWeeks = data.terms.map(t => t.ref).filter(Boolean);
  const inRefWeeks = refWeeks.length ? w => refWeeks.includes(w) : () => true;

  function inTermOf(term) {
    return session => !term || (term.ref ? session.weekSet.has(term.ref) : S.inTerm(session, term));
  }

  function clashesIn(term, clashes) {
    if (!term) return clashes;
    return clashes.filter(c => c.weeks.some(w => term.ref ? w === term.ref : w >= term.start && w <= term.end));
  }

  // Overlaps count only in the reference weeks (what students see on the grids).
  function refOverlap(a, b) {
    return S.sessionsOverlap(a, b) && S.sharedWeeks(a, b).some(inRefWeeks);
  }

  // A section's classes as listed on its card: those in a reference week, one line per slot.
  function shownSessions(option) {
    const inRef = option.sessions.filter(s => s.weeks.some(inRefWeeks));
    const seen = new Set();
    return (inRef.length ? inRef : option.sessions).filter(s => {
      const key = [s.day, s.start, s.end, s.sectionName, s.room].join('|');
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  // A section's weekly hours on one line, days with the same hours together:
  // "Mon, Wed 09:30–11:00; Thu 15:30–17:00".
  function slotText(option) {
    const groups = new Map();
    shownSessions(option).slice().sort((a, b) => a.day - b.day || a.start - b.start).forEach(s => {
      const hours = timeRange(s);
      if (!groups.has(hours)) groups.set(hours, []);
      const day = S.WEEKDAYS_SHORT[s.day];
      if (!groups.get(hours).includes(day)) groups.get(hours).push(day);
    });
    return [...groups].map(([hours, days]) => `${days.join(', ')} ${hours}`).join('; ');
  }

  // "Trimester 1" for T1, "Semester 1" for S1 (the period filter's names, without the code).
  const unitNames = new Map(data.units.map(u => [u.code, u.label.replace(/\s*\(.*\)$/, '')]));

  // All overlapping pairs between different selected courses.
  function findClashes(list) {
    const clashes = [];
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        list[i].option.sessions.forEach(a => {
          list[j].option.sessions.forEach(b => {
            if (refOverlap(a, b)) {
              clashes.push({ x: list[i], y: list[j], a, b, weeks: S.sharedWeeks(a, b).filter(inRefWeeks) });
            }
          });
        });
      }
    }
    return clashes;
  }

  function optionFits(course, option, list) {
    return !list.some(e => e.course !== course && e.option.sessions.some(b => option.sessions.some(a => refOverlap(a, b))));
  }

  /* ---------- Actions ---------- */

  // Adds a course with the given section. A course with several sections and no section
  // given is not added yet: its card asks for the section first (see startPicking).
  function addCourse(code, optionId) {
    const course = data.byCode.get(code);
    if (!course || state.selections.has(code) || state.fixed.has(code) || !course.options.length) return;
    const option = course.options.some(o => o.id === optionId) ? optionId : firstOption(course);
    if (!option) { startPicking(code); return; }
    state.selections.set(code, { option, color: freeColor() });
    state.picking = '';
    state.preview = null;
    update();
  }

  // The first course colour not used in this draft yet.
  function freeColor() {
    const all = [...state.fixed.values(), ...state.selections.values()];
    const used = new Set(all.map(s => s.color % COLORS.length));
    let color = 0;
    while (used.has(color) && color < COLORS.length) color++;
    return color < COLORS.length ? color : all.length % COLORS.length;
  }

  // Opens the list of sections on the course's card and puts the keyboard focus on it.
  function startPicking(code) {
    state.picking = code;
    state.open = '';
    // The first section is tried on the timetable straight away (dashed), as in the preview.
    const course = data.byCode.get(code);
    state.preview = course && course.options.length ? { code, option: course.options[0].id } : null;
    update();
    const first = document.querySelector('.course-card.picking .sec');
    if (first) {
      first.closest('.course-card').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      first.focus({ preventScroll: true });
    }
  }

  function removeCourse(code) {
    // A mandatory (locked) course can be removed in step 1 only; in step 2 it stays.
    if (state.fixed.has(code)) { if (state.step === 1) toggleFixed(code, false); return; }
    state.selections.delete(code);
    if (state.open === code) state.open = '';
    state.preview = null;
    update();
  }

  function setOption(code, id) {
    const sel = state.selections.get(code);
    if (!sel) return;
    sel.option = id;
    state.open = '';
    state.editSel = '';
    state.preview = null;
    update();
    const btn = document.querySelector(`.tile[data-code="${CSS.escape(code)}"] .dd-btn`);
    if (btn) btn.focus({ preventScroll: true });
  }

  /* ---------- Two steps: program courses (step 1), then electives (step 2) ---------- */

  // Ticking a program course in step 1 adds it, locked, to every draft (a draft that already had
  // it as one of its own courses loses that copy). Unticking removes it.
  function toggleFixed(code, on) {
    const course = data.byCode.get(code);
    if (!course || !course.options.length) return;
    const own = on && sectionOption(course, state.section);   // by section: a course of the chosen section comes back with its class
    if (own) { addFixed(code, own.id); return; }
    const shifts = on && yearShifts(course);
    if (shifts && shifts.length === 1) { addFixed(code, shifts[0].id); return; }
    if (on && !state.fixed.has(code) && course.options.length > 1) {
      state.pickFixed = code;          // added when the section is picked (addFixed)
      // The first section shows dashed on the timetable straight away, with the focus on it.
      state.preview = { code, option: (shifts || course.options)[0].id };
      update();
      const first = document.querySelector(`.pc-row[data-code="${CSS.escape(code)}"] .sec`);
      if (first) {
        first.closest('.pc-row').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        first.focus({ preventScroll: true });
      }
      return;
    } else if (on) {
      addFixed(code, firstOption(course));
      return;
    } else {
      if (state.pickFixed === code) state.pickFixed = '';
      state.fixed.delete(code);
    }
    state.preview = null;
    update();
  }

  function addFixed(code, option) {
    state.drafts.forEach(d => d.selections.delete(code));
    const sel = state.fixed.get(code);
    if (sel) sel.option = option;
    else state.fixed.set(code, { option, color: freeColor() });
    if (state.pickFixed === code) state.pickFixed = '';
    if (state.editFixed === code) state.editFixed = '';
    state.preview = null;
    update();
  }

  function goToStep(step) {
    state.pickFixed = '';
    state.editFixed = '';
    state.editSel = '';
    state.suggest = { on: false, i: 0 };
    if (step === 2) {
      const missing = [...state.fixed].filter(([, sel]) => !sel.option).map(([code]) => data.byCode.get(code).name);
      const err = $('pc-error');
      if (missing.length) {
        if (err) { err.hidden = false; err.textContent = `Choose your section for: ${missing.join(', ')}.`; }
        return;
      }
    }
    state.step = step;
    state.picking = state.open = '';
    state.preview = null;
    update();
    $('course-list').scrollTop = 0;
  }

  /* ---------- Drafts ---------- */

  const MAX_DRAFTS = 10;

  function switchDraft(id) {
    state.draftId = id;
    state.selections = currentDraft().selections;
    state.picking = state.open = '';
    state.preview = null;
    update();
  }

  // "Draft 1", then "Draft 2", "Draft 3"… so two drafts never share a name.
  function nextDraftName() {
    let name = DEFAULT_DRAFT;
    for (let n = 2; state.drafts.some(d => d.name === name); n++) name = `Draft ${n}`;
    return name;
  }

  // The draft windows (js/dialog.js) open from a menu that has just closed: the focus goes back to the stamp.
  const backToStamp = answer => { $('draft-stamp').focus(); return answer; };

  // A new empty draft, or a copy of the current one.
  function newDraft(copy) {
    if (state.drafts.length >= MAX_DRAFTS) {
      Dialog.tell({ title: `You already have ${MAX_DRAFTS} drafts`, text: `You can keep up to ${MAX_DRAFTS} drafts. Delete one first, then create a new one.` }).then(backToStamp);
      return;
    }
    const selections = copy ? new Map([...state.selections].map(([k, v]) => [k, Object.assign({}, v)])) : new Map();
    const name = copy ? `${currentDraft().name} (copy)`.slice(0, 30) : nextDraftName();
    const id = 'd' + Date.now().toString(36);
    state.drafts.push({ id, name, selections });
    switchDraft(id);
  }

  async function renameDraft() {
    const draft = currentDraft();
    const name = backToStamp(await Dialog.ask({
      title: 'Rename this draft', text: 'For example “Plan A” or “Finance electives”.',
      label: 'Draft name', value: draft.name, max: 30, action: 'Save name',
    }));
    if (!name) return;
    draft.name = name.slice(0, 30);
    update();
  }

  async function deleteDraft() {
    const draft = currentDraft();
    if (!backToStamp(await Dialog.confirm({
      title: `Delete “${draft.name}”?`, text: 'This draft and its courses are removed for good. Your other drafts are kept.',
      action: 'Delete draft', danger: true,
    }))) return;
    state.drafts = state.drafts.filter(d => d !== draft);
    if (!state.drafts.length) state.drafts.push({ id: 'd' + Date.now().toString(36), name: DEFAULT_DRAFT, selections: new Map() });
    switchDraft(state.drafts[0].id);
  }

  function renderDrafts() {
    $('draft-name').textContent = currentDraft().name;
    $('draft-menu').innerHTML =
      `<div class="dm-title">Your drafts</div>` +
      state.drafts.map(d => `<button role="menuitemradio" aria-checked="${d.id === state.draftId}" data-draft="${esc(d.id)}">` +
        `<span class="dm-check">${d.id === state.draftId ? '✓' : ''}</span>${esc(d.name)} <small>· ${d.selections.size} course${d.selections.size === 1 ? '' : 's'}</small></button>`).join('') +
      `<hr><button role="menuitem" data-act="new">+ New empty draft</button>` +
      `<button role="menuitem" data-act="copy">Duplicate this draft</button>` +
      `<button role="menuitem" data-act="rename">Rename this draft</button>` +
      `<button role="menuitem" data-act="delete">Delete this draft</button>`;
  }

  function toggleDraftMenu(open) {
    const menu = $('draft-menu');
    menu.hidden = !open;
    $('draft-stamp').setAttribute('aria-expanded', String(open));
    if (!open) return;
    // Open towards the side with room: on phones the stamp wraps to the left edge.
    menu.style.left = '';
    menu.style.right = '';
    const r = menu.getBoundingClientRect();
    if (r.left < 8) { menu.style.left = '0'; menu.style.right = 'auto'; }
    else if (r.right > document.documentElement.clientWidth - 8) { menu.style.right = '0'; menu.style.left = 'auto'; }
  }

  /* ---------- Rendering: course list ---------- */

  function renderFilters() {
    // The new pages have no Program filter in the course list (owner: step 1 already picks the program).
    if ($('programme')) {
      $('programme').innerHTML = '<option value="">All programs</option>' +
        data.programmes.map(p => `<option value="${esc(p.code)}">${esc(p.label)}</option>`).join('');
      $('programme').value = state.programme;
    } else {
      state.programme = '';
    }
    $('unit').innerHTML = '<option value="">All periods</option>' +
      data.units.map(u => `<option value="${esc(u.code)}">${esc(unitNames.get(u.code))}</option>`).join('');
    $('unit').value = state.unit;
  }

  // The course list holds every course; added ones stay in their place with a black
  // "Added ✓" button that removes them (owner's choice), and are also tiles in Your courses.
  function renderList(list) {
    if (!data.courses.length) {
      $('sidebar').classList.add('no-data');
      $('course-list').innerHTML = `<p class="pc-intro no-data-note">There is no timetable available at the moment. Please check again later. Your saved drafts are kept in this browser.</p>`;
      return;
    }
    if (site.twoSteps) renderSteps();
    if (state.step === 1) $('suggest-bar').innerHTML = '';
    if (site.twoSteps && state.step === 1) { renderStep1(list); return; }
    const q = fold(state.search.trim());
    const matches = c =>
      (!q || fold(`${c.name} ${c.acronym} ${c.code}`).includes(q)) &&
      (!state.programme || c.programmes.includes(state.programme)) &&
      (!state.unit || c.units.includes(state.unit));

    // The course whose section is being picked stays where it is in the list (owner's choice);
    // it moves to Your courses once a section is picked.
    if (state.selections.has(state.picking)) state.picking = '';
    const shown = data.courses.filter(c => (matches(c) || c.code === state.picking) && !state.fixed.has(c.code));
    const none = `<p class="cc-meta" style="padding:4px">No courses match your search or filters.</p>`;
    if (!site.twoSteps) {
      $('course-list').innerHTML = `<div class="list-divider">All courses</div>` +
        (shown.map(c => cardHtml(c, list)).join('') || none);
      return;
    }
    // Step 2: electives first; then every other course, since a course can be compulsory in one
    // program and an elective in another.
    const electives = shown.filter(isElective);
    const others = shown.filter(c => !isElective(c));
    // The Suggest button (or its box) stays in place above the list; only the courses scroll (owner, 22 Dec 2026).
    $('suggest-bar').innerHTML = suggestHtml(list);
    $('course-list').innerHTML = (shown.length ? '' : none) +
      (electives.length ? `<div class="list-divider elec">Electives</div>` + electives.map(c => cardHtml(c, list)).join('') : '') +
      (others.length ? `<div class="list-divider elec">Other courses</div>` + others.map(c => cardHtml(c, list)).join('') : '');
  }

  /* ---------- Suggest an elective (step 2) ---------- */

  // Every elective section that fits around the student's timetable: not added yet, in the chosen
  // period, no overlap with what they have (reference weeks) and no exam on the same day as one of
  // theirs (owner). Fixed rules, no AI: the order is
  // shuffled once per visit so "Another" walks through them all.
  const suggestOrder = new Map();
  const suggestRank = key => {
    if (!suggestOrder.has(key)) suggestOrder.set(key, Math.random());
    return suggestOrder.get(key);
  };
  function suggestions(list) {
    const out = [];
    const examDays = new Set(examItems(list).map(it => it.exam.date));
    const examFree = (c, o) => !E.examsForOption(c, o, examLink.byCode.get(c.code) || []).some(x => examDays.has(x.date));
    data.courses.forEach(c => {
      if (!isElective(c) || state.fixed.has(c.code) || state.selections.has(c.code)) return;
      if (state.unit && !c.units.includes(state.unit)) return;
      c.options.forEach(o => { if (optionFits(c, o, list) && examFree(c, o)) out.push({ course: c, option: o }); });
    });
    return out.sort((a, b) => suggestRank(a.course.code + '|' + a.option.id) - suggestRank(b.course.code + '|' + b.option.id));
  }
  function currentSuggestion(list) {
    if (!state.suggest.on) return null;
    const all = suggestions(list);
    if (!all.length) return { all, pick: null };
    state.suggest.i = ((state.suggest.i % all.length) + all.length) % all.length;
    return { all, pick: all[state.suggest.i] };
  }
  function suggestHtml(list) {
    if (!state.suggest.on) {
      return `<div class="suggest"><button type="button" class="btn small suggest-open" data-act="suggest">Suggest an elective</button>` +
        `<span class="suggest-hint">One that fits your timetable and exam calendar</span></div>`;
    }
    const cur = currentSuggestion(list);
    // While the box is open its suggestion shows dashed on the timetable, unless the student is
    // trying something else (picking or changing a section).
    if (cur.pick && !state.picking && !state.editSel && !state.preview) state.preview = { code: cur.pick.course.code, option: cur.pick.option.id };
    const close = `<button type="button" class="suggest-close" data-act="suggest-close" aria-label="Close suggestions">×</button>`;
    if (!cur.pick) {
      return `<div class="suggest on" role="status"><div class="suggest-top"><span class="suggest-label">Suggestion</span>${close}</div>` +
        `<p class="suggest-none">No elective${state.unit ? ` in ${esc(unitNames.get(state.unit))}` : ''} fits around your timetable without a class or exam overlap.</p></div>`;
    }
    const { course, option } = cur.pick;
    const periods = course.units.map(u => unitNames.get(u) || u).join(' / ');
    const sec = course.options.length > 1 ? `${option.label} · ` : '';
    return `<div class="suggest on" role="status" data-code="${esc(course.code)}">` +
      `<div class="suggest-top"><span class="suggest-label">Suggestion ${state.suggest.i + 1} of ${cur.all.length}</span>${close}</div>` +
      `<h3 title="${esc(course.name)}">${esc(course.name)}</h3>` +
      `<span class="cc-meta">${esc([nameNote(course), periods, sec + slotText(option)].filter(Boolean).join(' · '))}</span>` +
      `<div class="suggest-acts"><button type="button" class="btn small primary" data-act="suggest-add">Add</button>` +
      `<button type="button" class="btn small" data-act="suggest-next">Another</button></div></div>`;
  }

  // The two steps above the course list; the done step can be reopened to change it.
  const stepTip = document.getElementById('step-tip');   // moved between step 1's fields and the arrows
  function renderSteps() {
    if (isExchange()) state.step = 1;
    const one = state.step === 1;
    const box = $('stepper');
    box.hidden = isExchange();
    $('sidebar').classList.toggle('exchange', isExchange());
    // Built once and then updated, so the arrows slide in only when the page opens (motion "D").
    if (!box.firstChild) {
      box.innerHTML =
        `<button type="button" class="step" data-step="1"><span class="st">Mandatory</span><span class="step-lock" aria-hidden="true">${LOCK}</span><span class="step-lock step-unlock" aria-hidden="true" title="Lock your mandatory courses and go to Electives">${UNLOCK}</span></button>` +
        `<button type="button" class="step" data-step="2"><span class="st">Electives</span></button>`;
    }
    const [b1, b2] = box.querySelectorAll('.step');
    b1.className = `step${one ? ' on' : ' done'}`;
    b1.toggleAttribute('aria-current', one);
    if (one) b1.setAttribute('aria-current', 'step');
    b1.title = one ? 'You are here: tick your mandatory courses and section' : 'Back to Mandatory: unlock and change your mandatory courses';
    b2.className = `step${one ? '' : ' on'}`;
    b2.title = one ? 'Go to Electives (your mandatory courses get locked)' : 'You are here: choose your electives';
    b2.toggleAttribute('aria-current', !one);
    if (!one) b2.setAttribute('aria-current', 'step');
    box.dataset.step = state.step;
    // The step's tip sits right under the arrows (owner): step 1 = how to tick, step 2 = Master's print tip.
    // Each step reads: its fields, its sentence, the arrows, Period (owner, 9 Dec 2026). Step 1's sentence
    // sits right under "Your program" (renderStep1 puts it there); step 2's opens the panel, right above the arrows
    // (then Suggest an elective, Period, Search; owner, 23 Dec 2026).
    const tip = stepTip;
    if (tip && !one && tip.nextElementSibling !== box) box.before(tip);
    if (tip) {
      // Exchange students get their own sentence under "Your program" (owner's words, 17 Dec 2026).
      const text = isExchange() ? 'Select your courses from the list below.'
        : one && /^Y\d+$/.test(state.section) ? 'Choose your shift for each of your MANDATORY courses below, then go to ELECTIVES.'   // 3rd year
        : one && site.bySection && state.myProgram !== ALL_PROGRAMS && state.section !== '-' ? site.sectionIntro
        : one ? (site.trim ? (site.step1Intro || 'Tick your courses and section, then go to Electives.') : '') : (site.step2Intro || '');
      // The words MANDATORY and ELECTIVES (in capitals in the text) become small buttons in the step
      // colours, linked to the arrows above: they underline in turn after the arrows slide in, pointing
      // at one nudges its arrow, clicking it opens that step (owner, Dec 2026).
      const html = esc(text).replace(/\b(MANDATORY|ELECTIVES)\b/g, (w) =>
        `<button type="button" class="tip-step" data-goto="${w === 'MANDATORY' ? 1 : 2}">${w.charAt(0) + w.slice(1).toLowerCase()}</button>`);
      if (tip.dataset.text !== text) { tip.innerHTML = html; tip.dataset.text = text; }
      tip.hidden = !text;
    }
    $('sidebar-bar').textContent = barText();
    $('sidebar').classList.toggle('step-1', one);
  }


  function barText() {
    if (!site.twoSteps) return 'Course List';
    return 'All courses';   // the step tabs below say which step it is
  }

  // Step 1: the student's program, then its courses by period, each with a tick box and,
  // once ticked, the section Student Affairs gave them.
  function renderStep1(list) {
    // Undergraduate (site.byYear, owner 9 Dec 2026): the year(s) of a course in the chosen program, from the
    // Y1_/Y2_… of its student groups; the list is ordered by year and can be filtered by year.
    const ordinal = n => n + (n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th');
    const yearsOf = c => !site.byYear ? [] : [...new Set(c.groups
      .filter(g => state.myProgram === ALL_PROGRAMS || S.programmeOf(g) === state.myProgram)
      .map(g => (g.match(/^Y(\d+)_/i) || [])[1]).filter(Boolean).map(Number))].sort((a, b) => a - b);
    const yearOf = c => { const ys = yearsOf(c); return ys.length ? ys[0] : 99; };
    const years = site.byYear && state.myProgram
      ? [...new Set(data.courses.filter(inMyProgram).flatMap(yearsOf))].sort((a, b) => a - b) : [];
    if (state.year && !years.includes(state.year)) state.year = 0;
    // By section (site.bySection): "Your section" under "Your program", with the names students find when they enroll.
    const choices = site.bySection ? sectionChoices() : [];
    if (choices.length) state.year = 0;
    const opt = x => `<option value="${esc(x.id)}"${x.id === state.section ? ' selected' : ''}>${x.n ? `Section ${x.n} · ${esc(x.id)}` : x.year ? `${ordinal(x.year)} year: choose your shifts` : 'No section: choose each course'}</option>`;
    const sectionField = choices.length ? `<label class="field">Your section
        <select id="my-section"><option value="">Choose your section…</option>${[...new Set(choices.map(x => x.year))].map(y =>
          y ? `<optgroup label="${ordinal(y)} year">${choices.filter(x => x.year === y).map(opt).join('')}</optgroup>` : choices.filter(x => !x.year).map(opt).join('')).join('')}</select>
      </label>` : '';
    const yearField = !choices.length && years.length > 1 ? `<label class="field">Year
        <select id="my-year"><option value="0">All years</option>${years.map(y =>
          `<option value="${y}"${y === state.year ? ' selected' : ''}>${ordinal(y)} year</option>`).join('')}</select>
      </label>` : '';
    const progs = `<label class="field">Your program
        <select id="my-program"><option value="">Choose your program…</option><option value="${ALL_PROGRAMS}"${state.myProgram === ALL_PROGRAMS ? ' selected' : ''}>All programs</option>${ownPrograms.map(p =>
          `<option value="${esc(p.code)}"${p.code === state.myProgram ? ' selected' : ''}>${esc(p.label)}</option>`).join('')}</select>
      </label>` + sectionField;
    // Period filter in step 1 too (owner); the same choice as the Filter in step 2.
    const period = `<label class="field">Period
        <select id="my-period"><option value="">All periods</option>${data.units.map(u =>
          `<option value="${esc(u.code)}"${u.code === state.unit ? ' selected' : ''}>${esc(unitNames.get(u.code))}</option>`).join('')}</select>
      </label>`;
    // Program and Period sit above the step arrows (owner, 7 Dec 2026), outside the scrolling list.
    const fields = $('step1-fields');
    if (fields.dataset.html !== progs || !fields.contains(document.activeElement)) { fields.innerHTML = progs; fields.dataset.html = progs; }
    // Period sits under the arrows in step 1 (owner, 9 Dec 2026): Program, sentence, arrows, Period.
    const per = $('step1-period');
    const perHtml = state.myProgram && (!choices.length || state.section) ? (yearField ? `<div class="year-period">${yearField}${period}</div>` : period) : '';
    if (per.dataset.html !== perHtml || !per.contains(document.activeElement)) { per.innerHTML = perHtml; per.dataset.html = perHtml; }
    const lastField = [...fields.querySelectorAll('.field')].pop();
    if (stepTip && stepTip.previousElementSibling !== lastField) lastField.after(stepTip);
    if (!state.myProgram) {
      $('course-list').innerHTML = `<div class="step1"><p class="pc-intro">Choose your program to see its courses.</p>` +
        `<button type="button" class="pc-skip" data-act="skip">I have no program courses: go to Electives</button></div>`;
      return;
    }
    if (choices.length && !state.section) {
      $('course-list').innerHTML = `<div class="step1"><p class="pc-intro">Choose your section to add its courses.</p></div>`;
      return;
    }
    // By section: the section's courses (or the year's, when it has no sections) come first, then the program's others.
    const chosen = choices.find(x => x.id === state.section && x.year);
    const isOwn = c => !!chosen && (chosen.n ? !!sectionOption(c, chosen.id) : yearsOf(c).includes(chosen.year));
    const courses = data.courses.filter(c => inMyProgram(c) && (!state.unit || c.units.includes(state.unit))
      && (!state.year || yearsOf(c).includes(state.year)));
    const order = u => { const i = data.units.findIndex(x => x.code === u); return i < 0 ? 99 : i; };
    // By year first (the earliest when a course is in several), then by period: "1st year · Semester 2".
    const groups = new Map();
    courses.slice().sort((a, b) => isOwn(b) - isOwn(a) || yearOf(a) - yearOf(b) || order(a.units[0]) - order(b.units[0]) || a.name.localeCompare(b.name)).forEach(c => {
      const y = site.byYear ? (state.year || yearOf(c)) : 0;
      const period = c.units.map(u => unitNames.get(u) || u).join(' / ') || 'Other';
      const key = isOwn(c) ? `${ordinal(chosen.year)} year${chosen.n ? ' · Section ' + chosen.n : ''}`
        : (chosen ? 'Other courses · ' : '') + (y && y < 99 ? ordinal(y) + ' year · ' : '') + period;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(c);
    });
    const row = c => {
      const sel = state.fixed.get(c.code);
      const picking = state.pickFixed === c.code;
      const on = !!sel || picking;
      let section = '';
      const own = sectionOption(c, state.section);   // by section: the section decides the class, so it can't be changed
      const shifts = yearShifts(c);                  // by section: 3rd year, every shift always shown
      if (own && sel) {
        section = `<span class="pc-one">${esc(own.label)} · ${esc(slotText(own))}</span>`;
      } else if (shifts) {
        section = `${picking ? '<span class="dd-label">Choose your shift</span>' : ''}${optionsHtml(c, sel ? sel.option : '', list.filter(e => e.course !== c), shifts)}`;
      } else if (picking || (sel && c.options.length > 1 && !sel.option)) {
        // Just ticked (or dropped on the timetable): the sections as a list, as in step 2; pointing
        // at one shows it dashed on the timetable.
        section = `<span class="dd-label">Choose your section</span>${optionsHtml(c, '', list.filter(e => e.course !== c))}`;
      } else if (on && c.options.length > 1 && state.editFixed === c.code) {
        // Changing the section: the same list as when ticking; pointing at one shows it dashed (owner).
        section = `<span class="dd-label">Change your section</span>${optionsHtml(c, sel.option, list.filter(e => e.course !== c))}`;
      } else if (on && c.options.length > 1) {
        const cur = c.options.find(o => o.id === sel.option);
        section = `<button type="button" class="pc-change dd-btn" data-act="edit-fixed" aria-expanded="false" aria-label="Your section of ${esc(c.name)}: ${esc(cur ? cur.label : '')}. Change section">` +
          `<span>${esc(cur ? `${cur.label} · ${slotText(cur)}` : 'Choose your section…')}</span><i aria-hidden="true"></i></button>`;
      } else if (on) {
        section = `<span class="pc-one">${esc(c.options[0].label)} · ${esc(slotText(c.options[0]))}</span>`;
      }
      const n = c.options.length;
      // An unticked course can also be dragged onto the timetable to tick it.
      return `<div class="pc-row${on ? ' on' : ''}" data-code="${esc(c.code)}"${on ? '' : ' draggable="true"'}>
        <label><input type="checkbox" data-code="${esc(c.code)}"${on ? ' checked' : ''}>
          <span><b>${esc(c.name)}</b><small>${esc([nameNote(c), own ? (sel ? '' : `${own.label} · ${slotText(own)}`) : shifts ? `${shifts.length} shift${shifts.length === 1 ? '' : 's'}` : n === 1 ? slotText(c.options[0]) : `${n} sections`].filter(Boolean).join(' · '))}</small></span></label>
        ${section}</div>`;
    };
    // No "Lock and add electives" button (owner): the step arrows lead on, the Electives one moves.
    $('course-list').innerHTML = `<div class="step1${isExchange() ? ' exchange' : ''}">
      <p class="pc-error" id="pc-error" role="alert" hidden></p>
      ${site.trim ? '' : '<p class="pc-intro">Tick the courses Student Affairs enrolled you in, and choose your section. They will be locked in every draft.</p>'}
      ${[...groups].map(([name, cs]) => `<div class="list-divider">${esc(name)}</div>${cs.map(row).join('')}`).join('') || `<p class="cc-meta" style="padding:4px">No courses of your program in this period${state.year ? ' and year' : ''}.</p>`}
    </div>`;
  }

  // The sections of a course as a list of one-line buttons. Pointing at one (or moving to it
  // with the keyboard) tries it on the timetable; clicking keeps it.
  // only = just these sections (the 3rd-year shifts), otherwise all of them.
  function optionsHtml(course, current, list, only) {
    return `<div class="sec-list${only ? ' shifts' : ''}" role="group" aria-label="Sections of ${esc(course.name)}">` +
      (only || course.options).map(o => {
        const on = o.id === current;
        const fits = optionFits(course, o, list);
        return `<button type="button" class="sec${on ? ' on' : ''}${fits ? '' : ' bad'}" data-opt="${esc(o.id)}" aria-pressed="${on}">` +
          `<span class="ol"><b>${esc(o.label)}</b> ${esc(slotText(o))}</span>` +
          `<small>${on ? (only ? 'Your shift' : site.trim ? 'Your section' : 'chosen') : fits ? '✓ fits' : '⚠ overlaps'}</small></button>`;
      }).join('') + '</div>';
  }

  // A course not added yet: its name, "+ Add" and one short line (period, sections).
  function cardHtml(course, list) {
    if (site.twoSteps) return tickCardHtml(course, list);
    // "+ Add" on a course with several sections: pick the section here; the course is added on pick.
    if (state.picking === course.code) {
      return `<article class="course-card picking" data-code="${esc(course.code)}">
        <div class="cc-head">
          <h3>${esc(course.name)}</h3>
          <button class="add-btn" data-act="cancel" aria-label="Cancel adding ${esc(course.name)}">Cancel</button>
        </div>
        <div class="cc-body"><span class="dd-label">Choose your section</span>${optionsHtml(course, '', list)}</div></article>`;
    }
    const periods = course.units.map(u => unitNames.get(u) || u).join(' / ');
    const n = course.options.length;
    const what = n === 1 ? slotText(course.options[0]) : `${n} sections`;
    const added = state.selections.has(course.code);
    const btn = added
      ? `<button class="add-btn is-added${fresh.has(course.code) ? ' just-added' : ''}" data-act="remove" aria-label="Remove ${esc(course.name)}">` +
        `<span class="when-idle">Added<svg class="ck" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5 12.5l4.5 4.5L19 7"/></svg></span><span class="when-hover">Remove ✕</span></button>`
      : `<button class="add-btn" data-act="add" aria-label="Add ${esc(course.name)}">+ Add</button>`;
    return `<article class="course-card${added ? ' is-added' : ''}"${added ? '' : ' draggable="true"'} data-code="${esc(course.code)}">
      <div class="cc-head">
        <h3>${esc(course.name)}</h3>
        ${btn}
      </div>
      <div class="cc-meta">${esc([periods, what].filter(Boolean).join(' · '))}</div></article>`;
  }

  // Undergraduate step 2: a tick box instead of "+ Add" (owner's choice, as in step 1). Ticking a
  // course with several sections shows its sections; it is added when one is picked. Unticking
  // removes it (or cancels the pick).
  function tickCardHtml(course, list) {
    const picking = state.picking === course.code;
    const added = state.selections.has(course.code);
    const n = course.options.length;
    const periods = course.units.map(u => unitNames.get(u) || u).join(' / ');
    const what = n === 1 ? slotText(course.options[0]) : `${n} sections`;
    // An added course with several sections: its section as a button that opens the list (current one
    // highlighted, pointing shows it dashed), as in the Mandatory step (owner). Clicking the name does the same.
    const sel = state.selections.get(course.code);
    const cur = added && sel && course.options.find(o => o.id === sel.option);
    let change = '';
    if (added && n > 1 && state.editSel === course.code) {
      change = `<div class="cc-body"><span class="dd-label">Change your section</span>${optionsHtml(course, sel.option, list.filter(e => e.course !== course.code && e.course !== course))}</div>`;
    } else if (cur && n > 1) {
      change = `<div class="cc-body"><button type="button" class="pc-change dd-btn" data-act="edit-sel" aria-label="Your section of ${esc(course.name)}: ${esc(cur.label)}. Change section">` +
        `<span>${esc(`${cur.label} · ${slotText(cur)}`)}</span><i aria-hidden="true"></i></button></div>`;
    }
    return `<article class="course-card tick-card${added ? ' is-added' : ''}${picking ? ' picking' : ''}"${added || picking ? '' : ' draggable="true"'} data-code="${esc(course.code)}">
      <label class="cc-tick"><input type="checkbox" class="cc-check" data-code="${esc(course.code)}"${added || picking ? ' checked' : ''}>
        <span><h3>${esc(course.name)}</h3><span class="cc-meta">${esc([nameNote(course), periods, what].filter(Boolean).join(' · '))}</span></span></label>
      ${picking ? `<div class="cc-body"><span class="dd-label">Choose your section</span>${optionsHtml(course, '', list)}</div>` : change}</article>`;
  }

  /* ---------- Rendering: Your courses (tiles above the timetable) ---------- */

  // One small tile per added course, in the course colour: short name, full name, section
  // (a dropdown when the course has several), exam dates, overlap warning, × to remove.
  function renderMine(list, clashes) {
    let added = allEntries().map(a => list.find(e => e.course === a.course) || a);
    // New design: a course shows in its period only once its section is picked (owner). A saved course
    // whose section is no longer offered goes in an orange warning box on top, to pick a new one (owner).
    const lost = site.trim ? added.filter(e => !e.option) : [];
    if (site.trim) added = added.filter(e => e.option);
    const warn = lost.length ? `<div class="mine-warn" role="alert"><div class="mine-warn-head">⚠ Choose a new section</div>` +
      `<p>${lost.length === 1 ? 'Your section for this course is' : 'Your sections for these courses are'} no longer offered. Pick another one to put ${lost.length === 1 ? 'it' : 'them'} back on your timetable.</p>` +
      `<div class="tiles">${lost.map(e => tileHtml(e, list, clashes)).join('')}</div></div>` : '';
    $('mine-bar').textContent = `${site.trim ? 'Your courses and sections' : 'Your courses'} · ${added.length + lost.length}`;
    if (state.open && !state.selections.has(state.open)) state.open = '';
    const empty = `<p class="mine-empty">${site.twoSteps ? 'None yet. Tick a course in the list.' : 'None yet. Press “+ Add” on a course in the list.'}</p>`;
    const terms = data.terms;
    if (!added.length) {
      $('mine').innerHTML = warn || empty;
    } else if (site.trim && terms.length > 1) {
      // By period, like the grids below (owner's choice "B"): one column per trimester; a course that
      // runs in every trimester (a semester course) sits once in a row across the columns.
      const termsOf = e => terms.filter(t => e.option.sessions.some(inTermOf(t)));
      const span = [];
      const cols = terms.map(() => []);
      added.forEach(e => {
        const ts = termsOf(e);
        if (ts.length === terms.length) span.push(e);
        else cols[ts.length ? terms.indexOf(ts[0]) : 0].push(e);
      });
      const sem = data.units.find(u => /^S/.test(u.code));
      const tiles = es => `<div class="tiles">${es.map(e => tileHtml(e, list, clashes)).join('')}</div>`;
      $('mine').innerHTML = warn + `<div class="mine-cols">` +
        (span.length ? `<div class="mine-group mine-span"><div class="mine-head">${esc(sem ? unitNames.get(sem.code) + ' · ' : '')}Both trimesters</div>${tiles(span)}</div>` : '') +
        terms.map((t, i) => `<div class="mine-group"><div class="mine-head">${esc(t.label)}</div>${cols[i].length ? tiles(cols[i]) : '<p class="mine-none">None</p>'}</div>`).join('') +
        `</div>`;
    } else {
      $('mine').innerHTML = warn + `<div class="tiles">${added.map(e => tileHtml(e, list, clashes)).join('')}</div>`;
    }
    // An open dropdown that would run off the right edge opens towards the left instead.
    const pop = document.querySelector('.tile.open .sec-list');
    if (pop && pop.getBoundingClientRect().right > document.documentElement.clientWidth - 8) pop.parentNode.classList.add('to-left');
  }

  function tileHtml(entry, list, clashes) {
    const course = entry.course;
    const open = state.open === course.code;
    const mine = clashes.filter(c => c.x === entry || c.y === entry);
    const others = [...new Set(mine.map(c => (c.x === entry ? c.y : c.x).course.name))];
    const hours = entry.option ? slotText(entry.option) : '';

    let section;
    if (entry.locked) {
      // A locked program course: its section as plain text; changed in step 1 only.
      section = `<span class="one" title="${esc(hours)}">${entry.option ? esc(entry.option.label) : (site.trim ? 'Choose it in the Mandatory step' : 'Section: choose it in step 1')}</span>`;
    } else if (!entry.option) {
      // Older saves, or a section that disappeared from the data: the section must be picked again.
      section = `<button type="button" class="dd-btn pending" data-act="toggle" aria-expanded="${open}"><span>Choose a section…</span><i aria-hidden="true"></i></button>`;
    } else if (course.options.length > 1) {
      section = `<button type="button" class="dd-btn" data-act="toggle" aria-expanded="${open}" title="${esc(hours)}" aria-label="Section of ${esc(course.name)}: ${esc(entry.option.label)}. Change section"><span>${esc(entry.option.label)}</span><i aria-hidden="true"></i></button>`;
    } else {
      section = `<span class="one" title="${esc(hours)}">${esc(entry.option.label)}</span>`;
    }

    // Exam dates (with ⚠ when another of your exams is the same day).
    const myExams = entry.option ? E.examsForOption(course, entry.option, examLink.byCode.get(course.code) || []) : [];
    const examText = myExams.map(x => {
      const clash = examInfo.clashDates.has(x.date);
      const day = `${E.weekdayShort(x.date)} ${S.shortDate(x.date)}`;
      return `<span${clash ? ' class="clash" title="Another of your exams is on this day"' : ''}>${clash ? '⚠ ' : ''}${site.seasonsByTerm ? '' : esc(seasonName(x, true)) + ' '}${day}</span>`;
    }).join(', ');
    const notes = entry.option
      ? [...new Set(entry.option.sections.flatMap(s => s.studentNotes))].map(n => `<span class="tile-note" title="${esc(n)}">ℹ ${esc(n)}</span>`).join('')
      : '';

    return `<article class="tile${fresh.has(course.code) ? ' enter' : ''}${entry.mand ? ' locked' : ''}${mine.length ? ' conflict' : ''}${open ? ' open' : ''}" data-code="${esc(course.code)}"
        style="--course-color:${entry.color[0]};--course-bg:${entry.color[1]}">
      ${entry.mand
        ? `<span class="tile-lock" title="${state.step === 1 ? 'Mandatory course: locked when you go to Electives' : 'Mandatory course, locked: remove it in the Mandatory step'}" aria-label="Mandatory course">${padlock()}</span>` + (state.step === 1 ? `<button type="button" class="tile-x" data-act="remove" title="Remove ${esc(course.name)}" aria-label="Remove ${esc(course.name)}">×</button>` : '')
        : `<button type="button" class="tile-x" data-act="remove" title="Remove ${esc(course.name)}" aria-label="Remove ${esc(course.name)}">×</button>`}
      <b title="${esc(course.name)}">${esc(courseTitle(course))}</b>
      ${site.trim ? '' : `<span class="tile-name" title="${esc(course.name)}">${esc(course.name)}</span>`}
      ${section}
      <span class="tile-info">${examText && !site.trim ? `<span>${site.seasonsByTerm ? 'Exam ' : ''}${examText}</span>` : ''}${others.length ? `<em title="Overlaps with ${esc(others.join(', '))}">⚠ overlaps</em>` : ''}</span>
      ${notes}${open ? optionsHtml(course, entry.option ? entry.option.id : '', list) : ''}</article>`;
  }

  /* ---------- Rendering: timetable ---------- */

  // Places overlapping blocks side by side within a day column.
  function layoutDay(items) {
    items.sort((a, b) => a.s.start - b.s.start || b.s.end - a.s.end);
    let cluster = [];
    let clusterEnd = -1;
    const flush = () => {
      const lanes = [];
      cluster.forEach(it => {
        let lane = lanes.findIndex(end => end <= it.s.start);
        if (lane === -1) { lane = lanes.length; lanes.push(0); }
        lanes[lane] = it.s.end;
        it.lane = lane;
      });
      cluster.forEach(it => { it.lanes = lanes.length; });
      cluster = [];
    };
    items.forEach(it => {
      if (cluster.length && it.s.start >= clusterEnd) flush();
      cluster.push(it);
      clusterEnd = Math.max(clusterEnd, it.s.end);
    });
    if (cluster.length) flush();
    return items;
  }

  // The section being tried on the timetable (see state.preview), as an entry like those
  // of the list, or null. A course not added yet gets the colour it would take.
  function previewEntry(list) {
    const p = state.preview;
    const course = p && data.byCode.get(p.code);
    const option = course && course.options.find(o => o.id === p.option);
    if (!option) return null;
    const current = list.find(e => e.course === course);
    if (current && current.option === option) return null;
    const sel = state.fixed.get(course.code) || state.selections.get(course.code);
    // Dashed in the colour the course will take: mandatory while it is picked in step 1.
    const color = colorFor(sel, (state.fixed.has(course.code) || state.pickFixed === course.code || (state.step === 1 && !!yearShifts(course))) && !isExchange());
    return { course, option, color, fits: optionFits(course, option, list) };
  }

  function renderTimetable(list, clashes) {
    const clashDays = new Set();
    const ghost = previewEntry(list);
    const terms = shownTerms();
    const periods = examSource.periods || [];
    const grids = terms.map(term => {
      const termClashes = clashesIn(term, clashes);
      const clashIds = new Set(termClashes.flatMap(c => [c.a.id, c.b.id]));
      termClashes.forEach(c => clashDays.add(c.a.day));
      const inTerm = inTermOf(term);

      let html = '<div class="tt-corner"></div>';
      S.WEEKDAYS.forEach((d, i) => {
        html += `<div class="tt-dayhead${i === state.day ? ' current' : ''}" title="${d}">${S.WEEKDAYS_SHORT[i]}</div>`;
      });
      html += '<div class="tt-times">';
      for (let b = 0; b < BLOCKS; b++) html += `<div class="tt-time">${S.formatTime(S.DAY_START + b * 90)}</div>`;
      html += '</div>';

      let shownCount = 0;
      S.WEEKDAYS.forEach((d, day) => {
        const items = [];
        const onDay = s => s.day === day && inTerm(s) && s.end > S.DAY_START && s.start < S.DAY_END;
        list.forEach(e => e.option.sessions.forEach(s => { if (onDay(s)) items.push({ e, s }); }));
        shownCount += items.length;
        if (ghost) ghost.option.sessions.forEach(s => { if (onDay(s)) items.push({ e: ghost, s, ghost: true }); });
        html += `<div class="tt-day${day === state.day ? ' current' : ''}" style="height:calc(var(--block-h) * ${BLOCKS})">`;
        layoutDay(items).forEach(it => {
          const { e, s, lane, lanes } = it;
          const start = Math.max(s.start, S.DAY_START);
          const end = Math.min(s.end, S.DAY_END);
          const top = (start - S.DAY_START) / SPAN * 100;
          const height = (end - start) / SPAN * 100;
          const left = lane / lanes * 100;
          const width = 100 / lanes;
          const place = `top:calc(${top}% + 1px);height:calc(${height}% - 2px);left:calc(${left}% + 2px);width:calc(${width}% - 4px);--ev-fg:${e.color[0]};--ev-bg:${e.color[1]};--ev-on:${e.color[2] || '#FFFFFF'}`;
          if (it.ghost) {
            // A section being tried: dashed, with its short name, section and whether it fits.
            html += `<div class="event ghost${e.fits ? '' : ' bad'}" style="${place}"><b>${esc(blockName(e.course))} · ${esc(sectionLabel(s))} ${e.fits ? '✓' : '⚠'}</b></div>`;
            return;
          }
          const clash = clashIds.has(s.id);
          // The section the student is about to replace is faded while another one is tried.
          const fading = ghost && ghost.course === e.course;
          // The name and its section (shift number) after it; time and room are in the tooltip.
          const tip = `${e.course.name}\n${sectionLabel(s)} · ${timeRange(s)}${s.room ? ' · ' + s.room : ''}${clash ? '\n⚠ Overlaps with another class' : ''}`;
          html += `<div class="event${clash ? ' clash' : ''}${clash && pulse.has(s.id) ? ' pulse' : ''}${fading ? ' fading' : ''}${e.mand ? ' locked' : ''}" title="${esc(tip)}${e.mand ? '\nMandatory course (locked)' : ''}"${e.locked && state.step !== 1 ? '' : ' draggable="true"'} data-code="${esc(e.course.code)}" style="${place}">
            ${e.mand ? `<span class="ev-lock${state.step === 1 ? ' with-x' : ''}">${padlock()}</span>` + (state.step === 1 ? `<button class="ev-remove" data-code="${esc(e.course.code)}" title="Remove ${esc(e.course.name)} from my timetable" aria-label="Remove ${esc(e.course.name)}">×</button>` : '') : `<button class="ev-remove" data-code="${esc(e.course.code)}" title="Remove ${esc(e.course.name)} from my timetable" aria-label="Remove ${esc(e.course.name)}">×</button>`}
            <b>${clash && lanes === 1 ? '<span class="warn">⚠</span> ' : ''}${esc(blockName(e.course))}</b><span class="ev-sec">${esc(sectionLabel(s))}</span>
          </div>`;
        });
        html += '</div>';
      });

      if (!data.courses.length) {
        html += `<div class="tt-empty">There is no timetable available<br>at the moment.</div>`;
      } else if (!list.length && !ghost) {
        html += state.selections.size
          ? `<div class="tt-empty">Pick a section for your courses<br>to see them here.</div>`
          : `<div class="tt-empty">Your timetable is empty.<br>${site.twoSteps ? 'Tick courses in the list or drag them here.' : 'Add courses with “+ Add” or drag them here.'}</div>`;
      } else if (!shownCount && !ghost) {
        html += `<div class="tt-empty">None of your courses have classes in this ${term ? 'trimester' : 'period'}.</div>`;
      }
      // The exams of this trimester sit under its grid.
      const mine = term ? periods.filter(p => seasonTerm.get(p.id) === term) : periods;
      return `<div class="tt-term">${term ? `<h3>${esc(term.label)}</h3>` : ''}<div class="timetable">${html}</div>${mine.map(p => seasonHtml(p, term && term.label)).join('')}</div>`;
    });
    // Exam seasons that fall in no trimester of the timetable get a column of their own.
    const loose = terms[0] ? periods.filter(p => !seasonTerm.get(p.id)) : [];
    if (loose.length) grids.push(`<div class="tt-term"><h3>Other exams</h3>${loose.map(p => seasonHtml(p, '')).join('')}</div>`);
    $('timetable').innerHTML = grids.join('');

    $('day-tabs').innerHTML = S.WEEKDAYS_SHORT.map((d, i) =>
      `<button role="tab" data-day="${i}" aria-selected="${i === state.day}" class="${i === state.day ? 'active' : ''}${clashDays.has(i) ? ' has-clash' : ''}">${d}${clashDays.has(i) ? ' ⚠' : ''}</button>`).join('');
  }

  function renderBanner(list, clashes) {
    const banner = $('banner');
    const pending = allEntries().filter(e => !e.option).map(e => e.course.name);
    const pendingNote = pending.length ? ` Pick a section for: ${pending.join(', ')}.` : '';
    banner.hidden = false;
    if (!list.length && pending.length) {
      banner.className = 'banner';
      banner.textContent = `Choose your section in ${site.trim ? 'Your courses and sections' : 'Your courses'} to place ${pending.length === 1 ? 'this course' : 'these courses'} on the timetable.` + pendingNote;
      return;
    }
    if (!list.length) {
      if (site.trim) { banner.hidden = true; return; }   // the empty timetable says it
      banner.className = 'banner';
      banner.innerHTML = site.twoSteps && state.step === 1
        ? 'Start with step 1: tick the program courses Student Affairs enrolled you in.'
        : 'Start by adding courses from the list. ' + site.startHint;
      return;
    }
    // Overlaps are listed per trimester (a semester course can clash in both).
    const terms = shownTerms();
    // One line per pair of courses and time slot, naming the trimester(s) it happens in.
    const lines = new Map();
    terms.forEach(term => {
      clashesIn(term, clashes).forEach(c => {
        const key = [c.x.course.code, c.y.course.code, c.a.day, c.a.start, c.b.start].join('|');
        if (!lines.has(key)) lines.set(key, { c, terms: [] });
        if (term && !lines.get(key).terms.includes(term.label)) lines.get(key).terms.push(term.label);
      });
    });
    const items = [...lines.values()].map(({ c, terms: where }) =>
      `<li>${terms.length > 1 && where.length ? `<b>${esc(where.join(' and '))}:</b> ` : ''}<b>${esc(c.x.course.name)}</b> (${esc(sectionLabel(c.a))}) and <b>${esc(c.y.course.name)}</b> (${esc(sectionLabel(c.b))}) · ${S.WEEKDAYS_SHORT[c.a.day]} ${timeRange(c.a)} / ${timeRange(c.b)}</li>`);
    if (items.length) {
      banner.className = 'banner bad';
      banner.innerHTML = `<strong>⚠ ${items.length} overlap${items.length === 1 ? '' : 's'}.</strong> ` +
        `Try another section for one of these courses:<ul>${items.join('')}</ul>${esc(pendingNote)}`;
      return;
    }
    if (site.trim && !pending.length) { banner.hidden = true; return; }   // nothing wrong: no message
    banner.className = pending.length ? 'banner' : 'banner ok';
    banner.textContent = `✓ No timetable overlaps · ${list.length} course${list.length === 1 ? '' : 's'}.` + pendingNote;
  }

  /* ---------- Rendering: exam calendar ---------- */

  // Each exam season belongs to the trimester it falls in (Midterms -> Trimester 1,
  // Endterms -> Trimester 2): the one whose weeks contain its first day, else the
  // latest trimester started by then. Students see the trimester, not the planner's name.
  const seasonTerm = new Map((examSource.periods || []).map(p => {
    const first = E.seasonDays(p)[0];
    const term = data.terms.find(t => first >= t.start && first <= S.addDays(t.end, 6)) ||
      data.terms.filter(t => t.start <= first).pop() || null;
    return [p.id, term];
  }));

  // "Trimester 1" (long) or "T1" (short); the planner's season name if no trimester fits,
  // or on sites where several seasons share a trimester (undergraduate: Endterms and Final Exams).
  function seasonName(exam, short) {
    const term = seasonTerm.get(exam.period);
    if (!term || !site.seasonsByTerm) return short ? E.seasonSingular(exam.season) : exam.season;
    return short ? term.id : term.label;
  }

  function examItems(list) {
    return list.flatMap(e => E.examsForOption(e.course, e.option, examLink.byCode.get(e.course.code) || [])
      .map(exam => ({ course: e.course, color: e.color, exam })));
  }

  // An exam in the list: the course name on its colour, with the same × as a class block
  // (it removes the course) and, like a block, it can be dragged back to the course list.
  function examChip(it, clash) {
    const locked = state.fixed.has(it.course.code);
    // Same rule as the "Your courses" chips: a padlock on mandatory courses, which also get the ×
    // (and can be dragged off) in step 1 only; electives always have the ×.
    const removable = !locked || (site.twoSteps && state.step === 1);
    const x = `<button class="ev-remove" data-code="${esc(it.course.code)}" title="Remove ${esc(it.course.name)} from my timetable" aria-label="Remove ${esc(it.course.name)}">×</button>`;
    const mand = locked && !isExchange();
    const lock = mand && site.typeColors ? `<span class="ex-lock" aria-label="Mandatory course">${padlock()}</span>` : '';
    return `<span class="ex-chip${clash ? ' clash' : ''}${mand ? ' locked' : ''}"${removable ? ' draggable="true"' : ''} data-code="${esc(it.course.code)}" style="--chip-fg:${it.color[0]};--chip-bg:${it.color[1]}"
      title="${esc(it.course.name)} – ${esc(seasonName(it.exam))} exam">${esc(it.course.name)}${lock}${removable ? x : ''}</span>`;
  }


  function dayLabel(d) {
    return `${E.weekdayShort(d)} ${S.shortDate(d)}`;
  }

  // The exams of the student's courses: who clashes with whom, kept for the grids and tiles.
  let examInfo = { clashDates: new Set(), byDate: new Map(), clashes: [], count: 0 };

  function renderExams(list) {
    const items = examItems(list);
    const res = E.findExamClashes(items);
    examInfo = { clashDates: res.clashDates, byDate: res.byDate, clashes: res.clashes, count: items.length };

    // No separate banner for exams on the same day (owner's choice, Dec 2026): the exam list
    // already shows that day in red with ⚠, and the course tiles mark the exam in red.

    const without = list.filter(e => !E.examsForOption(e.course, e.option, examLink.byCode.get(e.course.code) || []).length)
      .map(e => e.course.name);
    $('exam-note').textContent = examSource.exams.length
      ? (site.trim ? '' : 'Exam times and rooms are not in the calendar yet.') +
        // Trimmed page: no "No exam date found" line (owner, Dec 2026).
        (without.length && !site.trim ? ` No exam date found for: ${without.join('; ')} – check with your program.` : '')
      : 'The exam calendar has not been published yet.';
  }

  // One list by date per season (owner's choice), under the timetable of its trimester.
  // termLabel: the trimester the list sits under, printed in its heading (on paper the grids are on page 1).
  function seasonHtml(p, termLabel) {
    const inSeason = d => (examInfo.byDate.get(d) || []).filter(it => it.exam.period === p.id);
    const rows = E.seasonDays(p).filter(d => inSeason(d).length).map(d => {
      const clash = examInfo.clashDates.has(d);
      return `<li class="${clash ? 'clash' : ''}"><span class="when">${clash ? '<span class="warn">⚠</span> ' : ''}${dayLabel(d)}</span>
        <span class="what">${inSeason(d).map(it => examChip(it, clash)).join('')}</span></li>`;
    }).join('');
    // Where several seasons share a trimester (undergraduate), each list says which one it is.
    return `<div class="ex-season">
      <h4>Exams${termLabel ? `<span class="print-term"> · ${esc(termLabel)}</span>` : ''}${site.seasonsByTerm ? '' : ` <small>· ${esc(p.season)}</small>`}</h4>
      <ul class="ex-list">${rows || `<li class="empty">No exams for your courses in this ${site.seasonsByTerm ? 'trimester' : 'season'}.</li>`}</ul>
    </div>`;
  }

  // What was last drawn, so trying a section redraws the timetable only.
  let drawn = { list: [], clashes: [] };

  // Motion (design system): what changed since the last update gets a one-time animation:
  // a newly added course's button and tile, and a newly found overlap block.
  let fresh = new Set(), pulse = new Set(), prevAdded = null, prevClash = null;

  function update() {
    const list = entries();
    const clashes = findClashes(list);
    drawn = { list, clashes };
    const added = new Set(allEntries().map(e => e.course.code));
    const clashIds = new Set(clashes.flatMap(c => [c.a.id, c.b.id]));
    fresh = prevAdded ? new Set([...added].filter(c => !prevAdded.has(c))) : new Set();
    pulse = prevClash ? new Set([...clashIds].filter(i => !prevClash.has(i))) : new Set();
    renderExams(list);
    renderList(list);
    renderMine(list, clashes);
    renderTimetable(list, clashes);
    renderBanner(list, clashes);
    renderDrafts();
    prevAdded = added; prevClash = clashIds; fresh = new Set(); pulse = new Set();
    $('switch-count').textContent = added.size ? `(${added.size})` : '';
    $('show-timetable').classList.toggle('has-clash', clashes.length > 0 || examInfo.clashes.length > 0);
    persist();
  }

  // Tries a section on the timetable (null stops): only the grids are redrawn, so the
  // list the student is pointing at stays in place.
  function setPreview(code, option) {
    let next = code ? { code, option } : null;
    // Pointing away from a section goes back to the open suggestion, if any.
    if (!next && state.suggest.on) {
      const cur = currentSuggestion(drawn.list);
      if (cur.pick) next = { code: cur.pick.course.code, option: cur.pick.option.id };
    }
    const same = (!next && !state.preview) || (next && state.preview && next.code === state.preview.code && next.option === state.preview.option);
    if (same) return;
    state.preview = next;
    renderTimetable(drawn.list, drawn.clashes);
  }

  /* ---------- Calendar export (.ics) ---------- */

  const VTIMEZONE = [
    'BEGIN:VTIMEZONE', 'TZID:Europe/Lisbon',
    'BEGIN:DAYLIGHT', 'TZOFFSETFROM:+0000', 'TZOFFSETTO:+0100', 'TZNAME:WEST',
    'DTSTART:19700329T010000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'END:DAYLIGHT',
    'BEGIN:STANDARD', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0000', 'TZNAME:WET',
    'DTSTART:19701025T020000', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'END:STANDARD',
    'END:VTIMEZONE',
  ];

  function icsText(s) {
    return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  }

  // Long lines must be split ("folded") for calendar apps.
  function icsFold(line) {
    const out = [];
    while (line.length > 74) { out.push(line.slice(0, 74)); line = ' ' + line.slice(74); }
    out.push(line);
    return out.join('\r\n');
  }

  function icsLocal(iso, minutes) {
    return iso.replace(/-/g, '') + 'T' + S.formatTime(minutes).replace(':', '') + '00';
  }

  function buildIcs(list) {
    const now = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
    const lines = [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Catolica Lisbon//Schedule Sandbox//EN',
      'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:My timetable (Schedule Sandbox)',
      'X-WR-TIMEZONE:Europe/Lisbon', ...VTIMEZONE,
    ];
    let count = 0;
    list.forEach(e => {
      const notes = [...new Set(e.option.sections.flatMap(s => s.studentNotes))];
      e.option.sessions.forEach(s => {
        s.weeks.forEach(w => {
          const date = S.classDate(w, s.day);
          const uid = [e.course.code, s.sectionName, date, s.start].join('-').replace(/[^A-Za-z0-9-]/g, '') + '@schedule-sandbox';
          lines.push(
            'BEGIN:VEVENT',
            'UID:' + uid,
            'DTSTAMP:' + now,
            'DTSTART;TZID=Europe/Lisbon:' + icsLocal(date, s.start),
            'DTEND;TZID=Europe/Lisbon:' + icsLocal(date, s.end),
            'SUMMARY:' + icsText(`${e.course.name} (${sectionLabel(s)})`),
          );
          if (s.room) lines.push('LOCATION:' + icsText(s.room));
          lines.push('DESCRIPTION:' + icsText(`${e.course.code}${e.course.acronym ? ' · ' + e.course.acronym : ''}${notes.length ? '\n' + notes.join('\n') : ''}`));
          lines.push('END:VEVENT');
          count++;
        });
      });
    });
    // Exams as all-day events (times are not known yet).
    examItems(list).forEach(({ course, exam }) => {
      const day = exam.date.replace(/-/g, '');
      const next = S.addDays(exam.date, 1).replace(/-/g, '');
      lines.push(
        'BEGIN:VEVENT',
        'UID:' + ['exam', course.code, exam.period, day].join('-').replace(/[^A-Za-z0-9-]/g, '') + '@schedule-sandbox',
        'DTSTAMP:' + now,
        'DTSTART;VALUE=DATE:' + day,
        'DTEND;VALUE=DATE:' + next,
        'SUMMARY:' + icsText(`Exam: ${course.name} (${seasonName(exam)})`),
        'DESCRIPTION:' + icsText('Time and room to be confirmed. Always check the official exam calendar.'),
        'TRANSP:TRANSPARENT',
        'END:VEVENT',
      );
      count++;
    });
    lines.push('END:VCALENDAR');
    return { text: lines.map(icsFold).join('\r\n') + '\r\n', count };
  }

  /* ---------- Print ---------- */

  function preparePrint() {
    const list = entries();
    $('print-draft').textContent = currentDraft().name;
    $('print-week').textContent = [currentDraft().name, data.terms.map(t => t.label).join(' and ')].filter(Boolean).join(' · ');
    // New design: one line per course, marked in its type colour (mandatory / elective) like the chips.
    const kind = e => !site.typeColors ? '' : state.fixed.has(e.course.code) && !isExchange() ? ' class="pl-mand"' : ' class="pl-elec"';
    $('print-list').innerHTML = (list.length ? `<h4>${site.trim ? 'Your courses and sections' : 'Your courses'}</h4>` : '') + list.map(e =>
      `<p${kind(e)}><b>${esc(e.course.name)}</b> <span class="pl-sec">${esc(e.option.label)}</span> ` +
      `<span class="pl-when">${shownSessions(e.option).map(s => `${S.WEEKDAYS_SHORT[s.day]} ${timeRange(s)}${s.room ? ' · ' + esc(s.room) : ''}`).join('; ')}</span></p>`).join('');
  }

  /* ---------- Events ---------- */

  $('search').addEventListener('input', e => { state.search = e.target.value; update(); });
  if ($('programme')) $('programme').addEventListener('change', e => { state.programme = e.target.value; update(); });
  $('unit').addEventListener('change', e => { state.unit = e.target.value; update(); });

  // Suggest an elective: open, add the one shown, show another, close.
  $('suggest-bar').addEventListener('click', e => {
    const act = e.target.closest('[data-act]');
    if (!act) return;
    const a = act.dataset.act;
    const cur = currentSuggestion(drawn.list);
    state.preview = null;
    if (a === 'suggest') state.suggest = { on: true, i: 0 };
    else if (a === 'suggest-close') state.suggest = { on: false, i: 0 };
    else if (a === 'suggest-next') state.suggest.i++;
    else if (a === 'suggest-add' && cur && cur.pick) { addCourse(cur.pick.course.code, cur.pick.option.id); return; }
    update();
    const next = document.querySelector(a === 'suggest-close' ? '.suggest-open' : '.suggest [data-act="suggest-next"], .suggest-close');
    if (next) next.focus({ preventScroll: true });
  });

  // Course list: "+ Add", Cancel, and picking a section for a course being added.
  $('course-list').addEventListener('click', e => {
    const act = e.target.closest('button[data-act]');
    if (act && act.dataset.act === 'confirm') { goToStep(2); return; }
    if (act && act.dataset.act === 'skip') { goToStep(2); return; }
    // Clicking the name of a ticked course with several sections opens its section list (with the
    // current section highlighted) instead of unticking it; only the tick box unticks (owner).
    const nameHit = !act && e.target.closest('.pc-row.on label') && !e.target.closest('input');
    const nameRow = nameHit && e.target.closest('.pc-row');
    if (nameRow && (sectionOption(data.byCode.get(nameRow.dataset.code), state.section) || yearShifts(data.byCode.get(nameRow.dataset.code)))) { e.preventDefault(); return; }
    if (nameRow && state.fixed.has(nameRow.dataset.code) && data.byCode.get(nameRow.dataset.code).options.length > 1) {
      e.preventDefault();
      const code = nameRow.dataset.code;
      state.editFixed = code;
      state.preview = null;
      update();
      const cur = document.querySelector(`.pc-row[data-code="${CSS.escape(code)}"] .sec.on`);
      if (cur) { cur.focus({ preventScroll: true }); cur.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
      return;
    }
    // Step 2: the section button of an added elective, or its name, opens its section list (owner).
    const tick = e.target.closest('.tick-card.is-added');
    if (tick && data.byCode.get(tick.dataset.code).options.length > 1 &&
        ((act && act.dataset.act === 'edit-sel') || (!act && e.target.closest('.cc-tick') && !e.target.closest('input')))) {
      e.preventDefault();
      const code = tick.dataset.code;
      state.editSel = act && state.editSel === code ? '' : code;
      state.preview = null;
      update();
      const cur = document.querySelector(`.tick-card[data-code="${CSS.escape(code)}"] .sec.on`);
      if (cur) { cur.focus({ preventScroll: true }); cur.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
      return;
    }
    if (act && act.dataset.act === 'edit-fixed') {
      const code = act.closest('.pc-row').dataset.code;
      state.editFixed = state.editFixed === code ? '' : code;
      state.preview = null;
      update();
      const cur = document.querySelector(`.pc-row[data-code="${CSS.escape(code)}"] .sec.on`) || document.querySelector(`.pc-row[data-code="${CSS.escape(code)}"] .sec`);
      if (cur) { cur.focus({ preventScroll: true }); cur.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
      return;
    }
    const pcSec = e.target.closest('.pc-row .sec');
    if (pcSec) {
      const code = pcSec.closest('.pc-row').dataset.code;
      addFixed(code, pcSec.dataset.opt);
      if (yearShifts(data.byCode.get(code))) document.querySelector(`.pc-row[data-code="${CSS.escape(code)}"] .sec.on`).focus({ preventScroll: true });
      return;
    }
    const card = e.target.closest('.course-card');
    if (!card) return;
    const sec = e.target.closest('.sec');
    const btn = e.target.closest('button[data-act]');
    if (sec && state.selections.has(card.dataset.code)) setOption(card.dataset.code, sec.dataset.opt);
    else if (sec) addCourse(card.dataset.code, sec.dataset.opt);
    else if (btn && btn.dataset.act === 'add') addCourse(card.dataset.code);
    else if (btn && btn.dataset.act === 'remove') removeCourse(card.dataset.code);
    else if (btn && btn.dataset.act === 'cancel') { state.picking = ''; state.preview = null; update(); }
  });

  // Step 1: the program, the tick boxes and the section of each ticked course.
  // (Program is in #step1-fields, Period in #step1-period, the rest in the list: one listener on the panel.)
  $('course-list').closest('.list-panel').addEventListener('change', e => {
    const t = e.target;
    if (t.id === 'my-year') {
      state.year = Number(t.value) || 0;
      update();
    } else if (t.id === 'my-section') {
      chooseSection(t.value);
      update();
      $('course-list').scrollTop = 0;
      $('my-section').focus({ preventScroll: true });
    } else if (t.id === 'my-period') {
      state.unit = t.value;
      if ($('unit')) $('unit').value = state.unit;
      update();
    } else if (t.id === 'my-program') {
      if (site.bySection) chooseSection('');   // by section: another program, another section
      state.myProgram = t.value;
      // Courses of another program are unticked.
      [...state.fixed.keys()].forEach(code => { if (!inMyProgram(data.byCode.get(code))) state.fixed.delete(code); });
      update();
    } else if (t.classList.contains('cc-check')) {
      const code = t.dataset.code;
      if (t.checked) addCourse(code);
      else if (state.picking === code) { state.picking = ''; state.preview = null; update(); }
      else removeCourse(code);
      const box = document.querySelector(`.cc-check[data-code="${CSS.escape(code)}"]`);
      const first = document.querySelector(`.course-card.picking[data-code="${CSS.escape(code)}"] .sec`);
      if (first) first.focus({ preventScroll: true }); else if (box) box.focus({ preventScroll: true });
    } else if (t.type === 'checkbox' && t.dataset.code) {
      toggleFixed(t.dataset.code, t.checked);
      const box = document.querySelector(`.pc-row input[data-code="${CSS.escape(t.dataset.code)}"]`);
      if (box) box.focus({ preventScroll: true });
      const sel = document.querySelector(`.pc-row[data-code="${CSS.escape(t.dataset.code)}"] .sec`);
      if (sel && t.checked) sel.focus({ preventScroll: true });
    } else if (t.classList.contains('pc-sec')) {
      const sel = state.fixed.get(t.dataset.code);
      if (sel) { sel.option = t.value; update(); }
    }
  });
  if ($('stepper')) $('stepper').addEventListener('click', e => {
    const btn = e.target.closest('button[data-step]');
    if (!btn) return;
    // The open padlock on Mandatory (step 1) locks the mandatory courses and opens Electives; the rest of
    // the Mandatory arrow still does nothing there (owner, 11 Dec 2026).
    if (state.step === 1 && e.target.closest('.step-unlock')) { goToStep(2); return; }
    // Each arrow opens its own step, as the instructions say (owner, 7 Dec 2026): Mandatory = tick and
    // change the mandatory courses (unlocked), Electives = lock them and choose electives. The current step does nothing.
    const n = Number(btn.dataset.step);
    if (n !== state.step) goToStep(n);
  });

  // Your courses: remove, open the section dropdown, choose a section.
  $('mine').addEventListener('click', e => {
    const tile = e.target.closest('.tile');
    if (!tile) return;
    const code = tile.dataset.code;
    const sec = e.target.closest('.sec');
    const btn = e.target.closest('button[data-act]');
    if (sec) setOption(code, sec.dataset.opt);
    else if (btn && btn.dataset.act === 'remove') removeCourse(code);
    else if (btn && btn.dataset.act === 'toggle') {
      state.open = state.open === code ? '' : code;
      state.picking = '';
      state.preview = null;
      update();
      const focus = document.querySelector(state.open
        ? '.tile.open .sec.on, .tile.open .sec'
        : `.tile[data-code="${CSS.escape(code)}"] .dd-btn`);
      if (focus) focus.focus({ preventScroll: true });
    }
  });

  // Pointing at a section, or moving to it with the keyboard, tries it on the timetable.
  function tryFrom(e) {
    const sec = e.target.closest && e.target.closest('.sec');
    const holder = sec && sec.closest('[data-code]');
    if (holder) setPreview(holder.dataset.code, sec.dataset.opt);
  }
  function stopTrying(e) {
    const list = e.target.closest && e.target.closest('.sec-list');
    if (list && !(e.relatedTarget && list.contains(e.relatedTarget))) setPreview(null);
  }
  [$('course-list'), $('mine')].forEach(el => {
    el.addEventListener('mouseover', tryFrom);
    el.addEventListener('focusin', tryFrom);
    el.addEventListener('mouseout', stopTrying);
    el.addEventListener('focusout', stopTrying);
  });

  // Keyboard in a list of sections: arrows move (the preview follows), Escape closes.
  document.addEventListener('keydown', e => {
    const sec = e.target.closest && e.target.closest('.sec-list .sec');
    if (sec && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault();
      const next = e.key === 'ArrowDown' ? sec.nextElementSibling : sec.previousElementSibling;
      if (next) next.focus();
    } else if (e.key === 'Escape' && (state.open || state.picking || state.editFixed || state.editSel)) {
      const code = state.open;
      state.open = state.picking = state.editFixed = state.editSel = '';
      state.preview = null;
      update();
      const btn = code && document.querySelector(`.tile[data-code="${CSS.escape(code)}"] .dd-btn`);
      if (btn) btn.focus({ preventScroll: true });
    } else if (e.key === 'Escape' && state.suggest.on) {
      state.suggest = { on: false, i: 0 };
      state.preview = null;
      update();
    }
  });
  // A click anywhere else closes an open section dropdown.
  document.addEventListener('click', e => {
    if (state.open && !e.target.closest('.tile')) { state.open = ''; state.preview = null; update(); }
    if (state.editFixed && !e.target.closest(`.pc-row[data-code="${CSS.escape(state.editFixed)}"]`)) { state.editFixed = ''; state.preview = null; update(); }
    if (state.editSel && !e.target.closest(`.tick-card[data-code="${CSS.escape(state.editSel)}"]`)) { state.editSel = ''; state.preview = null; update(); }
  });

  // Drag and drop, both ways:
  // - a course card onto the timetable adds it;
  // - a class block from the timetable back onto the course list removes its course.
  // `drag` remembers where the drag started (browsers hide the data until the drop).
  let drag = null; // { from: 'list' | 'timetable', code }
  const tt = $('timetable');
  const sidebar = $('sidebar');

  function endDrag() {
    drag = null;
    tt.classList.remove('drop-hover');
    sidebar.classList.remove('drop-remove');
    $('sidebar-bar').textContent = barText();
    document.querySelectorAll('.dragging').forEach(el => el.classList.remove('dragging'));
  }

  $('course-list').addEventListener('dragstart', e => {
    const card = e.target.closest('.course-card, .pc-row[draggable]');
    if (!card) return;
    drag = { from: 'list', code: card.dataset.code, mandatory: card.classList.contains('pc-row') };
    e.dataTransfer.setData('text/plain', card.dataset.code);
    e.dataTransfer.effectAllowed = 'copy';
    card.classList.add('dragging');
  });
  tt.addEventListener('dragstart', e => {
    const block = e.target.closest('.event, .ex-chip');
    // Mandatory blocks can be dragged off (removed) in step 1 only.
    if (!block || !block.dataset.code || (state.fixed.has(block.dataset.code) && state.step !== 1)) return;
    drag = { from: 'timetable', code: block.dataset.code };
    e.dataTransfer.setData('text/plain', block.dataset.code);
    e.dataTransfer.effectAllowed = 'move';
    block.classList.add('dragging');
    const course = data.byCode.get(block.dataset.code);
    $('sidebar-bar').textContent = `Drop here to remove ${course ? course.name : 'this course'}`;
  });
  document.addEventListener('dragend', endDrag);

  tt.addEventListener('dragover', e => {
    if (!drag || drag.from !== 'list') return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    tt.classList.add('drop-hover');
  });
  tt.addEventListener('dragleave', e => { if (!tt.contains(e.relatedTarget)) tt.classList.remove('drop-hover'); });
  tt.addEventListener('drop', e => {
    if (!drag || drag.from !== 'list') return;
    e.preventDefault();
    const { code, mandatory } = drag;
    endDrag();
    if (mandatory) toggleFixed(code, true); else addCourse(code);
  });

  sidebar.addEventListener('dragover', e => {
    if (!drag || drag.from !== 'timetable') return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    sidebar.classList.add('drop-remove');
  });
  sidebar.addEventListener('dragleave', e => { if (!sidebar.contains(e.relatedTarget)) sidebar.classList.remove('drop-remove'); });
  sidebar.addEventListener('drop', e => {
    if (!drag || drag.from !== 'timetable') return;
    e.preventDefault();
    const code = drag.code;
    endDrag();
    removeCourse(code);
  });

  // The small × on a class block, or on an exam in the list, removes that course.
  tt.addEventListener('click', e => {
    const btn = e.target.closest('.ev-remove');
    if (btn) removeCourse(btn.dataset.code);
  });

  $('day-tabs').addEventListener('click', e => {
    const btn = e.target.closest('button[data-day]');
    if (!btn) return;
    state.day = Number(btn.dataset.day);
    update();
  });

  function setView(view) {
    state.view = view;
    $('app').dataset.view = view;
    $('show-courses').classList.toggle('active', view === 'courses');
    $('show-timetable').classList.toggle('active', view === 'timetable');
    window.scrollTo({ top: 0 });
  }
  $('show-courses').addEventListener('click', () => setView('courses'));
  $('show-timetable').addEventListener('click', () => setView('timetable'));

  $('print').addEventListener('click', () => { preparePrint(); window.print(); });
  // Tip words linked to the step arrows (see renderSteps).
  if ($('step-tip')) {
    const arrow = el => el && $('stepper').querySelector(`.step[data-step="${el.dataset.goto}"]`);
    $('step-tip').addEventListener('click', e => { const w = e.target.closest('.tip-step'); if (w) goToStep(Number(w.dataset.goto)); });
    $('step-tip').addEventListener('mouseover', e => { const w = e.target.closest('.tip-step'); if (w) arrow(w).classList.add('peek'); });
    $('step-tip').addEventListener('mouseout', e => { const w = e.target.closest('.tip-step'); if (w) arrow(w).classList.remove('peek'); });
  }
  window.addEventListener('beforeprint', preparePrint);
  // The browser prints the page title at the top of each page: the school's full name there (owner),
  // the tab title again afterwards.
  const TAB_TITLE = document.title;
  window.addEventListener('beforeprint', () => { document.title = 'Católica Lisbon School of Business and Economics'; });
  window.addEventListener('afterprint', () => { document.title = TAB_TITLE; });
  // "Clear all" empties the current draft straight away and can be undone for a few
  // seconds: a small "Draft cleared · Undo" message at the bottom right.
  let undo = null; // { draft, selections, timer }
  function hideUndo() {
    if (undo) clearTimeout(undo.timer);
    undo = null;
    const toast = $('undo-toast');
    if (toast) toast.remove();
  }
  // reset = clicking the "Schedule Sandbox" title (owner, 11 Dec 2026): everything "Clear all" does, plus
  // back to the start (no program chosen, step 1, search and filters empty, top of the page). Same Undo.
  function clearAll(reset) {
    // Two steps (undergraduate): "Clear all" also clears the locked program courses and goes
    // back to step 1, so the timetable really is empty (they are shared by every draft).
    const withFixed = site.twoSteps && state.fixed.size > 0;
    const hasCourses = state.selections.size > 0 || withFixed;
    // Clear all also clears the program choice and goes back to step 1 (owner, 21 Dec 2026).
    const hadProgram = site.twoSteps && !!state.myProgram;
    if (!hasCourses && !hadProgram && !reset) return;
    hideUndo();
    const draft = currentDraft();
    const before = { draft, selections: new Map(draft.selections), fixed: withFixed ? new Map(state.fixed) : null,
      step: state.step, myProgram: state.myProgram, year: state.year, section: state.section };
    draft.selections.clear();
    if (withFixed) { state.fixed.clear(); state.step = 1; }
    if (site.twoSteps) { state.section = ''; state.myProgram = ''; state.step = 1; state.year = 0; state.editFixed = ''; }
    if (reset) {
      state.search = ''; $('search').value = '';
      state.unit = ''; state.year = 0; state.programme = '';
      state.suggest = { on: false, i: 0 };
      state.editFixed = state.editSel = '';
    }
    state.pickFixed = '';
    state.picking = state.open = '';
    state.preview = null;
    update();
    if (reset) window.scrollTo({ top: 0 });
    if (!hasCourses && !hadProgram) return;  // nothing was removed: no Undo needed
    undo = Object.assign(before, { reset, timer: setTimeout(hideUndo, 7000) });
    const toast = document.createElement('div');
    toast.id = 'undo-toast';
    toast.className = 'toast';
    toast.setAttribute('role', 'status');
    toast.innerHTML = '<span>Draft cleared</span><button type="button">Undo</button>';
    toast.querySelector('button').addEventListener('click', () => {
      const u = undo;
      hideUndo();
      // Courses added since the clear stay; the cleared ones come back with their sections and colours.
      if (u && state.drafts.includes(u.draft)) {
        u.selections.forEach((sel, code) => { if (!u.draft.selections.has(code)) u.draft.selections.set(code, sel); });
        if (u.fixed) {
          u.fixed.forEach((sel, code) => { if (!state.fixed.has(code)) state.fixed.set(code, sel); });
          state.step = u.step;
        }
        if (!state.myProgram && u.myProgram) { state.myProgram = u.myProgram; state.step = u.step; state.year = u.year || 0; state.section = u.section || ''; }
        update();
      }
    });
    document.body.appendChild(toast);
  }
  $('clear-all').addEventListener('click', () => clearAll(false));
  // The title is a link to the page itself, so it still works before the script runs.
  $('home-link').addEventListener('click', e => { e.preventDefault(); clearAll(true); });

  // The draft stamp opens a small menu: switch, new, duplicate, rename, delete.
  $('draft-stamp').addEventListener('click', e => {
    e.stopPropagation();
    toggleDraftMenu($('draft-menu').hidden);
  });
  $('draft-menu').addEventListener('click', e => {
    const btn = e.target.closest('button');
    if (!btn) return;
    toggleDraftMenu(false);
    if (btn.dataset.draft) switchDraft(btn.dataset.draft);
    else if (btn.dataset.act === 'new') newDraft(false);
    else if (btn.dataset.act === 'copy') newDraft(true);
    else if (btn.dataset.act === 'rename') renameDraft();
    else if (btn.dataset.act === 'delete') deleteDraft();
  });
  // Trimmed page: Period and Program sit behind one "Filter" button, which says how many are on.
  function renderFilterToggle() {
    const btn = $('filter-toggle');
    if (!btn) return;
    const on = [state.unit, state.programme].filter(Boolean).length;
    btn.textContent = on ? `Filter · ${on}` : 'Filter';
    btn.classList.toggle('is-on', on > 0);
  }
  if ($('filter-toggle')) {
    $('filter-toggle').addEventListener('click', () => {
      const box = $('filter-fields');
      box.hidden = !box.hidden;
      $('filter-toggle').setAttribute('aria-expanded', String(!box.hidden));
    });
    ['unit', 'programme'].forEach(id => $(id).addEventListener('change', renderFilterToggle));
    renderFilterToggle();
  }
  document.addEventListener('click', e => { if (!e.target.closest('.draft')) toggleDraftMenu(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') toggleDraftMenu(false); });
  $('preview-clear').addEventListener('click', () => {
    forget(PREVIEW_KEY);
    forget(EXAM_PREVIEW_KEY);
    forget(site.key('student.preview.v1'));
    location.reload();
  });

  renderFilters();
  update();

  // admin.html opens index.html#exams after an exam preview.
  if (location.hash === '#exams') {
    if (window.matchMedia('(max-width: 860px)').matches) setView('timetable');
    $('exams').scrollIntoView();
  }

  // Exposed for testing in the browser console.
  window.ScheduleSandbox = { data, state, entries, newDraft, switchDraft, findClashes, buildIcs, addCourse, removeCourse, setOption, update, examLink, examItems };
})();
