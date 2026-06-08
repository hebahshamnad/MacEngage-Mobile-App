// ─── Shared Admin Types ───────────────────────────────────────────────────────

export type AdminPage = 'main' | 'events' | 'checkin' | 'profile' | 'access';

export type EventLite = {
  id: number;
  name: string;
  date: string;
  location: string | null;
  attendeeCount: number;
  waiverCount: number;
  checkInCount: number;
  waiverRate: number;
  checkInRate: number;
};

export type AdminProfile = {
  id?: number;
  firstName: string;
  lastName: string;
  preferredName: string | null;
  email: string;
  phoneNumber: string | null;
  dob: string | null;
  dietaryRestrictions: string | null;
  emergencyContact: string | null;
  mediaConsent: boolean | null;
  program: string | null;
  year: string | null;
  studentNumber: string | null;
  pronouns: string | null;
  updatedAt?: string | null;
};

export type AdminAccessUser = AdminProfile & {
  admin?: boolean | null;
  requestedAdminAccess?: boolean | null;
};

export type AdminAccessPayload = {
  admins: AdminAccessUser[];
  requests: AdminAccessUser[];
};

export type AnalyticsOverview = {
  events: EventLite[];
};

export type AdminProfileForm = {
  firstName: string;
  lastName: string;
  preferredName: string;
  email: string;
  phoneNumber: string;
  dob: string;
  dietaryRestrictions: string;
  emergencyContactName: string;
  emergencyContactRelationship: string;
  emergencyContactPhone: string;
  mediaConsent: boolean;
  program: string;
  year: string;
  studentNumber: string;
  pronouns: string;
};

export type FieldErrors = Partial<Record<keyof AdminProfileForm, string>>;
export type SaveToast = { type: 'success' | 'error'; message: string } | null;
export type SelectOption = { label: string; value: string };

// ─── Regex ────────────────────────────────────────────────────────────────────

export const NAME_REGEX = /^[A-Za-z]+(?:[ '-][A-Za-z]+)*$/;
export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const STUDENT_NUMBER_REGEX = /^\d+$/;
export const PHONE_ALLOWED_REGEX = /^[0-9+()\-\s]{7,20}$/;
export const RELATIONSHIP_REGEX = /^[A-Za-z]+(?:[ '&/\-][A-Za-z]+)*$/;

// ─── Select Options ───────────────────────────────────────────────────────────

export const PROGRAM_OPTIONS: SelectOption[] = [
  { label: 'Select program', value: '' },
  { label: 'Engineering I', value: 'Engineering I' },
  { label: 'Chemical Engineering', value: 'Chemical Engineering' },
  { label: 'Civil Engineering', value: 'Civil Engineering' },
  { label: 'Computer Engineering', value: 'Computer Engineering' },
  { label: 'Electrical Engineering', value: 'Electrical Engineering' },
  { label: 'Engineering Physics', value: 'Engineering Physics' },
  { label: 'Materials Engineering', value: 'Materials Engineering' },
  { label: 'Mechanical Engineering', value: 'Mechanical Engineering' },
  { label: 'Software Engineering', value: 'Software Engineering' },
  { label: 'Biomedical Engineering', value: 'Biomedical Engineering' },
  { label: 'Mechatronics Engineering', value: 'Mechatronics Engineering' },
  { label: 'Automation Engineering Technology', value: 'Automation Engineering Technology' },
  { label: 'Biotechnology', value: 'Biotechnology' },
  { label: 'Computer Science', value: 'Computer Science' },
  { label: 'Math and Statistics', value: 'Math and Statistics' },
  { label: 'Business', value: 'Business' },
  { label: 'Science', value: 'Science' },
  { label: 'Health Sciences', value: 'Health Sciences' },
  { label: 'Humanities', value: 'Humanities' },
  { label: 'Social Sciences', value: 'Social Sciences' },
  { label: 'Other', value: 'Other' },
];

export const YEAR_OPTIONS: SelectOption[] = [
  { label: 'Select year', value: '' },
  { label: '1', value: '1' },
  { label: '2', value: '2' },
  { label: '3', value: '3' },
  { label: '4', value: '4' },
  { label: '5+', value: '5+' },
  { label: 'Masters', value: 'Masters' },
  { label: 'PhD', value: 'PhD' },
];

export const PRONOUN_OPTIONS: SelectOption[] = [
  { label: 'Select pronouns', value: '' },
  { label: 'She / Her', value: 'She/Her' },
  { label: 'He / Him', value: 'He/Him' },
  { label: 'They / Them', value: 'They/Them' },
  { label: 'Prefer not to say', value: 'Prefer not to say' },
  { label: 'Other', value: 'Other' },
];

export const DIETARY_OPTIONS: SelectOption[] = [
  { label: 'Select dietary restriction', value: '' },
  { label: 'None', value: 'None' },
  { label: 'Vegetarian', value: 'Vegetarian' },
  { label: 'Vegan', value: 'Vegan' },
  { label: 'Pescatarian', value: 'Pescatarian' },
  { label: 'Halal', value: 'Halal' },
  { label: 'Kosher', value: 'Kosher' },
  { label: 'Gluten-Free', value: 'Gluten-Free' },
  { label: 'Dairy-Free', value: 'Dairy-Free' },
  { label: 'Nut-Free', value: 'Nut-Free' },
  { label: 'Egg-Free', value: 'Egg-Free' },
  { label: 'Soy-Free', value: 'Soy-Free' },
  { label: 'Shellfish-Free', value: 'Shellfish-Free' },
  { label: 'Low-Sodium', value: 'Low-Sodium' },
  { label: 'Low-Sugar', value: 'Low-Sugar' },
  { label: 'No Beef', value: 'No Beef' },
  { label: 'No Pork', value: 'No Pork' },
  { label: 'Other', value: 'Other' },
];

export const VALID_YEARS = new Set(YEAR_OPTIONS.map((o) => o.value));
export const VALID_PRONOUNS = new Set(PRONOUN_OPTIONS.map((o) => o.value));
export const VALID_PROGRAMS = new Set(PROGRAM_OPTIONS.map((o) => o.value));
export const VALID_DIETARY = new Set(DIETARY_OPTIONS.map((o) => o.value));

// ─── Helpers ──────────────────────────────────────────────────────────────────

export function displayNameFromEmail(email?: string) {
  if (!email) return 'Admin';
  return email
    .split('@')[0]
    .split('.')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

// ─── UTC to EST Conversion Helpers (React Native compatible) ───────────────

/**
 * Convert UTC timestamp to EST date and time components
 * EDT (UTC-4) is in effect for April 2026
 */
function getESTDateComponents(dateString: string): { year: number; month: number; day: number; hours: number; minutes: number } | null {
  try {
    const utcDate = new Date(dateString);
    if (isNaN(utcDate.getTime())) return null;
    
    // Get UTC components
    let year = utcDate.getUTCFullYear();
    let month = utcDate.getUTCMonth() + 1;
    let day = utcDate.getUTCDate();
    let hours = utcDate.getUTCHours();
    const minutes = utcDate.getUTCMinutes();
    
    // For April 2026, EDT (UTC-4) is in effect
    // Subtract 4 hours to convert from UTC to EDT
    hours -= 4;
    
    // Handle day rollover if hours go negative
    if (hours < 0) {
      hours += 24;
      day -= 1;
      if (day < 1) {
        month -= 1;
        if (month < 1) {
          month = 12;
          year -= 1;
        }
        // Days in previous month
        const daysInMonth = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
        // Check for leap year
        if (month === 2 && (year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0))) {
          day = 29;
        } else {
          day = daysInMonth[month - 1];
        }
      }
    }
    
    return { year, month, day, hours, minutes };
  } catch {
    return null;
  }
}

export function formatDateOnly(dateString: string) {
  const components = getESTDateComponents(dateString);
  if (!components) {
    // Fallback to date-only parsing if it's just YYYY-MM-DD
    const parsed = parseEventDate(dateString);
    if (!parsed) return dateString;
    return parsed.toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  }
  
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${monthNames[components.month - 1]} ${components.day}`;
}

export function formatTimeOnly(dateString: string) {
  if (!dateString.includes('T')) return 'TBA';
  
  const components = getESTDateComponents(dateString);
  if (!components) return 'TBA';
  
  // Format as 12-hour time with AM/PM
  const hours = components.hours % 12 || 12;
  const minutes = String(components.minutes).padStart(2, '0');
  const period = components.hours < 12 ? 'AM' : 'PM';
  
  return `${hours}:${minutes} ${period}`;
}

export function isWithinNext7Days(dateString: string) {
  const eventDate = parseEventDate(dateString);
  if (!eventDate) return false;
  const todayStart = startOfLocalDay(new Date());
  const weekEnd = new Date(todayStart);
  weekEnd.setDate(todayStart.getDate() + 6);
  return eventDate >= todayStart && eventDate <= weekEnd;
}

export function isWithinLast7Days(dateString: string) {
  const eventDate = parseEventDate(dateString);
  if (!eventDate) return false;
  const todayStart = startOfLocalDay(new Date());
  const weekStart = new Date(todayStart);
  weekStart.setDate(todayStart.getDate() - 6);
  return eventDate >= weekStart && eventDate <= todayStart;
}

export function isWithinCurrentWeek(dateString: string) {
  const eventDate = parseEventDate(dateString);
  if (!eventDate) return false;
  const today = new Date();
  const todayStart = startOfLocalDay(today);
  const day = todayStart.getDay(); // 0 = Sunday
  const weekStart = new Date(todayStart);
  weekStart.setDate(todayStart.getDate() - (day === 0 ? 6 : day - 1)); // Monday
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekStart.getDate() + 6); // Sunday
  return eventDate >= weekStart && eventDate <= weekEnd;
}

export function isWithinUpcomingWeeks(dateString: string, numWeeks: number = 1) {
  const eventDateInEST = parseEventDateInEST(dateString);
  if (!eventDateInEST) return false;
  const { start: weekStart, end: weekEnd } = getUpcomingWeeksRangeEST(numWeeks);
  return eventDateInEST >= weekStart && eventDateInEST <= weekEnd;
}

export function getUpcomingWeeksRange(numWeeks: number = 1) {
  const { start, end } = getUpcomingWeeksRangeEST(numWeeks);
  return { start, end };
}

function parseEventDate(dateString: string) {
  const datePart = dateString.includes('T') ? dateString.split('T')[0] : dateString;
  const [year, month, day] = datePart.split('-').map(Number);
  if (!year || !month || !day) return null;
  return new Date(year, month - 1, day);
}

// ─── EST Timezone Helpers ─────────────────────────────────────────────────────

/**
 * Get current date/time in EST timezone (as a Date object representing midnight EST)
 */
function getNowInEST(): Date {
  const now = new Date();
  const components = getESTDateComponents(now.toISOString());
  if (!components) return new Date();
  return new Date(components.year, components.month - 1, components.day);
}

/**
 * Parse an event date string and convert to EST date (at midnight EST of that event's date in EST).
 * Handles both "YYYY-MM-DD" and ISO timestamp formats.
 * For example, "2026-04-06T01:00:00Z" (1am UTC) becomes April 5 (midnight EST) since that's 9pm EST on April 5.
 */
function parseEventDateInEST(dateString: string): Date | null {
  try {
    const components = getESTDateComponents(dateString);
    if (components) {
      // Return a date object representing midnight of the EST date
      return new Date(components.year, components.month - 1, components.day);
    }
    
    // Fallback: try parsing as date-only string
    const datePart = dateString.includes('T') ? dateString.split('T')[0] : dateString;
    const [year, month, day] = datePart.split('-').map(Number);
    if (!year || !month || !day) return null;
    return new Date(year, month - 1, day);
  } catch {
    return null;
  }
}

/**
 * Get the Monday-Sunday range for upcoming weeks in EST.
 * For example, if today is April 5, 2026 (Sunday in EST), and numWeeks=1,
 * it returns Monday April 6 to Sunday April 12.
 */
function getUpcomingWeeksRangeEST(numWeeks: number = 1) {
  const today = getNowInEST();
  const day = today.getDay(); // 0 = Sunday
  
  // Calculate Monday of current/next week
  const weekStart = new Date(today);
  if (day === 0) {
    // Today is Sunday, so next Monday is tomorrow
    weekStart.setDate(today.getDate() + 1);
  } else if (day === 1) {
    // Today is Monday, use this week
    // weekStart stays as today
  } else {
    // Other weekday - go back to Monday of this week
    weekStart.setDate(today.getDate() - (day - 1));
  }
  
  // Calculate Sunday of the last week in range
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekStart.getDate() + (numWeeks * 7) - 1);
  
  return { start: weekStart, end: weekEnd };
}

/**
 * Get the Monday-Sunday range for a specific week offset in EST.
 * weekOffset = 0: current week, -1: last week, 1: next week, etc.
 */
export function getWeekRangeEST(weekOffset: number = 0) {
  const today = getNowInEST();
  const day = today.getDay(); // 0 = Sunday
  
  // Calculate Monday of current/next week
  let weekStart = new Date(today);
  if (day === 0) {
    // Today is Sunday, so "current week" is Monday (tomorrow) to next Sunday
    weekStart.setDate(today.getDate() + 1);
  } else if (day === 1) {
    // Today is Monday, this is already the week start
    // weekStart stays as today
  } else {
    // Other weekday - go back to Monday of this week
    weekStart.setDate(today.getDate() - (day - 1));
  }
  
  // Apply the offset (each week is 7 days)
  weekStart.setDate(weekStart.getDate() + weekOffset * 7);
  
  // Calculate the Sunday of this week
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekStart.getDate() + 6);
  
  return { start: weekStart, end: weekEnd };
}

/**
 * Check if an event date falls within a specific week (offset-based) in EST.
 */
export function isWithinWeekEST(dateString: string, weekOffset: number = 0) {
  const eventDateInEST = parseEventDateInEST(dateString);
  if (!eventDateInEST) return false;
  const { start, end } = getWeekRangeEST(weekOffset);
  return eventDateInEST >= start && eventDateInEST <= end;
}

function startOfLocalDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function parseEmergencyContact(value: string | null) {
  const raw = (value ?? '').trim();
  if (!raw) return { name: '', relationship: '', phone: '' };
  const parts = raw.split('|').map((part) => part.trim());
  if (parts.length >= 3) {
    return {
      name: parts[0].replace(/^Name:\s*/i, '').trim(),
      relationship: parts[1].replace(/^Relationship:\s*/i, '').trim(),
      phone: parts[2].replace(/^Phone:\s*/i, '').trim(),
    };
  }
  return { name: raw, relationship: '', phone: '' };
}

export function formatEmergencyContact(name: string, relationship: string, phone: string) {
  const n = name.trim(), r = relationship.trim(), p = phone.trim();
  if (!n && !r && !p) return '';
  return `Name: ${n} | Relationship: ${r} | Phone: ${p}`;
}

export function toProfileForm(profile: AdminProfile): AdminProfileForm {
  const emergency = parseEmergencyContact(profile.emergencyContact);
  return {
    firstName: profile.firstName || '',
    lastName: profile.lastName || '',
    preferredName: profile.preferredName || '',
    email: profile.email || '',
    phoneNumber: profile.phoneNumber || '',
    dob: profile.dob ? profile.dob.slice(0, 10) : '',
    dietaryRestrictions: profile.dietaryRestrictions || '',
    emergencyContactName: emergency.name,
    emergencyContactRelationship: emergency.relationship,
    emergencyContactPhone: emergency.phone,
    mediaConsent: Boolean(profile.mediaConsent),
    program: profile.program || '',
    year: profile.year || '',
    studentNumber: profile.studentNumber || '',
    pronouns: profile.pronouns || '',
  };
}

export function validateProfileForm(form: AdminProfileForm): FieldErrors {
  const errors: FieldErrors = {};

  if (!form.firstName.trim()) errors.firstName = 'First name is required.';
  else if (!NAME_REGEX.test(form.firstName.trim())) errors.firstName = 'Letters, spaces, apostrophes, and hyphens only.';

  if (!form.lastName.trim()) errors.lastName = 'Last name is required.';
  else if (!NAME_REGEX.test(form.lastName.trim())) errors.lastName = 'Letters, spaces, apostrophes, and hyphens only.';

  if (form.preferredName.trim() && !NAME_REGEX.test(form.preferredName.trim()))
    errors.preferredName = 'Letters, spaces, apostrophes, and hyphens only.';

  if (!form.email.trim()) errors.email = 'Email is required.';
  else if (!EMAIL_REGEX.test(form.email.trim())) errors.email = 'Enter a valid email address.';

  const phone = form.phoneNumber.trim();
  if (phone && (!PHONE_ALLOWED_REGEX.test(phone) || phone.replace(/\D/g, '').length < 10))
    errors.phoneNumber = 'Enter a valid phone number.';

  if (form.dob) {
    const d = new Date(form.dob);
    if (Number.isNaN(d.getTime())) errors.dob = 'Enter a valid date of birth.';
    else if (d > new Date()) errors.dob = 'Date of birth cannot be in the future.';
  }

  if (!VALID_PROGRAMS.has(form.program)) errors.program = 'Select a valid program.';
  if (!VALID_YEARS.has(form.year)) errors.year = 'Select a valid year.';

  if (form.studentNumber.trim() && !STUDENT_NUMBER_REGEX.test(form.studentNumber.trim()))
    errors.studentNumber = 'Student number must contain digits only.';

  if (!VALID_PRONOUNS.has(form.pronouns)) errors.pronouns = 'Select a valid pronoun option.';

  if (form.dietaryRestrictions.length > 200) errors.dietaryRestrictions = 'Too long.';

  const en = form.emergencyContactName.trim();
  const er = form.emergencyContactRelationship.trim();
  const ep = form.emergencyContactPhone.trim();
  if (en || er || ep) {
    if (!en) errors.emergencyContactName = 'Emergency contact name is required.';
    else if (!NAME_REGEX.test(en)) errors.emergencyContactName = 'Emergency contact name is invalid.';
    if (!er) errors.emergencyContactRelationship = 'Relationship is required.';
    else if (!RELATIONSHIP_REGEX.test(er)) errors.emergencyContactRelationship = 'Relationship contains invalid characters.';
    if (!ep) errors.emergencyContactPhone = 'Emergency contact phone is required.';
    else if (!PHONE_ALLOWED_REGEX.test(ep) || ep.replace(/\D/g, '').length < 10)
      errors.emergencyContactPhone = 'Enter a valid emergency contact phone number.';
  }

  return errors;
}
