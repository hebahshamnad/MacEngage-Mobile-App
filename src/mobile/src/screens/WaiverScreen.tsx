import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  Animated,
  Platform,
} from 'react-native';
import { RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { formatDateTimeEST } from '../lib/dateUtils';
import { apiFetch } from '../constants/api';
import { Colors } from '../constants/theme';
import { MyEventsStackParamList } from '../navigation/AppNavigator';

type Props = {
  navigation: NativeStackNavigationProp<MyEventsStackParamList, 'Waiver'>;
  route: RouteProp<MyEventsStackParamList, 'Waiver'>;
};

// ── Helpers ──────────────────────────────────────────────────────────────────

function formatPhone(raw: string): string {
  const d = raw.replace(/\D/g, '').slice(0, 10);
  if (d.length <= 3) return d;
  if (d.length <= 6) return `${d.slice(0, 3)}-${d.slice(3)}`;
  return `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`;
}

type FieldErrors = Partial<Record<string, string>>;

function validateForm(f: any): FieldErrors {
  const errors: FieldErrors = {};
  if (!f.alcohol) errors.alcohol = 'Please indicate whether alcohol will be consumed.';
  if (!f.q1) errors.q1 = 'Please check this box.';
  if (!f.q2) errors.q2 = 'Please check this box.';
  if (!f.q3) errors.q3 = 'Please check this box.';
  if (!f.initials1.trim()) errors.initials1 = 'Required';
  if (!f.initials2.trim()) errors.initials2 = 'Required';
  if (!f.initials3.trim()) errors.initials3 = 'Required';
  if (!f.participantName.trim()) errors.participantName = 'Please enter your full name.';
  if (!f.studentNumber.trim()) {
    errors.studentNumber = 'Please enter your student/employee number.';
  } else if (!/^\d+$/.test(f.studentNumber)) {
    errors.studentNumber = 'Must contain only digits.';
  }
  if (!f.address.trim()) errors.address = 'Please enter your address.';
  if (f.phone.replace(/\D/g, '').length !== 10) errors.phone = 'Please enter a valid 10-digit phone number.';
  if (!f.signature.trim()) errors.signature = 'Please type your full name as signature.';
  if (!f.witness.trim()) errors.witness = 'Please provide a witness name.';
  if (
    f.signature.trim() &&
    f.participantName.trim() &&
    f.signature.trim().toLowerCase() !== f.participantName.trim().toLowerCase()
  ) errors.signature = 'Signature must match your printed name exactly.';
  if (!f.date) errors.date = 'Please provide a date.';
  return errors;
}

// ── Sub-components ────────────────────────────────────────────────────────────

function SectionLabel({ children }: { children: string }) {
  return (
    <View style={sc.sectionLabelRow}>
      <Text style={sc.sectionLabelText}>{children.toUpperCase()}</Text>
    </View>
  );
}

function DetailCard({ label, value }: { label: string; value: string }) {
  return (
    <View style={sc.detailCard}>
      <Text style={sc.detailLabel}>{label.toUpperCase()}</Text>
      <Text style={sc.detailValue}>{value}</Text>
    </View>
  );
}

function FieldError({ children }: { children: string }) {
  return <Text style={sc.fieldError}>⚠ {children}</Text>;
}

function FormField({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <View style={sc.formField}>
      <Text style={sc.formFieldLabel}>{label.toUpperCase()}</Text>
      {children}
      {error ? <FieldError>{error}</FieldError> : null}
    </View>
  );
}

// ── Toast ─────────────────────────────────────────────────────────────────────

interface ToastMsg { id: number; type: 'success' | 'error'; message: string }
let toastCounter = 0;

function Toast({ toast, onDismiss }: { toast: ToastMsg; onDismiss: () => void }) {
  const opacity = React.useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.sequence([
      Animated.timing(opacity, { toValue: 1, duration: 250, useNativeDriver: true }),
      Animated.delay(3500),
      Animated.timing(opacity, { toValue: 0, duration: 300, useNativeDriver: true }),
    ]).start(onDismiss);
  }, []);
  return (
    <Animated.View style={[sc.toast, toast.type === 'success' ? sc.toastSuccess : sc.toastError, { opacity }]}>
      <Text style={sc.toastIcon}>{toast.type === 'success' ? '✓' : '⚠'}</Text>
      <Text style={[sc.toastText, toast.type === 'success' ? sc.toastTextSuccess : sc.toastTextError]}>
        {toast.message}
      </Text>
    </Animated.View>
  );
}

function ToastContainer({ toasts, onDismiss }: { toasts: ToastMsg[]; onDismiss: (id: number) => void }) {
  return (
    <View style={sc.toastContainer} pointerEvents="none">
      {toasts.map((t) => <Toast key={t.id} toast={t} onDismiss={() => onDismiss(t.id)} />)}
    </View>
  );
}

// ── Main Screen ───────────────────────────────────────────────────────────────

const riskItems = [
  { title: 'Terrain & Physical Environment', body: 'Including falls on steep, slippery or uneven terrain, from falling trees or other objects, from obstructions and from other participants.' },
  { title: 'Equipment, Machinery or Other Devices', body: 'Including loss or injury from use, misuse, malfunction or breakdown of any equipment, machinery or similar device.' },
  { title: 'Travel', body: 'Including violence and crime, civil unrest, travel to and from any locales by any means including bus, motor vehicle, boat or aircraft.' },
  { title: 'Weather', body: 'Including injury from exposure to cold, heat, sunlight, snow, ice, wind, hail, rain, sleet, fog or similar condition.' },
  { title: 'Non-Human Life', body: 'Including any animal, insect, fish, bird, fungus, vegetation, bacteria or virus and any injury arising therefrom.' },
  { title: 'Psychological Distress', body: 'Arising from changes in diet, activities, exercise, sleep, relationships, language and/or culture.' },
  { title: 'Financial Loss', body: 'Including revoked travel privileges, early departure, changes to travel advisories, visa delays, inadequate health coverage.' },
  { title: 'Other Hazards', body: 'Including hypothermia, allergens, noxious gases, electrocution, drowning, chemicals, radioactive materials or theft of property.' },
];

const questions = [
  'Do you understand the purpose of this waiver?',
  'This event has inherent risks. Do you understand these risks?',
  'Are you willing to assume these risks?',
];

export default function WaiverScreen({ navigation, route }: Props) {
  const { eventId } = route.params;
  const today = new Date().toISOString().split('T')[0];

  const [event, setEvent] = useState<any>(null);
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [alreadySigned, setAlreadySigned] = useState(false);
  const [waiverSignedAt, setWaiverSignedAt] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [toasts, setToasts] = useState<ToastMsg[]>([]);

  const [formState, setFormState] = useState({
    alcohol: '',
    q1: false, q2: false, q3: false,
    initials1: '', initials2: '', initials3: '',
    participantName: '',
    studentNumber: '',
    address: '',
    phone: '',
    signature: '',
    witness: '',
    date: today,
  });

  const addToast = useCallback((type: 'success' | 'error', message: string) => {
    const id = ++toastCounter;
    setToasts((prev) => [...prev, { id, type, message }]);
  }, []);
  const dismissToast = useCallback((id: number) => setToasts((p) => p.filter((t) => t.id !== id)), []);

  useEffect(() => {
    (async () => {
      try {
        const [regRes, waiverRes, profileRes] = await Promise.all([
          apiFetch(`/api/users/me/registrations/${eventId}`),
          apiFetch(`/api/users/me/registrations/${eventId}/waiver`),
          apiFetch('/api/profile'),
        ]);
        if (!regRes.ok) throw new Error('Failed to fetch event');
        const { event: ev, user: usr } = await regRes.json();
        setEvent(ev);
        setUser(usr);

        const profile = profileRes.ok ? await profileRes.json() : null;

        const base = {
          participantName: `${usr?.firstName ?? ''} ${usr?.lastName ?? ''}`.trim(),
          studentNumber: profile?.studentNumber ?? usr?.studentNumber ?? '',
          address: profile?.address ?? usr?.address ?? '',
          phone: formatPhone(profile?.phoneNumber ?? usr?.phoneNumber ?? ''),
        };

        if (waiverRes.ok) {
          const { waiver } = await waiverRes.json();
          if (waiver) {
            const signedAt = waiver.waiver_signed_at ?? waiver.waiverSignedAt ?? null;
            setAlreadySigned(true);
            setWaiverSignedAt(signedAt);
            setFormState((p) => ({
              ...p, ...base,
              studentNumber: waiver.student_number ?? waiver.studentNumber ?? base.studentNumber,
              address: waiver.address ?? base.address,
              phone: formatPhone(waiver.phone ?? base.phone),
              signature: waiver.signature ?? '',
              witness: waiver.witness ?? '',
              alcohol: 'yes',
              q1: true, q2: true, q3: true,
              initials1: '✓', initials2: '✓', initials3: '✓',
              date: signedAt
                ? new Date(signedAt).toISOString().split('T')[0]
                : today,
            }));
            return;
          }
        }
        setFormState((p) => ({ ...p, ...base }));
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    })();
  }, [eventId]);

  const setField = (name: string, value: any) => {
    if (alreadySigned) return;
    setFormState((p) => ({ ...p, [name]: value }));
    setTouched((p) => ({ ...p, [name]: true }));
    if (fieldErrors[name]) setFieldErrors((p) => { const n = { ...p }; delete n[name]; return n; });
  };

  const err = (field: string) => (touched[field] && fieldErrors[field] ? fieldErrors[field] : undefined);

  const handleSubmit = async () => {
    const errors = validateForm(formState);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setTouched((p) => ({ ...p, ...Object.fromEntries(Object.keys(errors).map((k) => [k, true])) }));
      addToast('error', `Please fix ${Object.keys(errors).length} issue(s) before submitting.`);
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiFetch(`/api/users/me/registrations/${eventId}/waiver`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          eventId: event.id,
          studentNumber: formState.studentNumber,
          address: formState.address,
          phone: formState.phone,
          signature: formState.signature,
          witness: formState.witness,
          waiverSignedAt: new Date().toISOString(),
        }),
      });
      if (!res.ok) throw new Error('Failed');
      addToast('success', 'Waiver submitted successfully!');
      setTimeout(() => navigation.navigate('EventDetails', { eventId, refresh: Date.now() }), 2000);
    } catch {
      addToast('error', 'Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return (
    <View style={styles.center}>
      <ActivityIndicator size="large" color={Colors.maroonPrimary} />
    </View>
  );
  if (!event || !user) return (
    <View style={styles.center}>
      <Text style={styles.errorText}>Event or user not found.</Text>
    </View>
  );

  const formattedDate = formatDateTimeEST(event.date);

  const formattedSignedAt = waiverSignedAt
    ? formatDateTimeEST(waiverSignedAt)
    : null;

  const disabled = alreadySigned;

  return (
    <View style={{ flex: 1, backgroundColor: Colors.lightPinkBg }}>
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />

      <ScrollView style={styles.container} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>

        {/* ── Doc Card ── */}
        <View style={styles.docCard}>

          {/* ── Merged Header ── */}
          <View style={styles.mergedHeader}>
            <View style={styles.mergedHeaderAccent} />
            <View style={styles.mergedHeaderBody}>

              {/* Pill label */}
              {/* <View style={styles.waiverPill}>
                {/* <Text style={styles.waiverPillText}>LIABILITY WAIVER</Text> */}
              {/* </View> */} 

              {/* Event name — the hero */}
              <Text style={styles.mergedEventName}>Liability Waiver</Text>

              {/* Date + location */}
              {/* <View style={styles.mergedMetaRow}>
                <Text style={styles.mergedMetaText}>📅  {formattedDate}</Text>
                <Text style={styles.mergedMetaText}>📍  {event.location}</Text>
              </View> */}

              {/* Divider */}
              <View style={styles.mergedDivider} />

              {/* Legal subtitle */}
              <Text style={styles.mergedSubtitle}>
                Assumption of Responsibility & Release of Liability · Activities Involving Alcohol
              </Text>
              <Text style={styles.mergedOrgs}>McMaster University · MSU · GSA</Text>

              {/* Warning */}
              <View style={styles.waiverWarning}>
                <Text style={styles.waiverWarningText}>
                  ⚠ Signing this document waives certain legal rights, including the right to sue. Read carefully before proceeding.
                </Text>
              </View>
            </View>
          </View>

          {/* Already signed banner */}
          {alreadySigned && (
            <View style={styles.signedBanner}>
              <View style={styles.signedIconWrap}>
                <Text style={styles.signedIcon}>✓</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.signedTitle}>Waiver signed</Text>
                {formattedSignedAt && (
                  <Text style={styles.signedSub}>Submitted on {formattedSignedAt}.</Text>
                )}
              </View>
            </View>
          )}

          <Divider />

          {/* Event Details */}
          <SectionLabel>Event Details</SectionLabel>
          <View style={styles.detailGrid}>
            <DetailCard label="Event" value={event.name} />
            <DetailCard label="Location" value={event.location} />
            <DetailCard label="Date" value={formattedDate} />
            <DetailCard label="Organization" value="McMaster Engineering Society (MES)" />
          </View>

          <Divider />

          {/* Assumption of Risks */}
          <SectionLabel>Assumption of Risks & Responsibility</SectionLabel>

          {/* Alcohol toggle */}
          <View style={[styles.alcoholRow, err('alcohol') && styles.inputError]}>
            <Text style={styles.alcoholLabel}>Alcohol may be consumed during this event:</Text>
            <View style={styles.alcoholBtns}>
              {(['yes', 'no'] as const).map((val) => (
                <TouchableOpacity
                  key={val}
                  disabled={disabled}
                  style={[styles.alcoholBtn, formState.alcohol === val && styles.alcoholBtnActive]}
                  onPress={() => setField('alcohol', val)}
                >
                  <Text style={[styles.alcoholBtnText, formState.alcohol === val && styles.alcoholBtnTextActive]}>
                    {val.toUpperCase()}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            {err('alcohol') && <FieldError>{err('alcohol')!}</FieldError>}
          </View>

          <Text style={styles.bodyText}>
            I realize that there are potential risks inherent in my participation in this event. These risks include, but are not limited to:
          </Text>

          {riskItems.map((item, idx) => (
            <View key={idx} style={styles.riskItem}>
              <View style={styles.riskBadge}>
                <Text style={styles.riskBadgeText}>{idx + 1}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.riskTitle}>{item.title}</Text>
                <Text style={styles.riskBody}>{item.body}</Text>
              </View>
            </View>
          ))}

          <View style={styles.legalBox}>
            <Text style={styles.bodyText}>
              I freely and voluntarily accept and assume all such risks, dangers and hazards and the possibility of mild or severe illness, physical injury, partial or total disability, violence, death and/or property loss or damage.
            </Text>
            <Text style={[styles.bodyText, { marginTop: 8 }]}>
              I accept my responsibility to abide by the laws of the country, to ensure adequate medical coverage, protect personal possessions and obey all rules set out for this event.
            </Text>
          </View>

          <Divider />

          {/* Liability Waiver */}
          <SectionLabel>Liability Waiver & Indemnification</SectionLabel>
          <View style={styles.legalBox}>
            <Text style={styles.bodyText}>
              In consideration of approval to participate, I and any personal representative, hold harmless, release and forever discharge McMaster University, MSU and GSA, their directors, officers, faculty, staff, students, volunteers, agents, or employees from any and all actions, causes of actions, including negligence, claims and demands for damages, loss or injury.
            </Text>
            <Text style={[styles.bodyText, { marginTop: 8 }]}>
              I also indemnify and save harmless McMaster University, MSU and GSA from any and all actions, demands, expenses or losses which they may bear as a result of my participation in this event, by reason of damage to property or personal injuries, including death of others or myself.
            </Text>
          </View>

          <Divider />

          {/* Bus Trips */}
          <SectionLabel>Bus Trips</SectionLabel>
          <View style={styles.legalBox}>
            <Text style={styles.bodyText}>
              I acknowledge that consumption of alcohol is prohibited on the bus. If I choose not to return to the bus, I understand I will be expected to arrange my own transportation to arrive safely.
            </Text>
          </View>

          <Divider />

          {/* Acknowledgement / Questions */}
          <SectionLabel>Acknowledgement</SectionLabel>
          <Text style={[styles.bodyText, { marginBottom: 10 }]}>
            Please check the appropriate boxes and initial that you have read the following questions:
          </Text>

          {questions.map((q, i) => {
            const idx = i + 1;
            const qKey = `q${idx}`;
            const iKey = `initials${idx}`;
            const checked = (formState as any)[qKey] as boolean;
            return (
              <View key={idx} style={[styles.questionCard, checked && styles.questionCardChecked, err(qKey) && styles.questionCardError]}>
                <View style={styles.questionTop}>
                  <Pressable
                    onPress={() => !disabled && setField(qKey, !checked)}
                    style={[styles.checkbox, checked && styles.checkboxChecked]}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked }}
                  >
                    {checked && <Text style={styles.checkboxTick}>✓</Text>}
                  </Pressable>
                  <Text style={styles.questionText}>{q}</Text>
                </View>
                <View style={styles.questionBottom}>
                  <TextInput
                    style={[styles.initialsInput, err(iKey) && styles.inputError]}
                    placeholder="Initials"
                    placeholderTextColor="#bbb"
                    value={(formState as any)[iKey]}
                    onChangeText={(val) => setField(iKey, val)}
                    editable={!disabled}
                    maxLength={5}
                  />
                  {err(iKey) && <FieldError>{err(iKey)!}</FieldError>}
                </View>
                {err(qKey) && <FieldError>{err(qKey)!}</FieldError>}
              </View>
            );
          })}

          <View style={styles.legalBox}>
            <Text style={styles.bodyText}>
              If you have checked "no" to any of the above, please discuss this waiver with the primary event organizer administering the waiver.
            </Text>
          </View>

          <Divider />

          {/* Participant Information */}
          <SectionLabel>Participant Information</SectionLabel>

          <FormField label="Participant (Print Name)" error={err('participantName')}>
            <TextInput
              style={[styles.input, err('participantName') && styles.inputError, disabled && styles.inputDisabled]}
              placeholder="Full name"
              placeholderTextColor="#bbb"
              value={formState.participantName}
              onChangeText={(val) => setField('participantName', val)}
              editable={!disabled}
            />
          </FormField>

          <FormField label="Student / Employee Number" error={err('studentNumber')}>
            <TextInput
              style={[styles.input, err('studentNumber') && styles.inputError, disabled && styles.inputDisabled]}
              placeholder="e.g. 400123456"
              placeholderTextColor="#bbb"
              value={formState.studentNumber}
              onChangeText={(val) => setField('studentNumber', val)}
              editable={!disabled}
              keyboardType="number-pad"
            />
          </FormField>

          <FormField label="Address" error={err('address')}>
            <TextInput
              style={[styles.input, err('address') && styles.inputError, disabled && styles.inputDisabled]}
              placeholder="Your address"
              placeholderTextColor="#bbb"
              value={formState.address}
              onChangeText={(val) => setField('address', val)}
              editable={!disabled}
            />
          </FormField>

          <FormField label="Telephone" error={err('phone')}>
            <TextInput
              style={[styles.input, err('phone') && styles.inputError, disabled && styles.inputDisabled]}
              placeholder="xxx-xxx-xxxx"
              placeholderTextColor="#bbb"
              value={formState.phone}
              onChangeText={(val) => setField('phone', formatPhone(val))}
              editable={!disabled}
              keyboardType="phone-pad"
              maxLength={12}
            />
          </FormField>

          <Divider />

          {/* Signature */}
          <SectionLabel>Signature</SectionLabel>

          <FormField label="Signature of Participant (type full name)" error={err('signature')}>
            <TextInput
              style={[styles.input, styles.inputItalic, err('signature') && styles.inputError, disabled && styles.inputDisabled]}
              placeholder="Type your full name to sign"
              placeholderTextColor="#bbb"
              value={formState.signature}
              onChangeText={(val) => setField('signature', val)}
              editable={!disabled}
            />
          </FormField>

          <FormField label="Witness to Signature (type full name)" error={err('witness')}>
            <TextInput
              style={[styles.input, styles.inputItalic, err('witness') && styles.inputError, disabled && styles.inputDisabled]}
              placeholder="Type their full name"
              placeholderTextColor="#bbb"
              value={formState.witness}
              onChangeText={(val) => setField('witness', val)}
              editable={!disabled}
            />
          </FormField>

          <FormField label="Date" error={err('date')}>
            <TextInput
              style={[styles.input, err('date') && styles.inputError, disabled && styles.inputDisabled]}
              placeholder="YYYY-MM-DD"
              placeholderTextColor="#bbb"
              value={formState.date}
              onChangeText={(val) => setField('date', val)}
              editable={!disabled}
            />
          </FormField>

          {/* Submit */}
          {!alreadySigned && (
            <TouchableOpacity
              style={[styles.submitBtn, submitting && styles.submitBtnDisabled]}
              onPress={handleSubmit}
              disabled={submitting}
            >
              <Text style={styles.submitBtnText}>{submitting ? 'Submitting…' : 'Submit Waiver'}</Text>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

// ── Divider ───────────────────────────────────────────────────────────────────
function Divider() {
  return <View style={{ height: 1, backgroundColor: '#f9a8d4', marginVertical: 18 }} />;
}

// ── Styles ────────────────────────────────────────────────────────────────────

const MAROON = '#7A003C';
const MAROON_DARK = '#620030';
const PINK_BG = '#FDF2F8';

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 14, paddingBottom: 48, gap: 14 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: PINK_BG },
  errorText: { color: '#dc2626', fontSize: 15 },

  // Doc card
  docCard: {
    backgroundColor: PINK_BG,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#fbcfe8',
    padding: 16,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },

  // ── Merged header ──────────────────────────────────────────────────────────
  mergedHeader: {
    backgroundColor: Colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#fbcfe8',
    overflow: 'hidden',
    marginBottom: 16,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  mergedHeaderAccent: { height: 5, backgroundColor: MAROON },
  mergedHeaderBody: { padding: 16, gap: 6 },

  waiverPill: {
    alignSelf: 'flex-start',
    backgroundColor: '#FDF2F8',
    borderWidth: 1,
    borderColor: '#f9a8d4',
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 3,
    marginBottom: 2,
  },
  waiverPillText: {
    fontSize: 9,
    fontWeight: '800',
    color: MAROON,
    letterSpacing: 1.2,
  },

  mergedEventName: {
    fontSize: 22,
    fontWeight: '800',
    color: MAROON_DARK,
    lineHeight: 28,
  },

  mergedMetaRow: { gap: 3, marginTop: 2 },
  mergedMetaText: { fontSize: 12, color: '#6b7280', fontWeight: '500' },

  mergedDivider: {
    height: 1,
    backgroundColor: '#fce7f3',
    marginVertical: 8,
  },

  mergedSubtitle: {
    fontSize: 11,
    color: '#6b7280',
    lineHeight: 16,
  },
  mergedOrgs: {
    fontSize: 10,
    fontWeight: '700',
    color: '#953363',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },

  // Warning box (reused inside merged header)
  waiverWarning: {
    backgroundColor: '#FFF5F8',
    borderWidth: 1,
    borderColor: '#fbcfe8',
    borderRadius: 8,
    padding: 10,
    marginTop: 4,
  },
  waiverWarningText: { fontSize: 11, color: MAROON, fontStyle: 'italic', lineHeight: 16 },

  // Signed banner
  signedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#86efac',
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
  },
  signedIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#dcfce7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  signedIcon: { fontSize: 16, color: '#16a34a', fontWeight: '700' },
  signedTitle: { fontSize: 13, fontWeight: '700', color: '#15803d' },
  signedSub: { fontSize: 11, color: '#22c55e', marginTop: 2 },

  // Detail grid
  detailGrid: { gap: 8 },

  // Alcohol row
  alcoholRow: {
    backgroundColor: Colors.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#fbcfe8',
    padding: 14,
    gap: 10,
    marginBottom: 12,
  },
  alcoholLabel: { fontSize: 13, fontWeight: '600', color: MAROON },
  alcoholBtns: { flexDirection: 'row', gap: 10 },
  alcoholBtn: {
    paddingHorizontal: 22,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#f9a8d4',
    backgroundColor: Colors.white,
  },
  alcoholBtnActive: { backgroundColor: MAROON, borderColor: MAROON },
  alcoholBtnText: { fontSize: 13, fontWeight: '700', color: MAROON },
  alcoholBtnTextActive: { color: Colors.white },

  // Body text
  bodyText: { fontSize: 13, color: '#374151', lineHeight: 20 },

  // Risk items
  riskItem: {
    flexDirection: 'row',
    gap: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#fce7f3',
  },
  riskBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: MAROON,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
    flexShrink: 0,
  },
  riskBadgeText: { color: Colors.white, fontSize: 11, fontWeight: '700' },
  riskTitle: { fontSize: 13, fontWeight: '700', color: MAROON_DARK, marginBottom: 2 },
  riskBody: { fontSize: 12, color: '#4b5563', lineHeight: 18 },

  // Legal box
  legalBox: {
    backgroundColor: Colors.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#fbcfe8',
    padding: 14,
    marginTop: 10,
  },

  // Questions
  questionCard: {
    backgroundColor: Colors.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    padding: 14,
    marginBottom: 10,
    gap: 10,
  },
  questionCardChecked: { backgroundColor: '#f0fdf4', borderColor: '#86efac' },
  questionCardError: { backgroundColor: '#fff1f2', borderColor: '#fca5a5' },
  questionTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  questionText: { flex: 1, fontSize: 13, fontWeight: '500', color: '#1f2937' },
  questionBottom: { alignItems: 'flex-start', paddingLeft: 54 },
  initialsInput: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    width: 90,
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
    color: '#1f2937',
    backgroundColor: Colors.white,
  },

  // Form inputs
  input: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: Platform.OS === 'ios' ? 13 : 10,
    fontSize: 15,
    color: '#1f2937',
    backgroundColor: Colors.white,
  },
  inputItalic: { fontStyle: 'italic' },
  inputError: { borderColor: '#f87171' },
  inputDisabled: { backgroundColor: '#f9fafb', opacity: 0.75 },

  // Checkbox
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#d1d5db',
    backgroundColor: Colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: '#7A003C',
    borderColor: '#7A003C',
  },
  checkboxTick: {
    color: Colors.white,
    fontSize: 13,
    fontWeight: '800',
    lineHeight: 16,
  },

  // Submit
  submitBtn: {
    backgroundColor: MAROON,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 8,
    shadowColor: MAROON,
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  submitBtnDisabled: { opacity: 0.6 },
  submitBtnText: { color: Colors.white, fontWeight: '800', fontSize: 16, letterSpacing: 0.3 },

  // Field error
  fieldError: { fontSize: 11, color: '#ef4444', marginTop: 4 },
});

// Shared sub-component styles
const sc = StyleSheet.create({
  sectionLabelRow: {
    borderBottomWidth: 1,
    borderBottomColor: '#f9a8d4',
    paddingBottom: 4,
    marginBottom: 12,
  },
  sectionLabelText: {
    fontSize: 10,
    fontWeight: '800',
    color: MAROON,
    letterSpacing: 1.2,
  },
  detailCard: {
    backgroundColor: Colors.white,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#fce7f3',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  detailLabel: { fontSize: 9, fontWeight: '700', color: MAROON, letterSpacing: 0.8, textTransform: 'uppercase' },
  detailValue: { fontSize: 13, fontWeight: '500', color: '#1f2937', marginTop: 2 },
  fieldError: { fontSize: 11, color: '#ef4444', marginTop: 3 },
  formField: { marginBottom: 14 },
  formFieldLabel: { fontSize: 10, fontWeight: '700', color: '#6b7280', letterSpacing: 0.8, marginBottom: 6 },
  toastContainer: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 60 : 16,
    left: 16,
    right: 16,
    zIndex: 999,
    gap: 8,
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  toastSuccess: { backgroundColor: Colors.white, borderColor: '#bbf7d0' },
  toastError: { backgroundColor: Colors.white, borderColor: '#fca5a5' },
  toastIcon: { fontSize: 16, fontWeight: '700' },
  toastText: { flex: 1, fontSize: 13, fontWeight: '500', lineHeight: 18 },
  toastTextSuccess: { color: '#15803d' },
  toastTextError: { color: '#b91c1c' },
});