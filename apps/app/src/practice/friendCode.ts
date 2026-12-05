// Friend Codes (CONTEXT.md): UTTAR-<class>-<subject code>-<score>OF<max>-<name>.
// The name is the first 6 Latin letters or digits of the Student Name in
// capitals, or STUDENT.

import { subjects, type SchoolClass } from "@uttar/content";
import type { Result } from "./deviceData.ts";
import { scoreOf } from "./scoring.ts";

export const FRIEND_CODE_EXAMPLE = "UTTAR-10-086-12OF14-ANANYA";

export function codeNameFor(studentName: string): string {
  return studentName.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6) || "STUDENT";
}

export function subjectOf(result: Result) {
  const subject = subjects.find((s) => s.id === result.paper.subjectId);
  if (!subject) throw new Error(`Unknown Subject ${result.paper.subjectId}`);
  return subject;
}

/** The Subject a Friend Code names: found by Class, since a code like 041 is in both. */
export function subjectByCode(schoolClass: string, code: string) {
  return subjects.find((s) => s.schoolClass === schoolClass && s.code === code);
}

export function friendCodeFor(result: Result, studentName: string): string {
  const subject = subjectOf(result);
  const { score, maximum } = scoreOf(result);
  return `UTTAR-${subject.schoolClass}-${subject.code}-${score}OF${maximum}-${codeNameFor(studentName)}`;
}

export interface ParsedFriend {
  schoolClass: SchoolClass;
  subjectCode: string;
  subjectName: string;
  score: number;
  maximum: number;
  name: string;
}

export type FriendCodeParse = { ok: true; friend: ParsedFriend } | { ok: false; message: string };

const CODE = /\bUTTAR-(\d{2})-(\d{3})-(\d{1,3})OF(\d{1,3})-([A-Z0-9]{1,7})\b/i;

/** Finds a Friend Code in pasted text (a bare code or a whole shared message). */
export function parseFriendCode(text: string): FriendCodeParse {
  const formatHelp = `That isn't a Friend Code. A Friend Code looks like ${FRIEND_CODE_EXAMPLE}.`;
  const match = CODE.exec(text.trim());
  if (!match) return { ok: false, message: formatHelp };
  const [, schoolClass, subjectCode, scoreText, maximumText, name] = match;
  if (schoolClass !== "10" && schoolClass !== "12") return { ok: false, message: formatHelp };
  const subject = subjectByCode(schoolClass, subjectCode!);
  if (!subject) return { ok: false, message: `No Class ${schoolClass} Subject has the code ${subjectCode}.` };
  const score = Number(scoreText);
  const maximum = Number(maximumText);
  if (maximum === 0 || score > maximum) return { ok: false, message: `The score in that Friend Code (${score} of ${maximum}) can't be right.` };
  return {
    ok: true,
    friend: { schoolClass, subjectCode: subject.code, subjectName: subject.name, score, maximum, name: name!.toUpperCase() },
  };
}
