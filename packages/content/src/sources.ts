// Where each Subject's chapter list, code, marks, duration and Section Pattern
// come from: CBSE's curriculum for 2026-27 (cbseacademic.nic.in, Curriculum
// for the Academic Year 2026-27, issued April 2026), and the NCERT textbooks
// named in it for Chapter titles the curriculum doesn't spell out. Checked in #7.
// Not part of the app or the Worker; the tests make sure every Subject has one.

import { z } from "zod";
import type { SubjectId } from "./catalogue.ts";

/** The CBSE session every source below belongs to. */
export const SESSION = "2026-27";

export const SyllabusSource = z.strictObject({
  /** The CBSE document, as its title page names it. */
  document: z.string().min(1),
  url: z.url({ protocol: /^https$/ }),
  session: z.literal(SESSION),
  /** When the chapter list was last checked against the document (YYYY-MM-DD). */
  checked: z.iso.date(),
  /** Textbooks whose contents gave Chapter titles, with their reprint. */
  textbooks: z.array(z.string().min(1)).optional(),
});
export type SyllabusSource = z.infer<typeof SyllabusSource>;

const CHECKED = "2026-12-06";
const SEC = "https://cbseacademic.nic.in/web_material/CurriculumMain27/SecPart1/";
const SR_SEC = "https://cbseacademic.nic.in/web_material/CurriculumMain27/SecPart2/";
const SKILL = "https://cbseacademic.nic.in/web_material/Curriculum27/Sec/";

const source = (document: string, url: string, textbooks?: string[]): SyllabusSource =>
  SyllabusSource.parse({ document, url, session: SESSION, checked: CHECKED, ...(textbooks ? { textbooks } : {}) });

export const syllabusSources: Record<SubjectId, SyllabusSource> = {
  "10-math-std": source("Mathematics, Subject Code 041 & 241, Class X (2026-27)", `${SEC}Maths_SecP1X_2026-27.pdf`, ["Mathematics, Class X, NCERT"]),
  "10-math-basic": source("Mathematics, Subject Code 041 & 241, Class X (2026-27)", `${SEC}Maths_SecP1X_2026-27.pdf`, ["Mathematics, Class X, NCERT"]),
  "10-science": source("Science, Subject Code 086, Class X (2026-27)", `${SEC}Science_SecP1_2026-27.pdf`, ["Science, Class X, NCERT"]),
  "10-sst": source("Social Science, Subject Code 087, Class X (2026-27)", `${SEC}SocialScience_SecP1X_2026-27.pdf`),
  "10-eng": source("English Language and Literature, Subject Code 184, Class X (2026-27)", `${SEC}English_LL_SecP1_2026-27.pdf`),
  "10-hindi-a": source("हिंदी पाठ्यक्रम-अ, विषय कोड 002, कक्षा 10वीं (2026-27)", `${SEC}Hindi_A_SecP1_2026-27.pdf`, [
    "क्षितिज भाग 2, NCERT (Reprint 2026-27)",
    "कृतिका भाग 2, NCERT (Reprint 2026-27)",
  ]),
  "10-hindi-b": source("हिंदी पाठ्यक्रम-ब, विषय कोड 085, कक्षा 10वीं (2026-27)", `${SEC}Hindi_B_SecP1_2026-27.pdf`, [
    "स्पर्श भाग 2, NCERT (Reprint 2026-27)",
    "संचयन भाग 2, NCERT (Reprint 2026-27)",
  ]),
  "10-bengali": source("Bengali, Code No. 005, Classes IX & X, Curriculum 2026-2027 (Class X)", `${SEC}Bengali_SecP1_2026-27.pdf`, [
    "Sahitya Sanchayan Bangla, Dasham Shreni, WBBSE",
    "Golpoguchchho (pathya sanskaran), Visva-Bharati",
  ]),
  "10-it": source("Information Technology (402), Class X (Session 2026-2027)", `${SKILL}402-IT-X.pdf`),
  "10-ai": source("Artificial Intelligence (417), Class X (2026-2027)", `${SKILL}417-AI-X.pdf`),
  "10-sanskrit": source("संस्कृतम्, विषय-कोड् 122, कक्षा दशमी (2026-27)", `${SEC}Sanskrit_SecP1_2026-27.pdf`, [
    "शेमुषी भाग 2, NCERT (Reprint 2026-27)",
  ]),
  "12-phy": source("Physics, Subject Code 042, Class XII (2026-27)", `${SR_SEC}Physics_SecP2_2026-27.pdf`),
  "12-chem": source("Chemistry, Subject Code 043, Class XII (2026-27)", `${SR_SEC}Chemistry_SecP2_2026-27.pdf`),
  "12-math": source("Mathematics, Subject Code 041, Class XII (2026-27)", `${SR_SEC}Maths_SecP2_2026-27.pdf`),
  "12-bio": source("Biology, Subject Code 044, Class XII (2026-27)", `${SR_SEC}Biology_SecP2_2026-27.pdf`),
  "12-cs": source("Computer Science, Subject Code 083, Class XII (2026-27)", `${SR_SEC}Computer_Science_SecP2_2026-27.pdf`),
  "12-ip": source("Informatics Practices, Subject Code 065, Class XII (2026-27)", `${SR_SEC}Informatics_Practices_SecP2_2026-27.pdf`),
  "12-acc": source("Accountancy, Subject Code 055, Class XII (2026-27)", `${SR_SEC}Accountancy_SecP2_2026-27.pdf`),
  "12-bst": source("Business Studies, Subject Code 054, Class XII (2026-27)", `${SR_SEC}BusinessStudies_SecP2_2026-27.pdf`),
  "12-econ": source("Economics, Subject Code 030, Class XII (2026-27)", `${SR_SEC}Economics_SecP2_2026-27.pdf`, [
    "Indian Economic Development, NCERT (Reprint 2026-27)",
  ]),
  "12-hist": source("History, Subject Code 027, Class XII (2026-27)", `${SR_SEC}History_SecP2_2026-27.pdf`),
  "12-pol": source("Political Science, Subject Code 028, Class XII (2026-27)", `${SR_SEC}PoliticalScience_SecP2_2026-27.pdf`),
  "12-geo": source("Geography, Subject Code 029, Class XII (2026-27)", `${SR_SEC}Geography_SecP2_2026-27.pdf`, [
    "Fundamentals of Human Geography, NCERT (Reprint 2026-27)",
    "India: People and Economy, NCERT (Reprint 2026-27)",
  ]),
  "12-psych": source("Psychology, Subject Code 037, Class XII (2026-27)", `${SR_SEC}Psychology_SecP2_2026-27.pdf`),
  "12-soc": source("Sociology, Subject Code 039, Class XII (2026-27)", `${SR_SEC}Sociology_SecP2_2026-27.pdf`, [
    "Indian Society, NCERT (Reprint 2026-27)",
    "Social Change and Development in India, NCERT (Reprint 2026-27)",
  ]),
  "12-eng": source("English Core, Subject Code 301, Class XII (2026-27)", `${SR_SEC}English_core_SecP2_2026-27.pdf`),
  "12-hindi": source("हिंदी (आधार), विषय कोड 302, कक्षा 12वीं (2026-27)", `${SR_SEC}Hindi_Core_SecP2_2026-27.pdf`, [
    "आरोह भाग 2, NCERT (Reprint 2026-27)",
    "वितान भाग 2, NCERT (Reprint 2026-27)",
    "अभिव्यक्ति और माध्यम, NCERT",
  ]),
  "12-bengali": source("Bengali, Code No. 105, Classes XI & XII, Curriculum 2026-2027 (Class XII)", `${SR_SEC}Bengali_SecP2_2026-27.pdf`, [
    "Sahityanushilan Bangla 'ka', Class XII, WBCHSE",
  ]),
  "12-pe": source("Physical Education, Subject Code 048, Class XII (2026-27)", `${SR_SEC}PhysicalEducation_SecP2_2026-27.pdf`),
};
