# Uttar

Uttar (उत्तर, "answer") is a free, sign-up-free web app for Class 10 and Class 12 CBSE students in India. It writes Practice Papers, runs them as a timed exam, lets students mark their own written answers against the Marking Scheme, compare scores with friends, and read checked Chapter Notes. It is the student companion to Prashna (प्रश्न, "question"), which helps teachers set papers.

## Language

### Who and what

**Student**:
The person using Uttar: a Class 10 or Class 12 CBSE student preparing for the board exam. Uttar keeps everything about them on their device.
_Avoid_: User, learner, candidate, aspirant

**Class**:
Class 10 or Class 12, the board-exam year the Student chooses first. It decides which Subjects are offered.
_Avoid_: Grade, standard, level

**Subject**:
One CBSE board subject for a Class, with its CBSE code, Stream, maximum number of Questions, total marks, duration and Section Pattern. Today there are 29: 11 for Class 10 and 18 for Class 12.
_Avoid_: Course, paper, topic

**Stream**:
The group a Subject belongs to (Core, Science, Commerce, Humanities, Language or Skill), used to filter the Class 12 Subject list.
_Avoid_: Category, faculty, track

**Language Subject**:
A Subject that is itself a language: English, Hindi, Sanskrit or Bengali. Its Practice Papers use Passage Mode, and its Chapter Notes are written in that language.
_Avoid_: Language paper, literature subject

**Chapter**:
One NCERT chapter (or syllabus unit) of a Subject, as listed in Uttar's chapter lists. Chapter Notes and Chapter Focus are chosen by Chapter.
_Avoid_: Lesson, unit (except where CBSE itself says "Unit"), topic

**Topic**:
A named part of a Chapter. Each Question is tagged with one Topic, and Chapter Notes are divided into Topics.
_Avoid_: Concept, sub-chapter, subtopic

**Section Pattern**:
The official CBSE layout of a Subject's board paper: its Sections, how many Questions each has and their marks (for example "Sec A: 20 MCQs/A-R (1M) • Sec B: 5 VSA (2M) …").
_Avoid_: Blueprint, scheme, format, paper design

### Practice

**Practice Paper**:
A set of Questions for one Class and Subject that a Student answers as one Attempt. It comes either from AI (an AI Practice Paper) or from the Offline Question Bank.
_Avoid_: Questionnaire, mock test, quiz, exam, test paper

**AI Practice Paper**:
A Practice Paper written fresh for one Attempt by Uttar's Worker, using Gemini, from the Student's Practice Setup. The Student never needs an API key. Limited to a few an hour for each device's internet address.
_Avoid_: Live AI paper, generated paper, AI questionnaire

**Offline Question Bank**:
The real, checked Questions built into Uttar, used for a Practice Paper when the Student is offline, has reached the AI limit, or AI fails. It never pads a paper with made-up Questions.
_Avoid_: Built-in CBSE Bank, fallback bank, offline generator, question bank (alone)

**Practice Setup**:
The choices a Student makes before a Practice Paper: Class, Subject, Question Count, Question Formats, optional Chapter Focus and, for a Language Subject, Passage Mode.
_Avoid_: Blueprint customizer, configuration, paper settings

**Question Count**:
How many Questions the Practice Paper has, from 1 up to the Subject's maximum.
_Avoid_: Paper length, number of Qs

**Chapter Focus**:
The optional Chapters a Student asks a Practice Paper to concentrate on; without it the paper covers the whole Subject.
_Avoid_: Chapter filter, syllabus selection, topic filter

**Passage Mode**:
For a Language Subject, whether passages are Unseen Passages, Seen Extracts from the textbook, or both.
_Avoid_: Passage selection, passage preference

**Question**:
One item in a Practice Paper, with its Question Format, marks, Section and Topic.
_Avoid_: Item, problem, Q

**Question Format**:
The kind of Question, which sets its marks and how it is answered and marked. There are five: **MCQ** (four options, 1 mark), **Assertion–Reason** (judge an Assertion and its Reason, 1 mark), **Competency/Case** (a case or source passage with an objective question, 4 marks), **Short Answer** (written, 3 marks) and **Long Answer** (written, 5 marks). MCQ, Assertion–Reason and Competency/Case are objective; Short Answer and Long Answer are written.
_Avoid_: Question type, item type, A/R, case study (for the format), subjective (for written)

**Section**:
A lettered group of Questions in a Practice Paper (Section A, B, …), following the Subject's Section Pattern.
_Avoid_: Part, block, group

### The exam

**Attempt**:
One sitting of one Practice Paper, from the moment it starts until the Student submits or discards it. An Attempt in progress survives a page reload.
_Avoid_: Session, exam session, test, try

**Exam Screen**:
Where the Student answers the Attempt: one Question at a time, with the Timer, the Question Palette, Mark for Review, Exit and Submit.
_Avoid_: CBT interface, exam interface, test screen

**Timer**:
The clock on the Exam Screen showing how long the Attempt has taken so far.
_Avoid_: Countdown, stopwatch

**Question Palette**:
The grid of Question numbers on the Exam Screen, grouped by Section, showing which Questions are answered, marked for review or current, and used to jump to any Question.
_Avoid_: Navigator, question grid, CBSE Question Palette

**Mark for Review**:
A flag a Student puts on a Question during an Attempt to come back to it. It does not change the score.
_Avoid_: Bookmark, flag, star

**Discard**:
Ending an Attempt without marking it, after a confirmation. Nothing from it is kept.
_Avoid_: Quit, abandon, delete session

**Submit**:
Ending an Attempt so it is marked and becomes a Result with a Scorecard.
_Avoid_: Finish & Evaluate, Submit & Grade, hand in

### Results

**Result**:
A submitted Attempt kept on the device: the Questions, the Student's answers, the marks and the time taken. Results are listed under Results, where a Student can open, share or delete one.
_Avoid_: Saved paper, saved solved paper, history entry

**Scorecard**:
The report shown for a Result: total score, Accuracy, time taken, the Friend Code, and every Question with its correct answer or Marking Scheme.
_Avoid_: On-Spot Performance Report, report card, results page

**Accuracy**:
The share of objective Questions in a Result that the Student answered correctly. Written Questions don't count towards it.
_Avoid_: Percentage, objective accuracy, hit rate

**Marking Scheme**:
For each Question, how marks are given: the correct option and its explanation for an objective Question; the Model Answer and Value Points for a written one.
_Avoid_: Answer key, solutions, CBSE rubric, complete solution

**Model Answer**:
The written answer to a Short Answer or Long Answer Question that would earn full marks.
_Avoid_: CBSE Model Solution, ideal answer, sample answer

**Value Points**:
The separate points in a Model Answer that each earn part of the marks, as in a CBSE marking scheme.
_Avoid_: Rubric, key points, marking points

**Self-Marking**:
The Student awarding their own marks to each written Question by comparing their answer with the Model Answer and Value Points. Objective Questions are marked automatically.
_Avoid_: Self-evaluation, self-grading, peer marking, AI marking

**Topic Links**:
Links for a Question's or note's Topic to look further on sites such as NCERT, DIKSHA and Khan Academy. They are web searches, not endorsed pages.
_Avoid_: Concept links, Concept Hub, verified links, resources

### Friends

**Friend Code**:
A short text a Student copies and shares to show a friend their score, in the form `UTTAR-<class>-<subject code>-<score>OF<max>-<name>`. Pasting a friend's code shows their score beside the Student's own. It is the only thing about a Student that leaves the device, and only when they copy it.
_Avoid_: Challenge code, compare code, share code, score code

**Student Name**:
The short name a Student chooses to show in their Friend Code. It stays on the device, except inside a Friend Code the Student copies.
_Avoid_: Username, profile, account

### Notes

**Chapter Notes**:
The study notes for one Chapter, divided into Topics, each with a definition, key formula, worked example, marking tip and diagram where they fit. They are written in advance, checked by a person and shipped with Uttar; no AI runs for them while a Student reads.
_Avoid_: AI notes, AI chapter notes, tailored notes, live notes, study material

**Elaborate**:
The button on a Topic in Chapter Notes that shows the deeper section for that Topic: a fuller explanation, steps, graded worked examples, common mistakes and a quick revision list. It is written and checked with the Chapter Notes, not generated when pressed.
_Avoid_: Deep dive, re-elaborate, expand, more details

**Diagram**:
A labelled drawing in Chapter Notes or with a Question. In Chapter Notes it is stored as SVG and made safe before it is shown; with a Question, Uttar draws it from the Question's Diagram Spec.
_Avoid_: Image, sketch, figure, visual

**Diagram Spec**:
What the AI writes when a Question needs a Diagram: which kind of Diagram (a circuit, a ray diagram, or a Class 10 Mathematics figure: a triangle, heights and distances, or a circle with tangents) and its values, such as a battery's voltage and the resistors in series and parallel, a mirror's focal length and where the object stands, or a tower's height and the angle of elevation. Uttar checks it and draws the Diagram itself; the AI never draws.
_Avoid_: Figure data, image prompt, diagram JSON

**Coming Soon**:
What a Chapter shows when it has no checked Chapter Notes yet: "Notes for this chapter are coming soon."
_Avoid_: Placeholder notes, generic notes, unavailable

**Report a Mistake**:
The link on every Chapter that opens a prefilled email to the maker naming the Subject and Chapter.
_Avoid_: Feedback, report bug, flag error

**Save for Offline**:
Keeping a Subject's Chapter Notes on the device so they open without internet. A Chapter is also kept once it has been opened.
_Avoid_: Download, sync, cache

### Getting the app

**Landing Page**:
The public page that explains Uttar and leads Students to get the app.
_Avoid_: Homepage, website, marketing site

**Get the App**:
The single call to action that installs Uttar, or explains how to on devices without an install prompt.
_Avoid_: Download, install now

**Update Notice**:
The small "New version available" message the app shows when a new version of Uttar has been downloaded, offering Refresh to open it. The app never reloads by itself.
_Avoid_: Update prompt, upgrade banner, toast
