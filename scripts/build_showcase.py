"""Build the public showcase (demo version) of Schedule Sandbox.

Writes the folder `Showcase/` (its own git repo, catolica-lisbon-sbe/schedule-sandbox-showcase,
git-ignored here): the Master and Undergraduate student pages with the current code and styles,
but a MADE-UP timetable and exam calendar (real course names, invented sections, times, rooms and
exam dates), chosen so that a visitor sees overlapping classes and same-day exams straight away.

Run:  python scripts/build_showcase.py      (Python standard library only)
Then commit and push inside Showcase/.  Never edit Showcase/ by hand: change this script.
"""
import datetime as dt
import json
import pathlib
import re
import shutil

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'Showcase'
BUILD_VERSION = dt.date.today().isoformat() + '-1'

# ---------- Weeks (Semester 2 2026/27) ----------

def mondays(start, n):
    d = dt.date.fromisoformat(start)
    return [(d + dt.timedelta(weeks=i)).isoformat() for i in range(n)]

T3 = mondays('2027-02-01', 8)
T4 = mondays('2027-04-12', 7)
WEEKS = {'T3': T3, 'T4': T4, 'S2': T3 + T4}
REFERENCE_WEEKS = {'T3': T3[0], 'T4': T4[0]}
DAYS = {'Mon': 'Monday', 'Tue': 'Tuesday', 'Wed': 'Wednesday', 'Thu': 'Thursday', 'Fri': 'Friday'}

# ---------- Courses ----------
# course(name, acronym, unit, sections); a section = (name, typology, groups, [(day, start, end, room)]).

def course(name, acr, unit, sections):
    return {'name': name, 'acr': acr, 'unit': unit, 'sections': sections}

def sec(name, groups, *slots, typ=None):
    typ = typ or re.match(r'[A-Z]+', name).group(0)
    return (name, typ, groups, list(slots))

BA = 'MSc_Bus_Analytics_S1'
FIN1, FIN2 = 'MP_Fin_1_PE', 'MP_Fin_2_Intl_A'
MAN, FIN = 'ELEC_MSC_MAN', 'ELEC_MSC_FIN'

MASTER = [
    # MSc Business Analytics (mandatory)
    course('Predictive Analytics', 'Pred Analyt', 'T3', [
        sec('TP1', BA, ('Mon', '09:30', '11:00', 'Classroom 527'), ('Wed', '09:30', '11:00', 'Classroom 527')),
        sec('TP2', BA, ('Tue', '14:00', '15:30', 'Classroom 412'), ('Thu', '14:00', '15:30', 'Classroom 412'))]),
    course('Causality and Randomized Experiments', 'Causality & RCTs', 'T3', [
        sec('TP1', BA, ('Mon', '11:00', '12:30', 'Classroom 527'), ('Thu', '11:00', '12:30', 'Classroom 527')),
        sec('TP2', BA, ('Tue', '09:30', '11:00', 'Classroom 315'), ('Fri', '09:30', '11:00', 'Classroom 315'))]),
    course('Reinforcement Learning and Business Applications', 'Reinf Learn Bus', 'T3', [
        sec('TP1', BA, ('Wed', '14:00', '17:00', 'Lab 1.04'))]),
    course('Database Management', 'Database Mgmt', 'S2', [
        sec('T1', BA, ('Fri', '11:00', '12:30', 'Auditorium Cardinal Cerejeira')),
        sec('PL1-A', BA, ('Tue', '17:00', '18:30', 'Lab 1.04')),
        sec('PL1-B', BA, ('Thu', '17:00', '18:30', 'Lab 1.04'))]),
    course('AI Interpretability and Fairness', 'AI Interp Fair', 'T4', [
        sec('TP1', BA, ('Mon', '12:30', '15:30', 'Classroom 527'))]),
    course('Big Data Technologies', 'Big Data Tech', 'T4', [
        sec('TP1', BA, ('Tue', '09:30', '11:00', 'Lab 1.04'), ('Thu', '09:30', '11:00', 'Lab 1.04')),
        sec('TP2', BA, ('Wed', '14:00', '15:30', 'Lab 1.05'), ('Fri', '14:00', '15:30', 'Lab 1.05'))]),
    course('Advanced Topics in Predictive Analytics', 'Adv Pred Analyt', 'T4', [
        sec('TP1', BA, ('Wed', '09:30', '11:00', 'Classroom 527'), ('Fri', '09:30', '11:00', 'Classroom 527'))]),
    # MSc Finance (FIN1) and Intl MSc Finance (FIN2), mandatory
    course('Risk Management', 'Risk Mgmt', 'T3', [
        sec('TP1', FIN1, ('Mon', '14:00', '15:30', 'Classroom 517'), ('Wed', '14:00', '15:30', 'Classroom 517')),
        sec('TP2', FIN2, ('Tue', '11:00', '12:30', 'Classroom 517'), ('Thu', '11:00', '12:30', 'Classroom 517'))]),
    course('Empirical Corporate Finance', 'Emp Corp Fin', 'T3', [
        sec('TP1', FIN1, ('Tue', '09:30', '11:00', 'Classroom 518'), ('Fri', '09:30', '11:00', 'Classroom 518')),
        sec('TP2', FIN2, ('Mon', '09:30', '11:00', 'Classroom 518'), ('Wed', '09:30', '11:00', 'Classroom 518'))]),
    course('Empirical Asset Pricing', 'Emp Asset Pr', 'T4', [
        sec('TP1', FIN1, ('Mon', '09:30', '11:00', 'Classroom 517'), ('Wed', '09:30', '11:00', 'Classroom 517')),
        sec('TP2', FIN2, ('Tue', '14:00', '15:30', 'Classroom 517'), ('Thu', '14:00', '15:30', 'Classroom 517'))]),
    course('Ethics for Finance', 'Ethics Fin', 'T4', [
        sec('TP1', FIN1 + ',' + FIN2, ('Fri', '11:00', '12:30', 'Auditorium Alfredo de Sousa'))]),
    course('Talks by Executives', 'Talks by Exec', 'S2', [
        sec('S1', FIN1 + ',' + FIN2, ('Thu', '18:30', '20:00', 'Auditorium Alfredo de Sousa'))]),
    # Electives
    course('FinTech', 'FinTech', 'T3', [
        sec('TP1', FIN, ('Mon', '09:30', '11:00', 'Classroom 412'), ('Thu', '14:00', '15:30', 'Classroom 412'))]),
    course('Leadership Development', 'Lead Dev', 'T3', [
        sec('TP1', MAN, ('Tue', '14:00', '15:30', 'Classroom 315'), ('Thu', '15:30', '17:00', 'Classroom 315'))]),
    course('Digital Transformation', 'Dig Transf', 'T3', [
        sec('TP1', MAN, ('Tue', '11:00', '12:30', 'Classroom 413'), ('Fri', '14:00', '15:30', 'Classroom 413'))]),
    course('Python for Finance', 'Python Fin', 'T3', [
        sec('TP1', FIN, ('Mon', '14:00', '15:30', 'Lab 1.05')),
        sec('TP2', FIN, ('Fri', '09:30', '11:00', 'Lab 1.05'))]),
    course('The Business of Energy', 'Bus Energy', 'T3', [
        sec('TP1', MAN, ('Wed', '11:00', '12:30', 'Classroom 314'))]),
    course('Strategy in the Age of AI', 'Strat Age AI', 'T4', [
        sec('TP1', MAN, ('Mon', '14:00', '15:30', 'Classroom 413'), ('Wed', '14:00', '15:30', 'Classroom 413')),
        sec('TP2', MAN, ('Tue', '14:00', '15:30', 'Classroom 413'), ('Thu', '14:00', '15:30', 'Classroom 413'))]),
    course('Machine Learning in Finance', 'ML in Finance', 'T4', [
        sec('TP1', FIN, ('Wed', '11:00', '12:30', 'Lab 1.05'), ('Fri', '14:00', '15:30', 'Lab 1.05'))]),
    course('Mergers and Acquisitions', 'M&A', 'T4', [
        sec('TP1', FIN, ('Tue', '11:00', '12:30', 'Classroom 518'), ('Thu', '11:00', '12:30', 'Classroom 518')),
        sec('TP2', FIN, ('Mon', '17:00', '18:30', 'Classroom 518'), ('Wed', '17:00', '18:30', 'Classroom 518'))]),
    course('Private Equity', 'Private Equity', 'T4', [
        sec('TP1', FIN, ('Mon', '15:30', '17:00', 'Classroom 412'), ('Wed', '15:30', '17:00', 'Classroom 412'))]),
    course('Luxury Strategy', 'Lux Strat', 'T4', [
        sec('TP1', MAN, ('Tue', '15:30', '17:00', 'Classroom 314'), ('Thu', '15:30', '17:00', 'Classroom 314')),
        sec('TP2', MAN, ('Fri', '15:30', '18:30', 'Classroom 314'))]),
    course('The Business of Fashion', 'Bus Fashion', 'T4', [
        sec('TP1', MAN, ('Tue', '18:30', '20:00', 'Classroom 315'))]),
    course('Climate Finance', 'Clim Fin', 'T4', [
        sec('TP1', FIN, ('Thu', '17:00', '18:30', 'Classroom 412'))]),
    course('Impact Investing', 'Impact Invest', 'T4', [
        sec('TP1', MAN, ('Fri', '11:00', '12:30', 'Classroom 413'))]),
    course('Spanish Language Course | Level A1', 'Spanish A1', 'S2', [
        sec('TP1', MAN, ('Wed', '18:30', '20:00', 'Classroom 210'))]),
]

# Electives also open to exchange students ("Exchange" in the program list, owner 22 Dec 2026).
MASTER_EXCHANGE = {'FinTech', 'Leadership Development', 'Digital Transformation', 'The Business of Energy',
                   'Strategy in the Age of AI', 'Luxury Strategy', 'The Business of Fashion', 'Climate Finance',
                   'Impact Investing', 'Spanish Language Course | Level A1'}
assert MASTER_EXCHANGE <= {c['name'] for c in MASTER}
for c in MASTER:
    if c['name'] in MASTER_EXCHANGE:
        c['sections'] = [(n, typ, groups + ',Exchange Msc', slots) for n, typ, groups, slots in c['sections']]

# Exams: Midterms at the end of Trimester 3, Endterms at the end of Trimester 4.
MASTER_PERIODS = [
    {'id': 'MSC_MID', 'season': 'Midterms', 'ranges': [{'start': '2027-03-29', 'end': '2027-04-02'}]},
    {'id': 'MSC_END', 'season': 'Endterms', 'ranges': [{'start': '2027-05-31', 'end': '2027-06-04'}]},
]
MASTER_EXAMS = {
    'MSC_MID': {
        '2027-03-29': ['Risk Management', 'Digital Transformation'],
        '2027-03-30': ['Predictive Analytics', 'FinTech'],                       # same day
        '2027-03-31': ['Causality and Randomized Experiments', 'Empirical Corporate Finance'],
        '2027-04-01': ['Reinforcement Learning and Business Applications', 'Python for Finance'],
        '2027-04-02': ['The Business of Energy', 'Leadership Development'],
    },
    'MSC_END': {
        '2027-05-31': ['Mergers and Acquisitions', 'Climate Finance', 'Strategy in the Age of AI'],
        '2027-06-01': ['AI Interpretability and Fairness', 'Private Equity'],
        '2027-06-02': ['Big Data Technologies', 'Machine Learning in Finance', 'Empirical Asset Pricing'],  # same day
        '2027-06-03': ['Advanced Topics in Predictive Analytics', 'Luxury Strategy', 'Spanish Language Course | Level A1'],
        '2027-06-04': ['Database Management', 'Ethics for Finance', 'Impact Investing',
                       'The Business of Fashion'],
    },
}
def ug(year, prog, *sections):
    return ','.join(f'Y{year}_{prog}_SECTION_{s}' for s in sections)

UGE, EXC = 'ELEC_UG', 'Exchange Ug'
BA1, BA2, BA12 = ug(2, 'IUP_BA', 1), ug(2, 'IUP_BA', 2), ug(2, 'IUP_BA', 1, 2)
EF = ug(2, 'IUP_EF', 1)
Y1A, Y1B = ug(1, 'IUP_BA', 1), ug(1, 'IUP_BA', 2)
BA3, EF3 = 'Y3_IUP_BA', 'Y3_IUP_EF'   # the 3rd year has no sections: students see every shift

UNDERGRADUATE = [
    # IUP Business Administration, 2nd year (mandatory)
    course('Applied Data Analytics', 'Appl Data Analyt', 'S2', [
        sec('T1', BA12, ('Mon', '09:30', '11:00', 'Auditorium Cardinal Cerejeira')),
        sec('PL1', BA1, ('Wed', '09:30', '11:00', 'Lab 1.04')),
        sec('PL2', BA2, ('Wed', '11:00', '12:30', 'Lab 1.04'))]),
    course('Entrepreneurship and Innovation', 'Entrep Innov', 'S2', [
        sec('TP1', BA1 + ',' + EXC, ('Tue', '09:30', '11:00', 'Classroom 210'), ('Thu', '09:30', '11:00', 'Classroom 210')),
        sec('TP2', BA2 + ',' + EXC, ('Tue', '14:00', '15:30', 'Classroom 210'), ('Thu', '14:00', '15:30', 'Classroom 210'))]),
    course('Operations Management', 'Ops Mgmt', 'S2', [
        sec('TP1', BA1, ('Mon', '11:00', '12:30', 'Classroom 211'), ('Fri', '09:30', '11:00', 'Classroom 211')),
        sec('TP2', BA2, ('Mon', '14:00', '15:30', 'Classroom 211'), ('Fri', '11:00', '12:30', 'Classroom 211'))]),
    course('International Management', 'Intl Mgmt', 'S2', [
        sec('TP1', BA1, ('Wed', '14:00', '15:30', 'Classroom 212')),
        sec('TP2', BA2, ('Thu', '11:00', '12:30', 'Classroom 212'))]),
    # 3rd year: several shifts, some overlapping each other
    course('Cross Cultural Management', 'Cross-Cult Mgmt', 'T3', [
        sec('TP1', BA3 + ',' + EXC, ('Tue', '11:00', '12:30', 'Classroom 213'), ('Thu', '11:00', '12:30', 'Classroom 213')),
        sec('TP2', BA3 + ',' + EXC, ('Mon', '15:30', '17:00', 'Classroom 213'), ('Wed', '15:30', '17:00', 'Classroom 213')),
        sec('TP3', BA3 + ',' + EXC, ('Wed', '09:30', '11:00', 'Classroom 213'), ('Fri', '09:30', '11:00', 'Classroom 213'))]),
    course('Ethics and Social Responsibility', 'Ethics Soc Resp', 'T4', [
        sec('TP1', BA3 + ',' + EF3, ('Tue', '11:00', '12:30', 'Auditorium Alfredo de Sousa')),
        sec('TP2', BA3 + ',' + EF3, ('Thu', '17:00', '18:30', 'Auditorium Alfredo de Sousa'))]),
    # IUP Business Administration, 1st year (two more courses at the end of the list)
    course('Mathematics II', 'Mathematics II', 'S2', [
        sec('TP1', ug(1, 'IUP_BA', 1), ('Mon', '08:00', '09:30', 'Classroom 110'), ('Thu', '08:00', '09:30', 'Classroom 110')),
        sec('TP2', ug(1, 'IUP_BA', 2), ('Tue', '08:00', '09:30', 'Classroom 110'), ('Fri', '08:00', '09:30', 'Classroom 110'))]),
    course('Statistics for Business and Economics', 'Stats Bus Econ', 'S2', [
        sec('TP1', ug(1, 'IUP_BA', 1), ('Wed', '08:00', '09:30', 'Classroom 111'), ('Fri', '12:30', '14:00', 'Classroom 111')),
        sec('TP2', ug(1, 'IUP_BA', 2), ('Mon', '12:30', '14:00', 'Classroom 111'), ('Thu', '12:30', '14:00', 'Classroom 111'))]),
    # IUP Economics & Finance, 2nd year
    course('Finance II', 'Finance II', 'S2', [
        sec('TP1', EF, ('Mon', '11:00', '12:30', 'Classroom 214'), ('Wed', '11:00', '12:30', 'Classroom 214'))]),
    course('International Corporate Finance', 'Intl Corp Fin', 'S2', [
        sec('TP1', EF, ('Tue', '14:00', '15:30', 'Classroom 214'))]),
    course('Econometrics', 'Econometrics', 'S2', [
        sec('TP1', EF + ',' + EXC, ('Thu', '09:30', '11:00', 'Lab 1.05'), ('Fri', '09:30', '11:00', 'Lab 1.05'))]),
    # Electives (some also open to exchange students)
    course('Introduction to Python Programming', 'Intro Python', 'S2', [
        sec('TP1', UGE + ',' + EXC, ('Fri', '14:00', '15:30', 'Lab 1.04'))]),
    course('Sports Economics', 'Sports Econ', 'S2', [
        sec('TP1', UGE + ',' + EXC, ('Thu', '09:30', '11:00', 'Classroom 310')),
        sec('TP2', UGE + ',' + EXC, ('Thu', '15:30', '17:00', 'Classroom 310'))]),
    course('Social Entrepreneurship', 'Soc Entrep', 'S2', [
        sec('TP1', UGE, ('Wed', '17:00', '18:30', 'Classroom 311')),
        sec('TP2', UGE, ('Thu', '17:00', '18:30', 'Classroom 311'))]),
    course('Capital Markets and Institutions', 'Cap Mkts Inst', 'S2', [
        sec('TP1', UGE + ',' + EXC, ('Tue', '15:30', '17:00', 'Classroom 312'))]),
    course('Negotiation', 'Negotiation', 'T3', [
        sec('TP1', UGE + ',' + EXC, ('Wed', '11:00', '12:30', 'Classroom 313'))]),
    course('Energy Transition Challenges', 'Energy Transit', 'T3', [
        sec('TP1', UGE, ('Mon', '14:00', '15:30', 'Classroom 314'))]),
    course('Fashion and Sustainability', 'Fashion Sust', 'T3', [
        sec('TP1', UGE, ('Fri', '11:00', '12:30', 'Classroom 315'))]),
    course('Building an AI-Native Company: From Idea to Live Product', 'Build AI Comp', 'T4', [
        sec('TP1', UGE + ',' + EXC, ('Tue', '11:00', '12:30', 'Lab 1.05'), ('Thu', '14:00', '15:30', 'Lab 1.05'))]),
    course('Luxury Branding and Sustainability', 'Lux Brand Sust', 'T4', [
        sec('TP1', UGE, ('Wed', '11:00', '12:30', 'Classroom 313'))]),
    course('Behavioral Decision-Making', 'Behavior Dec Mak', 'T4', [
        sec('TP1', UGE + ',' + EXC, ('Mon', '14:00', '15:30', 'Classroom 312'))]),
    course('The Macroeconomics of Artificial Intelligence', 'Macro of AI', 'T4', [
        sec('TP1', UGE, ('Thu', '15:30', '17:00', 'Classroom 311'))]),
    course('Consumer Psychology', 'Cons Psychology', 'T4', [
        sec('TP1', UGE, ('Fri', '11:00', '12:30', 'Classroom 310'))]),
    # Added 28 Dec 2026 for enrollment by section. New courses go at the END: the made-up codes follow the order
    # of this list, and visitors' saved drafts use them.
    course('Foundations of Macroeconomics', 'Found Macro', 'S2', [
        sec('T1', Y1A + ',' + Y1B, ('Tue', '11:00', '12:30', 'Auditorium Cardinal Cerejeira')),
        sec('PL1', Y1A, ('Wed', '09:30', '11:00', 'Classroom 112')),
        sec('PL2', Y1B, ('Wed', '11:00', '12:30', 'Classroom 112'))]),
    course('Economic and Business Law', 'Econ Bus Law', 'S2', [
        sec('TP1', Y1A, ('Tue', '14:00', '15:30', 'Classroom 113')),
        sec('TP2', Y1B, ('Wed', '14:00', '15:30', 'Classroom 113'))]),
    course('Strategy', 'Strategy', 'S2', [
        sec('TP1', BA3, ('Mon', '09:30', '11:00', 'Classroom 215'), ('Thu', '09:30', '11:00', 'Classroom 215')),
        sec('TP2', BA3, ('Mon', '14:00', '15:30', 'Classroom 215'), ('Thu', '14:00', '15:30', 'Classroom 215')),
        sec('TP3', BA3, ('Tue', '15:30', '17:00', 'Classroom 215'), ('Fri', '14:00', '15:30', 'Classroom 215'))]),
    course('Data-Driven Decision-Making and Business Analytics', 'Data-Driven DM', 'T3', [
        sec('TP1', BA3, ('Thu', '11:00', '12:30', 'Lab 1.05')),
        sec('TP2', BA3, ('Mon', '15:30', '17:00', 'Lab 1.05'))]),
    course('International Economics', 'Intl Economics', 'S2', [
        sec('TP1', EF3, ('Mon', '11:00', '12:30', 'Classroom 216'), ('Wed', '11:00', '12:30', 'Classroom 216')),
        sec('TP2', EF3, ('Tue', '09:30', '11:00', 'Classroom 216'), ('Thu', '09:30', '11:00', 'Classroom 216'))]),
]

UG_PERIODS = [
    {'id': 'UG_MID', 'season': 'Midterms', 'ranges': [{'start': '2027-03-15', 'end': '2027-03-19'}]},
    {'id': 'UG_END', 'season': 'Endterms', 'ranges': [{'start': '2027-03-29', 'end': '2027-04-02'},
                                                      {'start': '2027-05-31', 'end': '2027-06-04'}]},
    {'id': 'UG_FINAL', 'season': 'Final Exams', 'ranges': [{'start': '2027-06-07', 'end': '2027-06-18'}]},
]
UG_EXAMS = {
    'UG_MID': {
        '2027-03-15': ['Sports Economics', 'Mathematics II'],
        '2027-03-16': ['Applied Data Analytics', 'Introduction to Python Programming', 'Foundations of Macroeconomics', 'International Economics'],   # same day
        '2027-03-17': ['Entrepreneurship and Innovation', 'Finance II', 'Economic and Business Law', 'Strategy'],
        '2027-03-18': ['Operations Management', 'Statistics for Business and Economics'],
        '2027-03-19': ['International Management', 'Econometrics'],
    },
    'UG_END': {
        '2027-03-30': ['Cross Cultural Management'],
        '2027-03-31': ['Energy Transition Challenges', 'Negotiation'],
        '2027-04-01': ['Fashion and Sustainability', 'Data-Driven Decision-Making and Business Analytics'],
        '2027-06-01': ['Ethics and Social Responsibility', 'Building an AI-Native Company: From Idea to Live Product'],  # same day
        '2027-06-02': ['Luxury Branding and Sustainability', 'Consumer Psychology'],
        '2027-06-03': ['Behavioral Decision-Making'],
        '2027-06-04': ['The Macroeconomics of Artificial Intelligence'],
    },
    'UG_FINAL': {
        '2027-06-08': ['Applied Data Analytics', 'Mathematics II'],
        '2027-06-09': ['Entrepreneurship and Innovation', 'International Corporate Finance'],
        '2027-06-10': ['Operations Management', 'Sports Economics'],                       # same day
        '2027-06-11': ['International Management', 'Statistics for Business and Economics'],
        '2027-06-14': ['Introduction to Python Programming', 'Finance II', 'Foundations of Macroeconomics', 'Strategy'],
        '2027-06-15': ['Social Entrepreneurship', 'Econometrics'],
        '2027-06-16': ['Capital Markets and Institutions', 'Economic and Business Law', 'International Economics'],
    },
}

# ---------- Writing ----------

def codes(courses, prefix):
    return {c['name']: f'{prefix}.{i + 101}' for i, c in enumerate(courses)}

def rows(courses, code_of):
    out = []
    for c in courses:
        for name, typ, groups, slots in c['sections']:
            for day, start, end, room in slots:
                out.append({
                    'ModuleName': c['name'], 'ModuleAcronym': c['acr'], 'ModuleCode': code_of[c['name']],
                    'Typology': typ, 'SectionName': name, 'StudentGroup': groups, 'Unit': c['unit'],
                    'Classroom': room, 'WeekdayName': DAYS[day], 'StartTime': start, 'EndTime': end,
                    'Week': ','.join(WEEKS[c['unit']]), 'Annotations': '',
                })
    return out

def exams(periods, by_period, courses):
    names = {c['name'] for c in courses}
    season = {p['id']: p['season'] for p in periods}
    out = []
    for pid, days in by_period.items():
        for date, cs in days.items():
            for name in cs:
                assert name in names, name
                out.append({'period': pid, 'season': season[pid], 'date': date, 'course': name})
    return out

HEADER = '/* Schedule Sandbox · DEMO VERSION. Made-up timetable: real course names, invented sections,\n' \
         ' * times, rooms and exam dates. Generated by scripts/build_showcase.py, do not edit by hand. */\n'

def write_js(path, var, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(HEADER + f'window.{var} = ' + json.dumps(value, ensure_ascii=False, indent=1) + ';\n', encoding='utf-8')

DEMO_NOTE = ('<strong>Demo version:</strong> a made-up timetable and exam calendar. The course names are real, but '
             'sections, times, rooms and exam dates are invented to show how overlapping classes and same-day exams '
             'are found. Your choices are saved only in this browser.')

STUDIO_CREDIT = (
    '<p class="studio-credit"><span class="sc-studio">'
    '<svg class="prompt-mark" viewBox="0 0 162 162" aria-hidden="true"><rect class="pm-ground" width="162" height="162"/>'
    '<path transform="translate(33.3,42.2) scale(0.3616)" d="M26.8 0L0 26.8L80.6 107.3L0 187.9L26.8 214.6L134.1 107.3Z"/>'
    '<rect x="89" y="106" width="39.8" height="13.7"/></svg>Automation Studio</span> '
    '<b class="sc-copy">&copy; Católica-Lisbon SBE 2026</b> '
    '<a class="sc-mail" href="mailto:automation.studio.clsbe@ucp.pt" title="automation.studio.clsbe@ucp.pt" '
    'aria-label="Email automation.studio.clsbe@ucp.pt"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" '
    'stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
    '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg></a></p>')

def page(site):
    html = (ROOT / site / 'index.html').read_text(encoding='utf-8')
    html = html.replace('<title>Schedule Sandbox · ', '<title>Schedule Sandbox · Demo version · ')
    # Own cache-busting version: the demo's theme.js differs from the real one under the same file name.
    html = re.sub(r'\?v=([0-9A-Za-z]+)', lambda m: '?v=' + m.group(1) + '-demo' + BUILD_VERSION.replace('-', ''), html)
    # The demo switch, right after site.js (before the page reads its saved data). The demo starts empty (owner, 19 Dec 2026).
    html = re.sub(r'(<script src="\.\./js/site\.js[^"]*"></script>)',
                  r'\1\n<script src="../js/demo.js"></script>', html, count=1)
    html = html.replace('</head>', '<link rel="stylesheet" href="../css/demo.css">\n</head>', 1)
    # No Fenix enrollment sentence in the demo header (owner, 19 Dec 2026).
    html, n = re.subn(r'\s*<strong>This tool is for planning only: you still need to enroll on Fenix\.</strong>', '', html)
    assert n == 1, 'Fenix sentence not found'
    html = html.replace('avoid overlaps. </span>', 'avoid overlaps.</span>')
    # Automation Studio footer as in the other Studio tools (design system StudioCredit, owner 19 Dec 2026):
    # ">_ AUTOMATION STUDIO   © Católica-Lisbon SBE 2026   ✉".
    html, n = re.subn(r'<p class="studio-credit">.*?</p>', STUDIO_CREDIT, html, flags=re.S)
    assert n == 1, 'credit line not found'
    # "Demo version" tag in the title row, after the Beta tag.
    html, n = re.subn(r'(<span class="th-tag th-beta"[^>]*>Beta</span>)',
                      r'\1\n      <span class="th-tag th-demo" title="Made-up timetable and exams, for demonstration">Demo version</span>', html)
    assert n == 1, 'Beta tag not found'
    html, n = re.subn(r'<div class="beta-note" role="note">.*?</div>',
                      f'<div class="beta-note" role="note">\n    {DEMO_NOTE}\n  </div>', html, flags=re.S)
    assert n == 1, 'footer note not found'
    return html

DEMO_JS = r"""/* Schedule Sandbox · demo version: its own saved data, never mixed with the real Sandbox on the same address.
 * The demo starts empty, like the real one (owner, 19 Dec 2026). */
(function () {
  'use strict';
  var site = window.Site;
  site.keyPrefix = site.keyPrefix.replace(/^scheduleSandbox/, 'scheduleSandboxDemo2');   // new keys: earlier visits saved the old example draft
  site.demo = true;
})();
"""

DEMO_CSS = """/* Schedule Sandbox · demo version only. */
.th-demo { background: var(--on-header); border-color: var(--on-header); color: var(--header, #0061FF); }
/* Automation Studio footer: the mail icon as in the other Studio tools (a 24px target, the address in its title). */
.sc-mail { display: inline-flex; align-items: center; justify-content: center; width: 24px; height: 24px; margin: -4px 0; color: inherit; border-radius: 4px; }
.sc-mail:hover { color: var(--text); }
.sc-mail:focus-visible { outline: 2px solid var(--ring); outline-offset: 2px; }
/* No enrollment sentence in the demo header, so the description line shows at every width. */
.th-desc .sub-intro { display: inline !important; }
"""

INDEX = """<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Schedule Sandbox · Demo version</title>
<script>location.replace('master/' + location.search + location.hash);</script>
<meta http-equiv="refresh" content="0; url=master/"></head>
<body><p><a href="master/">Master Programs demo</a> · <a href="undergraduate/">Undergraduate Programs demo</a></p></body></html>
"""

README = """# Schedule Sandbox · showcase (demo version)

Public demo of **Schedule Sandbox**, the Automation Studio tool that lets Católica-Lisbon SBE students
build a weekly timetable, choose sections and see overlapping classes and same-day exams before enrolling.
Linked from the Automation Studio portfolio.

- Master Programs demo: `master/` · Undergraduate Programs demo: `undergraduate/` (`index.html` forwards to `master/`).
- **Made-up data**: real course names, but invented sections, times, rooms and exam dates, chosen so that
  overlaps are easy to find. Each page starts empty, like the real Sandbox. Choices are saved only in the
  visitor's browser, apart from the real Sandbox.
- No admin page, no upload, no publishing, no personal data.

**Generated, do not edit.** Built from the Student-Schedule-Sandbox project by `scripts/build_showcase.py`,
so the code and look stay the same as the real tool. GitHub Pages publishes `main`.
"""

def build():
    OUT.mkdir(exist_ok=True)
    for sub in ('css', 'js', 'assets', 'vendor', 'master', 'undergraduate'):
        if (OUT / sub).exists():   # empty it (OneDrive may lock the folder itself, so it stays)
            for f in sorted((OUT / sub).rglob('*'), reverse=True):
                f.unlink() if f.is_file() else None
    shutil.copytree(ROOT / 'css', OUT / 'css', dirs_exist_ok=True)
    shutil.copytree(ROOT / 'assets', OUT / 'assets', dirs_exist_ok=True)
    (OUT / 'js').mkdir(exist_ok=True)
    for f in ('site.js', 'theme.js', 'dialog.js', 'parser.js', 'exams.js', 'student.js'):
        shutil.copy2(ROOT / 'js' / f, OUT / 'js' / f)
    (OUT / 'vendor').mkdir(exist_ok=True)
    shutil.copytree(ROOT / 'vendor' / 'fonts', OUT / 'vendor' / 'fonts', dirs_exist_ok=True)
    # The demo opens in the light theme, not the device's (owner, 19 Dec 2026); a visitor's own choice is still kept.
    theme = (OUT / 'js' / 'theme.js').read_text(encoding='utf-8')
    device = "return system && system.matches ? 'dark' : 'light';"
    assert device in theme, 'theme default not found'
    # The portfolio's links carry its theme (?theme=dark|light): the demo opens in it, before any saved choice.
    first = "    const s = saved();\n    if (s === 'light' || s === 'dark') return s;"
    assert first in theme, 'theme choice not found'
    theme = theme.replace(first, "    const q = /[?&]theme=(light|dark)\\b/.exec(location.search);\n    if (q) return q[1];\n" + first)
    (OUT / 'js' / 'theme.js').write_text(theme.replace(device, "return 'light';"), encoding='utf-8')
    (OUT / 'js' / 'demo.js').write_text(DEMO_JS, encoding='utf-8')
    (OUT / 'css' / 'demo.css').write_text(DEMO_CSS, encoding='utf-8')
    (OUT / 'index.html').write_text(INDEX, encoding='utf-8')
    (OUT / 'README.md').write_text(README, encoding='utf-8')
    now = dt.datetime.now(dt.timezone.utc).isoformat(timespec='seconds')
    for site, courses, prefix, periods, by_period in (
            ('master', MASTER, 'DM', MASTER_PERIODS, MASTER_EXAMS),
            ('undergraduate', UNDERGRADUATE, 'DU', UG_PERIODS, UG_EXAMS)):
        code_of = codes(courses, prefix)
        d = OUT / site / 'data'
        write_js(d / 'timetable-data.js', 'SCHEDULE_DATA', {
            'generatedAt': now, 'source': 'Demo version (made-up timetable)',
            'referenceWeeks': REFERENCE_WEEKS, 'rows': rows(courses, code_of)})
        write_js(d / 'exam-data.js', 'EXAM_DATA', {
            'generatedAt': now, 'source': 'Demo version (made-up exam calendar)',
            'periods': periods, 'exams': exams(periods, by_period, courses)})
        (OUT / site / 'index.html').write_text(page(site), encoding='utf-8')
    scrub()
    print('Built', OUT)

# The public code names no real systems either, not even in comments (owner, 19 Dec 2026).
SCRUB = {
    'js/site.js': [(', as in Fenix', '')],   # the undergraduate section sentence and its comment
    'js/parser.js': [('a "Bullet extraction" export', 'a timetable export'),
                     ('(Bullet group "Exchange Ug"', '(student group "Exchange Ug"'),
                     ('// Bullet reuses section names', '// The timetabling system reuses section names')],
    'css/styles.css': [("loading the timetable fetched from Bullet's API (scripts/fetch_bullet.py)",
                        "loading the timetable fetched from the timetabling system's API"),
                       ('.bullet-draft', '.timetable-draft'),   # admin only, not on the demo
                       ('under the Bullet load button', 'under the timetable load button')],
}


def scrub():
    for name, pairs in SCRUB.items():
        f = OUT / name
        text = f.read_text(encoding='utf-8')
        for old, new in pairs:
            assert old in text, f'{name}: {old}'
            text = text.replace(old, new)
        f.write_text(text, encoding='utf-8')
    for f in OUT.rglob('*'):
        if f.suffix in ('.js', '.css', '.html', '.md') and '.git' not in f.parts:
            found = re.search(r'bullet|f[eé]nix|salesforce|onedrive', f.read_text(encoding='utf-8'), re.I)
            assert not found, f'{f.relative_to(OUT)} still says {found.group(0)}: add it to SCRUB'


if __name__ == '__main__':
    build()
