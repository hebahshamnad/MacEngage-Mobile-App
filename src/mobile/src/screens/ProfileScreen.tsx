import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { apiFetch } from '../constants/api';
import { Colors } from '../constants/theme';
import { useAuth } from '../contexts/AuthContext';
import { formatDateEST } from '../lib/dateUtils';

type UserProfile = {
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

type UserProfileForm = {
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

type FieldErrors = Partial<Record<keyof UserProfileForm, string>>;
type SaveToast = { type: 'success' | 'error'; message: string } | null;
type SelectOption = { label: string; value: string };

const NAME_REGEX = /^[A-Za-z]+(?:[ '-][A-Za-z]+)*$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const STUDENT_NUMBER_REGEX = /^\d+$/;
const PHONE_ALLOWED_REGEX = /^[0-9+()\-\s]{7,20}$/;
const RELATIONSHIP_REGEX = /^[A-Za-z]+(?:[ '&/\-][A-Za-z]+)*$/;

const PROGRAM_OPTIONS: SelectOption[] = [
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

const YEAR_OPTIONS: SelectOption[] = [
  { label: 'Select year', value: '' },
  { label: '1st Year', value: '1' },
  { label: '2nd Year', value: '2' },
  { label: '3rd Year', value: '3' },
  { label: '4th Year', value: '4' },
  { label: '5th Year+', value: '5+' },
  { label: 'Masters', value: 'Masters' },
  { label: 'PhD', value: 'PhD' },
];

const PRONOUN_OPTIONS: SelectOption[] = [
  { label: 'Select pronouns', value: '' },
  { label: 'She / Her', value: 'She/Her' },
  { label: 'He / Him', value: 'He/Him' },
  { label: 'They / Them', value: 'They/Them' },
  { label: 'Prefer not to say', value: 'Prefer not to say' },
  { label: 'Other', value: 'Other' },
];

const DIETARY_OPTIONS: SelectOption[] = [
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

const VALID_YEARS = new Set(YEAR_OPTIONS.map((o) => o.value));
const VALID_PRONOUNS = new Set(PRONOUN_OPTIONS.map((o) => o.value));
const VALID_PROGRAMS = new Set(PROGRAM_OPTIONS.map((o) => o.value));
const VALID_DIETARY = new Set(DIETARY_OPTIONS.map((o) => o.value));
const DIETARY_MULTI_OPTIONS = DIETARY_OPTIONS.filter((o) => o.value);

function parseEmergencyContact(value: string | null) {
  const raw = (value ?? '').trim();
  if (!raw) return { name: '', relationship: '', phone: '' };
  const parts = raw.split('|').map((p) => p.trim());
  if (parts.length >= 3) {
    return {
      name: parts[0].replace(/^Name:\s*/i, '').trim(),
      relationship: parts[1].replace(/^Relationship:\s*/i, '').trim(),
      phone: parts[2].replace(/^Phone:\s*/i, '').trim(),
    };
  }
  return { name: raw, relationship: '', phone: '' };
}

function formatEmergencyContact(name: string, relationship: string, phone: string) {
  const n = name.trim(), r = relationship.trim(), p = phone.trim();
  if (!n && !r && !p) return '';
  return `Name: ${n} | Relationship: ${r} | Phone: ${p}`;
}

function parseDietarySelections(value: string) {
  return value.split(',').map((i) => i.trim()).filter(Boolean);
}

function formatDietarySelections(values: string[]) {
  return values.join(', ');
}

function validateProfileForm(form: UserProfileForm): FieldErrors {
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
    errors.studentNumber = 'Digits only.';

  if (!VALID_PRONOUNS.has(form.pronouns)) errors.pronouns = 'Select a valid option.';

  // const ds = parseDietarySelections(form.dietaryRestrictions);
  // if (ds.some((s) => !VALID_DIETARY.has(s))) errors.dietaryRestrictions = 'Select a valid dietary option.';
  // if (ds.includes('None') && ds.length > 1) errors.dietaryRestrictions = '"None" cannot be combined with other options.';
// Optional: basic length check
if (form.dietaryRestrictions.length > 200) {
  errors.dietaryRestrictions = 'Too long.';
}
  const en = form.emergencyContactName.trim();
  const er = form.emergencyContactRelationship.trim();
  const ep = form.emergencyContactPhone.trim();
  if (en || er || ep) {
    if (!en) errors.emergencyContactName = 'Name is required.';
    else if (!NAME_REGEX.test(en)) errors.emergencyContactName = 'Invalid name.';
    if (!er) errors.emergencyContactRelationship = 'Relationship is required.';
    else if (!RELATIONSHIP_REGEX.test(er)) errors.emergencyContactRelationship = 'Invalid relationship.';
    if (!ep) errors.emergencyContactPhone = 'Phone is required.';
    else if (!PHONE_ALLOWED_REGEX.test(ep) || ep.replace(/\D/g, '').length < 10)
      errors.emergencyContactPhone = 'Enter a valid phone number.';
  }

  return errors;
}

function toProfileForm(profile: UserProfile): UserProfileForm {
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

export default function ProfileScreen() {
  const { logout, forceLogout } = useAuth();
  const insets = useSafeAreaInsets();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileForm, setProfileForm] = useState<UserProfileForm | null>(null);
  const [profileErrors, setProfileErrors] = useState<FieldErrors>({});
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saveToast, setSaveToast] = useState<SaveToast>(null);

  const loadProfile = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch('/api/profile');
      if (res.status === 401) { await forceLogout(); return; }
      if (!res.ok) throw new Error('Failed to load profile');
      const data = (await res.json()) as UserProfile;
      setProfile(data);
      setProfileForm(toProfileForm(data));
      setProfileErrors({});
    } catch {
      setError('Could not load profile. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadProfile(); }, []);

  useEffect(() => {
    if (!saveToast) return;
    const t = setTimeout(() => setSaveToast(null), 2600);
    return () => clearTimeout(t);
  }, [saveToast]);

  const handleProfileField = (field: keyof UserProfileForm, value: string | boolean) => {
    setProfileForm((prev) => {
      if (!prev) return prev;
      const next = { ...prev, [field]: value } as UserProfileForm;
      if (isEditingProfile) {
        const nextErrors = validateProfileForm(next);
        setProfileErrors((pe) => ({ ...pe, [field]: nextErrors[field] }));
      }
      return next;
    });
  };

  const handleSaveProfile = async () => {
    if (!profile || !profileForm) return;
    const errors = validateProfileForm(profileForm);
    if (Object.keys(errors).length > 0) {
      setProfileErrors(errors);
      setSaveToast({ type: 'error', message: 'Fix the errors below before saving.' });
      return;
    }
    setIsSavingProfile(true);
    setError(null);
    setProfileErrors({});
    try {
      const response = await apiFetch('/api/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          firstName: profileForm.firstName.trim(),
          lastName: profileForm.lastName.trim(),
          preferredName: profileForm.preferredName.trim() || null,
          email: profileForm.email,
          phoneNumber: profileForm.phoneNumber.trim() || null,
          dob: profileForm.dob.trim() || null,
          dietaryRestrictions: profileForm.dietaryRestrictions.trim() || null,
          emergencyContact: formatEmergencyContact(profileForm.emergencyContactName, profileForm.emergencyContactRelationship, profileForm.emergencyContactPhone),
          mediaConsent: profileForm.mediaConsent,
          program: profileForm.program.trim() || null,
          year: profileForm.year.trim() || null,
          studentNumber: profileForm.studentNumber.trim() || null,
          pronouns: profileForm.pronouns.trim() || null,
        }),
      });
      if (response.status === 401) { await forceLogout(); return; }
      if (!response.ok) throw new Error('Failed to save');
      const updated = (await response.json()) as UserProfile;
      setProfile(updated);
      setProfileForm(toProfileForm(updated));
      setProfileErrors({});
      setIsEditingProfile(false);
      setSaveToast({ type: 'success', message: 'Profile saved successfully.' });
    } catch {
      setSaveToast({ type: 'error', message: 'Failed to save changes. Try again.' });
    } finally {
      setIsSavingProfile(false);
    }
  };

  const profileCompletion = useMemo(() => {
    if (!profileForm) return { completedCount: 0, total: 14, percent: 0 };
    const checks = [
      profileForm.firstName, profileForm.lastName, profileForm.email,
      profileForm.phoneNumber, profileForm.program, profileForm.year,
      profileForm.studentNumber, profileForm.dob,
      profileForm.emergencyContactName, profileForm.emergencyContactRelationship,
      profileForm.emergencyContactPhone, profileForm.dietaryRestrictions,
      profileForm.pronouns, profileForm.mediaConsent ? 'yes' : '',
    ];
    const completedCount = checks.filter((v) => v.trim().length > 0).length;
    return { completedCount, total: checks.length, percent: Math.round((completedCount / checks.length) * 100) };
  }, [profileForm]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={Colors.maroonPrimary} />
      </View>
    );
  }

  if (!profileForm) {
    return (
      <View style={styles.center}>
        <View style={styles.errorCard}>
          <Ionicons name="alert-circle-outline" size={36} color={Colors.maroonPrimary} style={{ marginBottom: 12 }} />
          <Text style={styles.errorText}>{error || 'Could not load profile.'}</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={loadProfile}>
            <Text style={styles.retryBtnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const displayName = profileForm.preferredName || profileForm.firstName || 'User';
  const initials = `${profileForm.firstName?.[0] || ''}${profileForm.lastName?.[0] || ''}`.toUpperCase();

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* ── Hero header card — matches MyEvents heroCard ── */}
        <View style={styles.heroCard}>
          <View style={styles.heroTop}>
            <View style={styles.heroLeft}>
              {/* <View style={styles.avatarCircle}>
                <Text style={styles.avatarText}>{initials || '?'}</Text>
              </View> */}
              <View style={styles.heroTextBlock}>
                <Text style={styles.heroTitle}>{displayName}</Text>
                <Text style={styles.heroSubtitle} numberOfLines={1}>{profileForm.email}</Text>
              </View>
            </View>
            {/* Completion badge */}
            {/* <View style={[
              styles.completionBadge,
              profileCompletion.percent === 100 && styles.completionBadgeComplete,
            ]}>
              <Text style={[
                styles.completionBadgeText,
                profileCompletion.percent === 100 && styles.completionBadgeTextComplete,
              ]}>
                {profileCompletion.percent}%
              </Text>
            </View> */}
          </View>

          {/* Completion bar */}
          <View style={styles.completionBarBg}>
            <View style={[styles.completionBarFill, { width: `${profileCompletion.percent}%` as any }]} />
          </View>
          <Text style={styles.completionHint}>
            {profileCompletion.completedCount} of {profileCompletion.total} fields complete
          </Text>
        </View>

        {/* ── Toast ── */}
        {saveToast && (
          <View style={saveToast.type === 'success' ? styles.successBox : styles.errorBox}>
            <Ionicons
              name={saveToast.type === 'success' ? 'checkmark-circle-outline' : 'alert-circle-outline'}
              size={16}
              color={saveToast.type === 'success' ? '#166534' : '#b91c1c'}
            />
            <Text style={saveToast.type === 'success' ? styles.successText : styles.toastErrorText}>
              {saveToast.message}
            </Text>
          </View>
        )}

        {/* ── Edit / Save action row ── */}
        <View style={styles.actionRow}>
          {isEditingProfile ? (
            <>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => {
                  if (profile) setProfileForm(toProfileForm(profile));
                  setProfileErrors({});
                  setIsEditingProfile(false);
                }}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.saveBtn, isSavingProfile && styles.disabledBtn]}
                onPress={handleSaveProfile}
                disabled={isSavingProfile}
                activeOpacity={0.75}
              >
                <Ionicons name="checkmark" size={15} color={Colors.white} />
                <Text style={styles.saveBtnText}>{isSavingProfile ? 'Saving…' : 'Save Changes'}</Text>
              </TouchableOpacity>
            </>
          ) : (
            <TouchableOpacity
              style={styles.editBtn}
              onPress={() => setIsEditingProfile(true)}
              activeOpacity={0.75}
            >
              <Ionicons name="pencil-outline" size={14} color={Colors.white} />
              <Text style={styles.editBtnText}>Edit Profile</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* ── Personal Information ── */}
        <SectionHeader label="Personal Information" icon="person-outline" />
        <View style={styles.sectionCard}>
          <Field label="First Name" value={profileForm.firstName} editable={isEditingProfile} error={profileErrors.firstName} onChangeText={(v) => handleProfileField('firstName', v)} />
          <Field label="Last Name" value={profileForm.lastName} editable={isEditingProfile} error={profileErrors.lastName} onChangeText={(v) => handleProfileField('lastName', v)} />
          <Field label="Preferred Name" value={profileForm.preferredName} editable={isEditingProfile} error={profileErrors.preferredName} placeholder="Optional" onChangeText={(v) => handleProfileField('preferredName', v)} />
          <SelectField label="Pronouns" value={profileForm.pronouns} editable={isEditingProfile} error={profileErrors.pronouns} options={PRONOUN_OPTIONS} onChange={(v) => handleProfileField('pronouns', v)} isLast />
        </View>

        {/* ── Contact ── */}
        <SectionHeader label="Contact" icon="call-outline" />
        <View style={styles.sectionCard}>
          <Field label="Email" value={profileForm.email} editable={false} error={profileErrors.email} helperText="Login email — cannot be changed here." />
          <Field label="Phone Number" value={profileForm.phoneNumber} editable={isEditingProfile} error={profileErrors.phoneNumber} placeholder="+1 (xxx) xxx-xxxx" onChangeText={(v) => handleProfileField('phoneNumber', v)} isLast />
        </View>

        {/* ── Academic Details ── */}
        <SectionHeader label="Academic Details" icon="school-outline" />
        <View style={styles.sectionCard}>
          <SelectField label="Program" value={profileForm.program} editable={isEditingProfile} error={profileErrors.program} options={PROGRAM_OPTIONS} onChange={(v) => handleProfileField('program', v)} />
          <SelectField label="Year" value={profileForm.year} editable={isEditingProfile} error={profileErrors.year} options={YEAR_OPTIONS} onChange={(v) => handleProfileField('year', v)} />
          <Field label="Student Number" value={profileForm.studentNumber} editable={isEditingProfile} error={profileErrors.studentNumber} placeholder="e.g. 20001234" onChangeText={(v) => handleProfileField('studentNumber', v)} />
          <Field label="Date of Birth" value={profileForm.dob} editable={isEditingProfile} placeholder="YYYY-MM-DD" error={profileErrors.dob} onChangeText={(v) => handleProfileField('dob', v)} isLast />
        </View>

        {/* ── Safety & Preferences ── */}
        <SectionHeader label="Safety & Preferences" icon="shield-checkmark-outline" />
        <View style={styles.sectionCard}>
          <Field label="Emergency Contact Name" value={profileForm.emergencyContactName} editable={isEditingProfile} error={profileErrors.emergencyContactName} placeholder="Full name" onChangeText={(v) => handleProfileField('emergencyContactName', v)} />
          <Field label="Relationship" value={profileForm.emergencyContactRelationship} editable={isEditingProfile} error={profileErrors.emergencyContactRelationship} placeholder="e.g. Parent, Sibling" onChangeText={(v) => handleProfileField('emergencyContactRelationship', v)} />
          <Field label="Emergency Phone" value={profileForm.emergencyContactPhone} editable={isEditingProfile} error={profileErrors.emergencyContactPhone} placeholder="+1 (xxx) xxx-xxxx" onChangeText={(v) => handleProfileField('emergencyContactPhone', v)} />
<Field
  label="Dietary Restrictions"
  value={profileForm.dietaryRestrictions}
  editable={isEditingProfile}
  error={profileErrors.dietaryRestrictions}
  placeholder="e.g. Vegan, Nut allergy"
  onChangeText={(v) => handleProfileField('dietaryRestrictions', v)}
/>         
 {/* Media consent row */}
          <View style={styles.switchRow}>
            <View style={styles.switchLabelBlock}>
              <Text style={styles.fieldLabel}>Media Consent</Text>
              <Text style={styles.fieldHelper}>Allow photos/videos at events</Text>
            </View>
            <View style={styles.switchRight}>
              <View style={[styles.consentBadge, profileForm.mediaConsent && styles.consentBadgeOn]}>
                <Text style={[styles.consentBadgeText, profileForm.mediaConsent && styles.consentBadgeTextOn]}>
                  {profileForm.mediaConsent ? 'Given' : 'Not given'}
                </Text>
              </View>
              <Switch
                value={profileForm.mediaConsent}
                onValueChange={(v) => handleProfileField('mediaConsent', v)}
                disabled={!isEditingProfile}
                trackColor={{ true: Colors.maroonPrimary, false: '#e2d4da' }}
                thumbColor={Colors.white}
              />
            </View>
          </View>
        </View>

        {/* ── Last updated ── */}
        {profile?.updatedAt && (
          <Text style={styles.lastUpdated}>
            Last updated {formatDateEST(profile.updatedAt, { day: 'numeric', month: 'short', year: 'numeric' })}
          </Text>
        )}
      </ScrollView>
    </View>
  );
}

// ─── Sub-components ───────────────────────────────────────────────

function SectionHeader({ label, icon }: { label: string; icon?: string }) {
  return (
    <View style={styles.sectionHeaderRow}>
      {icon && (
        <Ionicons name={icon as any} size={13} color={Colors.maroonMid} style={{ marginRight: 5 }} />
      )}
      <Text style={styles.sectionHeaderText}>{label}</Text>
    </View>
  );
}

function Field({
  label, value, editable, placeholder, error, helperText, isLast, onChangeText,
}: {
  label: string; value: string; editable: boolean; placeholder?: string;
  error?: string; helperText?: string; isLast?: boolean; onChangeText?: (v: string) => void;
}) {
  return (
    <View style={[styles.fieldWrap, isLast && styles.fieldWrapLast]}>
      <Text style={styles.fieldLabel}>{label}</Text>
      {editable ? (
        <TextInput
          value={value}
          editable
          placeholder={placeholder}
          placeholderTextColor={Colors.borderPinkMid}
          onChangeText={onChangeText}
          style={[styles.fieldInput, !!error && styles.fieldInputError]}
        />
      ) : (
        <Text style={[styles.fieldValue, !value && styles.fieldValueEmpty]}>
          {value || (placeholder ? placeholder : '—')}
        </Text>
      )}
      {helperText ? <Text style={styles.fieldHelper}>{helperText}</Text> : null}
      {error ? <Text style={styles.fieldError}>{error}</Text> : null}
    </View>
  );
}

function SelectField({
  label, value, editable, error, helperText, options, isLast, onChange,
}: {
  label: string; value: string; editable: boolean; error?: string;
  helperText?: string; options: SelectOption[]; isLast?: boolean; onChange: (v: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const selectedLabel = options.find((o) => o.value === value)?.label || options[0]?.label || '';

  return (
    <View style={[styles.fieldWrap, isLast && styles.fieldWrapLast]}>
      <Text style={styles.fieldLabel}>{label}</Text>
      {editable ? (
        <TouchableOpacity
          onPress={() => setOpen(true)}
          style={[styles.fieldInput, styles.selectRow, !!error && styles.fieldInputError]}
        >
          <Text style={[styles.selectValue, !value && styles.selectPlaceholder]} numberOfLines={1}>
            {selectedLabel}
          </Text>
          <Ionicons name="chevron-down" size={15} color={Colors.maroonMid} />
        </TouchableOpacity>
      ) : (
        <Text style={[styles.fieldValue, !value && styles.fieldValueEmpty]}>
          {value ? selectedLabel : '—'}
        </Text>
      )}
      {helperText ? <Text style={styles.fieldHelper}>{helperText}</Text> : null}
      {error ? <Text style={styles.fieldError}>{error}</Text> : null}

      <Modal transparent animationType="slide" visible={open} onRequestClose={() => setOpen(false)}>
        <TouchableOpacity activeOpacity={1} style={styles.modalOverlay} onPress={() => setOpen(false)}>
          <View style={styles.modalSheet}>
            <View style={styles.sheetHandle} />
            <Text style={styles.modalTitle}>{label}</Text>
            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 340 }}>
              {options.map((option) => {
                const selected = option.value === value;
                return (
                  <TouchableOpacity
                    key={option.value || 'empty'}
                    style={[styles.modalOption, selected && styles.modalOptionSelected]}
                    onPress={() => { onChange(option.value); setOpen(false); }}
                  >
                    <Text style={[styles.modalOptionText, selected && styles.modalOptionTextSelected]}>
                      {option.label}
                    </Text>
                    {selected && <Ionicons name="checkmark" size={16} color={Colors.maroonPrimary} />}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

function MultiSelectField({
  label, value, editable, error, options, onChange,
}: {
  label: string; value: string; editable: boolean; error?: string;
  options: SelectOption[]; onChange: (v: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const selectedValues = parseDietarySelections(value);
  const displayText = selectedValues.length ? selectedValues.join(', ') : '—';

  const toggleValue = (opt: string) => {
    const current = parseDietarySelections(value);
    let next: string[];
    if (opt === 'None') next = current.includes('None') ? [] : ['None'];
    else if (current.includes(opt)) next = current.filter((i) => i !== opt);
    else next = [...current.filter((i) => i !== 'None'), opt];
    onChange(formatDietarySelections(next));
  };

  return (
    <View style={styles.fieldWrap}>
      <Text style={styles.fieldLabel}>{label}</Text>
      {editable ? (
        <TouchableOpacity
          onPress={() => setOpen(true)}
          style={[styles.fieldInput, styles.selectRow, !!error && styles.fieldInputError]}
        >
          <Text style={[styles.selectValue, !selectedValues.length && styles.selectPlaceholder]} numberOfLines={2}>
            {selectedValues.length ? selectedValues.join(', ') : 'Select…'}
          </Text>
          <Ionicons name="chevron-down" size={15} color={Colors.maroonMid} />
        </TouchableOpacity>
      ) : (
        <Text style={[styles.fieldValue, !selectedValues.length && styles.fieldValueEmpty]}>
          {displayText}
        </Text>
      )}
      {error ? <Text style={styles.fieldError}>{error}</Text> : null}

      <Modal transparent animationType="slide" visible={open} onRequestClose={() => setOpen(false)}>
        <TouchableOpacity activeOpacity={1} style={styles.modalOverlay} onPress={() => setOpen(false)}>
          <View style={styles.modalSheet}>
            <View style={styles.sheetHandle} />
            <Text style={styles.modalTitle}>{label}</Text>
            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 340 }}>
              {options.map((option) => {
                const selected = selectedValues.includes(option.value);
                return (
                  <TouchableOpacity
                    key={option.value}
                    style={[styles.modalOption, styles.multiOptionRow, selected && styles.modalOptionSelected]}
                    onPress={() => toggleValue(option.value)}
                  >
                    <Text style={[styles.modalOptionText, selected && styles.modalOptionTextSelected]}>
                      {option.label}
                    </Text>
                    <Ionicons
                      name={selected ? 'checkmark-circle' : 'ellipse-outline'}
                      size={20}
                      color={selected ? Colors.maroonPrimary : Colors.borderPinkMid}
                    />
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
            <TouchableOpacity style={styles.saveBtn} onPress={() => setOpen(false)}>
              <Text style={styles.saveBtnText}>Done</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

// ─── Styles ──────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.lightPinkBg,
  },
  scroll: { flex: 1 },
  content: {
    padding: 16,
    paddingTop: 20,
    paddingBottom: 32,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.lightPinkBg,
    padding: 24,
  },

  // ── Error ──
  errorCard: {
    backgroundColor: Colors.white,
    borderRadius: 20,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.borderPink,
    width: '100%',
    ...Platform.select({
      ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.07, shadowRadius: 10 },
      android: { elevation: 3 },
    }),
  },
  errorText: {
    color: Colors.maroonPrimary,
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 18,
    lineHeight: 20,
  },
  retryBtn: {
    backgroundColor: Colors.maroonPrimary,
    borderRadius: 12,
    paddingHorizontal: 28,
    paddingVertical: 11,
  },
  retryBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },

  // ── Hero card — maroon, matches MyEvents ──
  heroCard: {
    backgroundColor: Colors.maroonPrimary,
    borderRadius: 24,
    padding: 20,
    marginBottom: 14,
    ...Platform.select({
      ios: {
        shadowColor: Colors.maroonPrimary,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 12,
      },
      android: { elevation: 6 },
    }),
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  heroLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  avatarCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  avatarText: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '800',
  },
  heroTextBlock: {
    flex: 1,
    gap: 2,
  },
  heroTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#fff',
  },
  heroSubtitle: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.65)',
    fontWeight: '500',
  },
  completionBadge: {
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    flexShrink: 0,
  },
  completionBadgeComplete: {
    backgroundColor: 'rgba(255,255,255,0.25)',
    borderColor: 'rgba(255,255,255,0.5)',
  },
  completionBadgeText: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 12,
    fontWeight: '800',
  },
  completionBadgeTextComplete: {
    color: '#fff',
  },
  completionBarBg: {
    height: 5,
    borderRadius: 99,
    backgroundColor: 'rgba(255,255,255,0.2)',
    overflow: 'hidden',
    marginBottom: 6,
  },
  completionBarFill: {
    height: '100%',
    borderRadius: 99,
    backgroundColor: 'rgba(255,255,255,0.75)',
  },
  completionHint: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.55)',
    fontWeight: '500',
  },

  // ── Toasts ──
  successBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#86efac',
    backgroundColor: '#f0fdf4',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    marginBottom: 4,
  },
  successText: { color: '#166534', fontSize: 13, fontWeight: '600', flex: 1 },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#fca5a5',
    backgroundColor: '#fef2f2',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    marginBottom: 4,
  },
  toastErrorText: { color: '#b91c1c', fontSize: 13, fontWeight: '600', flex: 1 },

  // ── Action row ──
  actionRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 4,
  },
  editBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: Colors.maroonPrimary,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 18,
  },
  editBtnText: { color: Colors.white, fontWeight: '700', fontSize: 14 },
  saveBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: Colors.maroonPrimary,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 18,
  },
  saveBtnText: { color: Colors.white, fontWeight: '700', fontSize: 14 },
  cancelBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.white,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderWidth: 1,
    borderColor: Colors.borderPinkMid,
  },
  cancelBtnText: { color: Colors.maroonPrimary, fontWeight: '600', fontSize: 14 },
  disabledBtn: { opacity: 0.6 },

  // ── Section headers ──
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 14,
    marginBottom: 6,
    marginLeft: 4,
  },
  sectionHeaderText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.maroonMid,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },

  // ── Section cards — matches MyEvents eventCard ──
  sectionCard: {
    backgroundColor: Colors.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Colors.borderPinkMid,
    overflow: 'hidden',
    ...Platform.select({
      ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 6 },
      android: { elevation: 2 },
    }),
  },

  // ── Fields ──
  fieldWrap: {
    paddingHorizontal: 14,
    paddingTop: 11,
    paddingBottom: 11,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderPink,
    gap: 4,
  },
  fieldWrapLast: {
    borderBottomWidth: 0,
  },
  fieldLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.maroonMid,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  // Read-only value display (no border, clean look)
  fieldValue: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.maroonPrimary,
    paddingVertical: 2,
  },
  fieldValueEmpty: {
    color: Colors.borderPinkMid,
    fontWeight: '400',
    fontStyle: 'italic',
  },
  // Editable input (bordered)
  fieldInput: {
    fontSize: 14,
    fontWeight: '500',
    color: Colors.maroonPrimary,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.borderPinkMid,
    backgroundColor: Colors.lightPinkBg,
    marginTop: 2,
  },
  fieldInputError: {
    borderColor: '#ef4444',
    backgroundColor: '#fff5f5',
  },
  fieldHelper: {
    fontSize: 11,
    color: Colors.maroonMid,
    lineHeight: 15,
  },
  fieldError: {
    fontSize: 11,
    color: '#b91c1c',
    fontWeight: '600',
  },
  selectRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 40,
  },
  selectValue: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
    color: Colors.maroonPrimary,
  },
  selectPlaceholder: {
    color: Colors.borderPinkMid,
    fontWeight: '400',
  },

  // ── Switch row ──
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
  },
  switchLabelBlock: { flex: 1, gap: 2 },
  switchRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  consentBadge: {
    backgroundColor: '#f5f5f5',
    borderWidth: 1,
    borderColor: '#e5e5e5',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  consentBadgeOn: {
    backgroundColor: Colors.lightPinkBg,
    borderColor: 'rgba(122,0,60,0.2)',
  },
  consentBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#9ca3af',
  },
  consentBadgeTextOn: {
    color: Colors.maroonPrimary,
  },

  // ── Modal sheet ──
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: Colors.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 16,
    paddingBottom: 32,
    borderWidth: 1,
    borderColor: Colors.borderPink,
    gap: 10,
  },
  sheetHandle: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: 99,
    backgroundColor: Colors.borderPinkMid,
    marginBottom: 4,
  },
  modalTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.maroonPrimary,
  },
  modalOption: {
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 4,
  },
  modalOptionSelected: {
    backgroundColor: Colors.lightPinkBg,
  },
  modalOptionText: {
    color: Colors.maroonPrimary,
    fontSize: 14,
    fontWeight: '500',
  },
  modalOptionTextSelected: {
    fontWeight: '700',
  },
  multiOptionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  lastUpdated: {
    fontSize: 11,
    color: Colors.maroonMid,
    textAlign: 'center',
    marginTop: 8,
  },
});