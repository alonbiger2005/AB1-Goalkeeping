/**
 * Where Alon is, by date — built from the University of Tennessee, Knoxville
 * published academic calendars (registrar.utk.edu):
 *   2026-27: fall exams end Dec 9 · spring classes begin Jan 19 · spring break
 *            Mar 8-12 · spring exams end May 13 · fall 2027 classes begin Aug 16
 *   2027-28: fall exams end Dec 8 · spring classes begin Jan 18 · spring break
 *            Mar 6-10 · spring exams end May 11
 * School year → Knoxville. Winter break, spring break (with its weekends) and
 * summer → Brentwood / Nashville. The fall 2028 start is not published yet, so
 * summer 2028 ends on an estimated date; edit it in Admin → Availability.
 * Inclusive local dates.
 */
export type SchoolSeason = { place: "brentwood" | "knoxville"; startDate: string; endDate: string; label: string };

export const SCHOOL_CALENDAR_SOURCE = "UT Knoxville academic calendars 2026-27 and 2027-28";

export const SCHOOL_SEASONS: SchoolSeason[] = [
  { place: "brentwood", startDate: "2026-12-10", endDate: "2027-01-18", label: "Winter break" },
  { place: "knoxville", startDate: "2027-01-19", endDate: "2027-03-05", label: "Spring semester" },
  { place: "brentwood", startDate: "2027-03-06", endDate: "2027-03-14", label: "Spring break" },
  { place: "knoxville", startDate: "2027-03-15", endDate: "2027-05-13", label: "Spring semester" },
  { place: "brentwood", startDate: "2027-05-14", endDate: "2027-08-15", label: "Summer" },
  { place: "knoxville", startDate: "2027-08-16", endDate: "2027-12-08", label: "Fall semester" },
  { place: "brentwood", startDate: "2027-12-09", endDate: "2028-01-17", label: "Winter break" },
  { place: "knoxville", startDate: "2028-01-18", endDate: "2028-03-03", label: "Spring semester" },
  { place: "brentwood", startDate: "2028-03-04", endDate: "2028-03-12", label: "Spring break" },
  { place: "knoxville", startDate: "2028-03-13", endDate: "2028-05-11", label: "Spring semester" },
  { place: "brentwood", startDate: "2028-05-12", endDate: "2028-08-13", label: "Summer (end date estimated)" },
];

/** Which school-calendar place a location is, by its name. */
export function placeForLocationName(name: string): SchoolSeason["place"] | null {
  if (/knoxville|maryville/i.test(name)) return "knoxville";
  if (/brentwood|nashville|franklin/i.test(name)) return "brentwood";
  return null;
}
