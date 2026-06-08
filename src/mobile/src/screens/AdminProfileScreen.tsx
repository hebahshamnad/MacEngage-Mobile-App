import React, { useMemo, useState } from 'react';
import {
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../constants/theme';
import { apiFetchAdmin } from '../constants/api';
import { useAuth } from '../contexts/AuthContext';
import { formatDateEST } from '../lib/dateUtils';
import {
  SectionHeader,
  Field,
  SelectField,
  ConsentSwitchRow,
  Toast,
  // SectionCard,               // ← we'll define local style instead to match EventManager
  ProfileActionRow,
} from './AdminSharedComponents';
import {
  AdminProfile,
  AdminProfileForm,
  FieldErrors,
  SaveToast,
  PRONOUN_OPTIONS,
  PROGRAM_OPTIONS,
  YEAR_OPTIONS,
  toProfileForm,
  validateProfileForm,
  formatEmergencyContact,
} from './adminTypes';

type Props = {
  profile: AdminProfile | null;
  onProfileUpdated: (updated: AdminProfile) => void;
};

export default function AdminProfileTab({ profile, onProfileUpdated }: Props) {
  const { forceLogout } = useAuth();

  const [profileForm, setProfileForm] = useState<AdminProfileForm | null>(
    profile ? toProfileForm(profile) : null,
  );
  const [profileErrors, setProfileErrors] = useState<FieldErrors>({});
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveToast, setSaveToast] = useState<SaveToast>(null);

  React.useEffect(() => {
    if (profile && !isEditing) {
      setProfileForm(toProfileForm(profile));
    }
  }, [profile, isEditing]);

  React.useEffect(() => {
    if (!saveToast) return;
    const t = setTimeout(() => setSaveToast(null), 2600);
    return () => clearTimeout(t);
  }, [saveToast]);

  const handleField = (field: keyof AdminProfileForm, value: string | boolean) => {
    setProfileForm((prev) => {
      if (!prev) return prev;
      const next = { ...prev, [field]: value } as AdminProfileForm;
      if (isEditing) {
        const errs = validateProfileForm(next);
        setProfileErrors((pe) => ({ ...pe, [field]: errs[field] }));
      }
      return next;
    });
  };

  const handleSave = async () => {
    if (!profile || !profileForm || !profile.id) return;
    const errors = validateProfileForm(profileForm);
    if (Object.keys(errors).length > 0) {
      setProfileErrors(errors);
      setSaveToast({ type: 'error', message: 'Fix the errors below before saving.' });
      return;
    }
    setIsSaving(true);
    setProfileErrors({});
    try {
      const res = await apiFetchAdmin(`/api/auth/users/${profile.id}`, {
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
          emergencyContact: formatEmergencyContact(
            profileForm.emergencyContactName,
            profileForm.emergencyContactRelationship,
            profileForm.emergencyContactPhone,
          ),
          mediaConsent: profileForm.mediaConsent,
          program: profileForm.program.trim() || null,
          year: profileForm.year.trim() || null,
          studentNumber: profileForm.studentNumber.trim() || null,
          pronouns: profileForm.pronouns.trim() || null,
        }),
      });
      if (res.status === 401) { await forceLogout(); return; }
      if (!res.ok) throw new Error();
      const updated = (await res.json()) as AdminProfile;
      onProfileUpdated(updated);
      setProfileForm(toProfileForm(updated));
      setProfileErrors({});
      setIsEditing(false);
      setSaveToast({ type: 'success', message: 'Profile saved successfully.' });
    } catch {
      setSaveToast({ type: 'error', message: 'Failed to save profile changes.' });
    } finally {
      setIsSaving(false);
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
    const completedCount = checks.filter((v) => (typeof v === 'string' ? v.trim().length > 0 : !!v)).length;
    return { completedCount, total: checks.length, percent: Math.round((completedCount / checks.length) * 100) };
  }, [profileForm]);

  if (!profileForm) {
    return (
      <View style={styles.center}>
        <View style={styles.emptyCard}>
          <Ionicons name="information-circle-outline" size={24} color={Colors.maroonMid} />
          <Text style={styles.emptyTitle}>Profile not available</Text>
          <Text style={styles.emptyBody}>User data could not be loaded at this time.</Text>
        </View>
      </View>
    );
  }

  const displayName = profileForm.preferredName || profileForm.firstName || 'Admin';

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={true}
    >
      {/* Header card — matches EventManager headerCard */}
      <View style={styles.headerCard}>
        <View style={styles.headerTop}>
          <View style={styles.headerIconBadge}>
            <Ionicons name="person-outline" size={22} color={Colors.white} />
          </View>
          <View style={styles.headerTextBlock}>
            <Text style={styles.headerEyebrow}>Admin Profile</Text>
            <Text style={styles.headerTitle}>{displayName}</Text>
          </View>
        </View>

        <View style={styles.divider} />

        <View style={styles.headerMetaRow}>
          <Ionicons name="mail-outline" size={14} color={Colors.maroonMid} />
          <Text style={styles.headerMetaText} numberOfLines={1}>
            {profileForm.email}
          </Text>
        </View>

        <View style={styles.completionRow}>
          <Text style={styles.completionLabel}>Completion • {profileCompletion.percent}%</Text>
          <View style={styles.completionBarBg}>
            <View style={[styles.completionBarFill, { width: `${profileCompletion.percent}%` }]} />
          </View>
        </View>
      </View>

      {/* Toast */}
      {saveToast && <Toast toast={saveToast} />}

      {/* Action row */}
      <ProfileActionRow
        isEditing={isEditing}
        isSaving={isSaving}
        onEdit={() => setIsEditing(true)}
        onCancel={() => {
          if (profile) setProfileForm(toProfileForm(profile));
          setProfileErrors({});
          setIsEditing(false);
        }}
        onSave={handleSave}
      />

      {/* Sections — using EventManager-style cards */}
      <SectionHeader label="Personal Information" icon="person-outline" />
      <View style={styles.sectionCard}>
        <Field label="First Name" value={profileForm.firstName} editable={isEditing} error={profileErrors.firstName} onChangeText={(v) => handleField('firstName', v)} />
        <Field label="Last Name" value={profileForm.lastName} editable={isEditing} error={profileErrors.lastName} onChangeText={(v) => handleField('lastName', v)} />
        <Field label="Preferred Name" value={profileForm.preferredName} editable={isEditing} error={profileErrors.preferredName} placeholder="Optional" onChangeText={(v) => handleField('preferredName', v)} />
        <SelectField label="Pronouns" value={profileForm.pronouns} editable={isEditing} error={profileErrors.pronouns} options={PRONOUN_OPTIONS} onChange={(v) => handleField('pronouns', v)} isLast />
      </View>

      <SectionHeader label="Contact" icon="call-outline" />
      <View style={styles.sectionCard}>
        <Field label="Email" value={profileForm.email} editable={false} helperText="Login email — cannot be changed here." />
        <Field label="Phone Number" value={profileForm.phoneNumber} editable={isEditing} error={profileErrors.phoneNumber} placeholder="+1 (xxx) xxx-xxxx" onChangeText={(v) => handleField('phoneNumber', v)} isLast />
      </View>

      <SectionHeader label="Academic Details" icon="school-outline" />
      <View style={styles.sectionCard}>
        <SelectField label="Program" value={profileForm.program} editable={isEditing} error={profileErrors.program} options={PROGRAM_OPTIONS} onChange={(v) => handleField('program', v)} />
        <SelectField label="Year" value={profileForm.year} editable={isEditing} error={profileErrors.year} options={YEAR_OPTIONS} onChange={(v) => handleField('year', v)} />
        <Field label="Student Number" value={profileForm.studentNumber} editable={isEditing} error={profileErrors.studentNumber} placeholder="e.g. 20001234" onChangeText={(v) => handleField('studentNumber', v)} />
        <Field label="Date of Birth" value={profileForm.dob} editable={isEditing} placeholder="YYYY-MM-DD" error={profileErrors.dob} onChangeText={(v) => handleField('dob', v)} isLast />
      </View>

      <SectionHeader label="Safety & Preferences" icon="shield-checkmark-outline" />
      <View style={styles.sectionCard}>
        <Field label="Emergency Contact Name" value={profileForm.emergencyContactName} editable={isEditing} error={profileErrors.emergencyContactName} placeholder="Full name" onChangeText={(v) => handleField('emergencyContactName', v)} />
        <Field label="Relationship" value={profileForm.emergencyContactRelationship} editable={isEditing} error={profileErrors.emergencyContactRelationship} placeholder="e.g. Parent, Sibling" onChangeText={(v) => handleField('emergencyContactRelationship', v)} />
        <Field label="Emergency Phone" value={profileForm.emergencyContactPhone} editable={isEditing} error={profileErrors.emergencyContactPhone} placeholder="+1 (xxx) xxx-xxxx" onChangeText={(v) => handleField('emergencyContactPhone', v)} />
        <Field label="Dietary Restrictions" value={profileForm.dietaryRestrictions} editable={isEditing} error={profileErrors.dietaryRestrictions} placeholder="e.g. Vegan, Nut allergy" onChangeText={(v) => handleField('dietaryRestrictions', v)} />
        <ConsentSwitchRow
          value={profileForm.mediaConsent}
          editable={isEditing}
          onChange={(v) => handleField('mediaConsent', v)}
        />
      </View>

      {profile?.updatedAt && (
        <Text style={styles.lastUpdated}>
          Last updated {formatDateEST(profile.updatedAt, { month: 'short', day: 'numeric', year: 'numeric' })}
        </Text>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.lightPinkBg,
  },
  content: {
    
    gap: 12,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },

  // ── Header card (matches EventManager headerCard) ──
  headerCard: {
    backgroundColor: Colors.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Colors.borderPink,
    padding: 20,
    ...Platform.select({
      ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.07, shadowRadius: 10 },
      android: { elevation: 3 },
    }),
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 14,
  },
  headerIconBadge: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: Colors.maroonPrimary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTextBlock: {
    flex: 1,
  },
  headerEyebrow: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.maroonMid,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 2,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: Colors.maroonPrimary,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.borderPink,
    marginBottom: 12,
  },
  headerMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },
  headerMetaText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.maroonMid,
  },
  completionRow: {
    marginTop: 8,
    gap: 6,
  },
  completionLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.maroonMid,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  completionBarBg: {
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.borderPinkMid,
    overflow: 'hidden',
  },
  completionBarFill: {
    height: '100%',
    backgroundColor: Colors.maroonPrimary,
    borderRadius: 3,
  },

  // Empty state — matches EventManager emptyCard
  emptyCard: {
    backgroundColor: Colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.borderPink,
    padding: 24,
    alignItems: 'center',
    gap: 8,
    ...Platform.select({
      ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 6 },
      android: { elevation: 2 },
    }),
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.maroonPrimary,
  },
  emptyBody: {
    fontSize: 13,
    color: Colors.maroonMid,
    textAlign: 'center',
    lineHeight: 18,
  },

  // Section card — matches eventCard / modalSection
  sectionCard: {
    backgroundColor: Colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.borderPink,
    overflow: 'hidden',
    ...Platform.select({
      ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 6 },
      android: { elevation: 2 },
    }),
  },

  lastUpdated: {
    fontSize: 11,
    color: Colors.maroonMid,
    textAlign: 'center',
    marginTop: 16,
    fontWeight: '500',
  },
});