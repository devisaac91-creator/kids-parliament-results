-- Run once in the Neon SQL Editor to match EMT_SCORES-1-1.xlsx.
-- FORM 1 = Basic 7, FORM 2 = Basic 8, FORM 3 = Basic 9.
-- Matching ignores letter case, extra spaces and line breaks in names.
-- Students not present in the spreadsheet stay after the listed students.
BEGIN;

ALTER TABLE students ADD COLUMN IF NOT EXISTS roster_position INTEGER;

WITH roster(class_level, position, student_name) AS (
VALUES
  (9, 1, 'julian oteng'),
  (9, 2, 'ibrahim zakariah'),
  (9, 3, 'ewura-abena amfo'),
  (9, 4, 'ezekiel osei'),
  (9, 5, 'vera botchwey'),
  (9, 6, 'justine tefe'),
  (9, 7, 'michael nartey'),
  (9, 8, 'barak osei ofori'),
  (9, 9, 'prince azago'),
  (9, 10, 'foster duodu'),
  (9, 11, 'seku dzidedi'),
  (9, 12, 'ekoh idbash mawulolo'),
  (9, 13, 'christabel sefenu'),
  (9, 14, 'laura nsiah'),
  (9, 15, 'jefferson kudahor'),
  (8, 1, 'festus k. parimah'),
  (8, 2, 'elijah k. dzameshie'),
  (8, 3, 'david j. ayamba'),
  (8, 4, 'yazid mohammed'),
  (8, 5, 'david dzade'),
  (8, 6, 'phebe h. fiadorwu'),
  (8, 7, 'nhyira saka'),
  (8, 8, 'nobella teye bibio'),
  (8, 9, 'samuel folikpo'),
  (8, 10, 'habib adams'),
  (8, 11, 'blessing agbesi'),
  (8, 12, 'caroline e. nsiah'),
  (8, 13, 'anasacrex ameneynold'),
  (8, 14, 'nanelle fosu'),
  (8, 15, 'nathaniel arhinful'),
  (8, 16, 'christabel nyorgmor'),
  (8, 17, 'vanwell zottor'),
  (8, 18, 'gifty tutuwa amo'),
  (8, 19, 'benedicta abayateye'),
  (8, 20, 'mensah isabella ama'),
  (8, 21, 'princess rosina dede kupualor'),
  (7, 1, 'petra puplampu'),
  (7, 2, 'francis hedoe delasi'),
  (7, 3, 'miracle p.e. edem'),
  (7, 4, 'blessing a. azameti'),
  (7, 5, 'christabel appiah'),
  (7, 6, 'blessing tetteh'),
  (7, 7, 'seyram agbeke'),
  (7, 8, 'fatima abdulai'),
  (7, 9, 'christabel gbologah'),
  (7, 10, 'emmanuel seowodor'),
  (7, 11, 'ayeyi kayla esuako afful'),
  (7, 12, 'joshua adom twum yeboah'),
  (7, 13, 'candice davida makafui weto'),
  (7, 14, 'issah zinabu'),
  (7, 15, 'nhyiraba n.a asante'),
  (7, 16, 'benedicta aladago'),
  (7, 17, 'vanessa afia pokuaa addo'),
  (7, 18, 'joel amoakohene'),
  (7, 19, 'obrempong twumasi kofi'),
  (7, 20, 'esther kabutey'),
  (7, 21, 'ann anaan ladi'),
  (7, 22, 'roland kpodo norkplim kojo'),
  (7, 23, 'juliet a. awine'),
  (7, 24, 'michelle avegah'),
  (7, 25, 'jerry aleley'),
  (7, 26, 'daniella m. williams'),
  (7, 27, 'eliora sowah'),
  (7, 28, 'precious biadela gbortsoyo'),
  (7, 29, 'elkanah h. krofi osah'),
  (7, 30, 'juliet daikwor agbarshie'),
  (7, 31, 'keziah ama asare'),
  (7, 32, 'clementina yaa otchere'),
  (7, 33, 'keziah nunana'),
  (7, 34, 'rhoda narkie oyeadier'),
  (7, 35, 'nathalia abena nsiah'),
  (7, 36, 'tylord adams'),
  (7, 37, 'daniella mawudinam lantsu'),
  (7, 38, 'daniel mba'),
  (7, 39, 'shamima hussein'),
  (7, 40, 'prince agbubaglatey'),
  (7, 41, 'humphrey dzidudu kporsu'),
  (7, 42, 'dominic elikplim'),
  (7, 43, 'winbest laryae'),
  (7, 44, 'abass saana muslim'),
  (7, 45, 'issabela egyire'),
  (7, 46, 'nana owusu amankwah'),
  (7, 47, 'gift ugomba'),
  (7, 48, 'noble mensah'),
  (7, 49, 'ellen sasima cobbinah'),
  (7, 50, 'angela yamoah'),
  (7, 51, 'kharis-anne segua yankey'),
  (7, 52, 'priscilla eyeram nuako'),
  (7, 53, 'precious kekeli ekoh'),
  (7, 54, 'oscar adoma amoh'),
  (7, 55, 'smith segbedzi'),
  (7, 56, 'princess ama acquah'),
  (7, 57, 'erica kopame frimpong'),
  (7, 58, 'alexander otutetteh'),
  (7, 59, 'abdul mumin muniru')
)
UPDATE students AS s
SET roster_position = r.position
FROM roster AS r
JOIN classes AS c ON c.id = s.class_id AND c.level = r.class_level
WHERE lower(regexp_replace(btrim(s.full_name), '[[:space:]]+', ' ', 'g')) = r.student_name;

-- Backfill any other legacy records without changing their names or scores.
WITH numbered AS (
  SELECT id, ROW_NUMBER() OVER (PARTITION BY class_id ORDER BY full_name, id) AS position
  FROM students
  WHERE roster_position IS NULL OR roster_position <= 0
)
UPDATE students AS s
SET roster_position = numbered.position + 1000
FROM numbered
WHERE s.id = numbered.id;

CREATE INDEX IF NOT EXISTS idx_students_class_roster
  ON students(class_id, roster_position, full_name);

COMMIT;

-- Check the result: Basic 9, Basic 8, then Basic 7 in spreadsheet order.
SELECT c.name AS class_name, s.roster_position, s.full_name
FROM students AS s
JOIN classes AS c ON c.id = s.class_id
WHERE c.level IN (7, 8, 9) AND s.status = 'active'
ORDER BY c.level DESC, s.roster_position, s.full_name, s.id;
