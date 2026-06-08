import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth, type UserRole } from '../contexts/AuthContext';
import { Colors } from '../constants/theme';

// ─── Design tokens (mirrors AppNavigator) ────────────────────────────────────
const MAROON = Colors.maroonPrimary;
const GOLD   = '#E8B84B';
const WHITE  = Colors.white;

const MCM_EMAIL_REGEX = /^[^\s@]+@mcmaster\.ca$/i;

// ─── Branded Login Header (no logout button) ──────────────────────────────────
function LoginHeader() {
  const insets = useSafeAreaInsets();
  return (
    <View style={[headerStyles.container, { paddingTop: insets.top }]}>
      <View style={headerStyles.row}>
        <View style={headerStyles.accentBar} />
        <View>
          <Text style={headerStyles.subtitle}>McMaster Engineering</Text>
          <Text style={headerStyles.title}>MacEngage</Text>
        </View>
      </View>
    </View>
  );
}

const headerStyles = StyleSheet.create({
  container: {
    backgroundColor: MAROON,
    paddingBottom: 14,
    ...Platform.select({
      ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.22, shadowRadius: 6 },
      android: { elevation: 6 },
    }),
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  accentBar: {
    width: 3,
    height: 34,
    borderRadius: 2,
    backgroundColor: GOLD,
  },
  subtitle: {
    fontSize: 10,
    fontWeight: '600',
    color: GOLD,
    letterSpacing: 1.4,
    textTransform: 'uppercase',
    opacity: 0.9,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: WHITE,
    letterSpacing: -0.5,
    marginTop: -1,
  },
});

// ─── Login Screen ─────────────────────────────────────────────────────────────
export default function LoginScreen() {
  const [selectedRole, setSelectedRole] = useState<UserRole>('user');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [isOtpStep, setIsOtpStep] = useState(false);
  const [otpSentTo, setOtpSentTo] = useState('');
  const [devOtp, setDevOtp] = useState('');
  const [showAccessRequest, setShowAccessRequest] = useState(false);
  const [requestSubmitted, setRequestSubmitted] = useState(false);
  const [info, setInfo] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const { requestOtp, verifyOtp, requestAdminAccess } = useAuth();

  const resetOtpStep = () => {
    setIsOtpStep(false);
    setOtp('');
    setOtpSentTo('');
    setDevOtp('');
    setInfo('');
    setError('');
  };

  const handleRoleChange = (role: UserRole) => {
    setSelectedRole(role);
    setEmail('');
    resetOtpStep();
    setShowAccessRequest(false);
    setRequestSubmitted(false);
  };

  const handleSendOtp = async () => {
    const normalized = email.trim().toLowerCase();
    if (!normalized) { setError('Please enter your email address'); return; }
    if (!MCM_EMAIL_REGEX.test(normalized)) { setError('Please enter a valid @mcmaster.ca email address.'); return; }

    setIsLoading(true);
    setError(''); setInfo('');
    setShowAccessRequest(false); setRequestSubmitted(false);

    const result = await requestOtp(normalized, selectedRole);
    setIsLoading(false);

    if (!result.success) {
      setError(result.error || 'Failed to send OTP.');
      if (selectedRole === 'admin' && result.noAdminAccess) {
        setShowAccessRequest(true);
        setRequestSubmitted(Boolean(result.requestedAdminAccess));
        if (result.requestedAdminAccess) setInfo('You already requested admin access. Please wait for approval.');
      }
      return;
    }

    setIsOtpStep(true);
    setOtpSentTo(normalized);
    setDevOtp(result.devOtp || '');
    setInfo('OTP sent. Enter the 6-character alphanumeric code to continue.');
  };

  const handleVerifyOtp = async () => {
    setIsLoading(true); setError('');
    const result = await verifyOtp(otpSentTo, otp.trim(), selectedRole);
    setIsLoading(false);

    if (!result.success) {
      setError(result.error || 'Verification failed.');
      if (selectedRole === 'admin' && result.noAdminAccess) {
        resetOtpStep();
        setShowAccessRequest(true);
        setRequestSubmitted(Boolean(result.requestedAdminAccess));
        if (result.requestedAdminAccess) setInfo('You already requested admin access. Please wait for approval.');
      }
    }
  };

  const handleRequestAccess = async () => {
    const normalized = email.trim().toLowerCase();
    if (!MCM_EMAIL_REGEX.test(normalized)) { setError('Use your @mcmaster.ca email.'); return; }
    setIsLoading(true); setError('');
    const result = await requestAdminAccess(normalized);
    setIsLoading(false);
    if (!result.success) { setError(result.error || 'Failed to submit request.'); return; }
    setRequestSubmitted(true);
    setInfo('Admin access request submitted.');
  };

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      {/* Branded header — no logout button */}
      <LoginHeader />

      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">

        {/* Welcome banner */}
        <View style={styles.welcomeBanner}>
          <View style={styles.welcomeIconWrap}>
            <Ionicons name="shield-checkmark" size={28} color={GOLD} />
          </View>
          <View style={styles.welcomeText}>
            <Text style={styles.welcomeTitle}>Welcome back</Text>
            {/* <Text style={styles.welcomeSub}>Sign in with your @mcmaster.ca email. choose a role and get a one-time code.</Text> */}
          </View>
        </View>

        {/* Main form card */}
        <View style={styles.card}>

          {/* 2-step progress indicator */}
          <View style={styles.stepRow}>
            <View style={[styles.stepDot, isOtpStep && styles.stepDotDone]}>
              <Ionicons name={isOtpStep ? 'checkmark' : 'mail-outline'} size={13} color={WHITE} />
            </View>
            <View style={[styles.stepLine, isOtpStep && styles.stepLineDone]} />
            <View style={[styles.stepDot, isOtpStep ? styles.stepDotActive : styles.stepDotInactive]}>
              <Ionicons name="lock-closed-outline" size={13} color={isOtpStep ? WHITE : MAROON} style={{ opacity: isOtpStep ? 1 : 0.4 }} />
            </View>
          </View>
          <View style={styles.stepLabelRow}>
            <Text style={styles.stepLabel}>Email</Text>
            <Text style={styles.stepLabel}>Verify</Text>
          </View>

          <Text style={styles.cardTitle}>
            {isOtpStep ? 'Enter your code' : selectedRole === 'admin' ? 'Admin sign in' : 'Sign in'}
          </Text>
          <Text style={styles.cardSub}>
            {isOtpStep ? `Code sent to ${otpSentTo}` : 'Choose your role, then request an OTP.'}
          </Text>

          {/* Role toggle */}
          {!isOtpStep && (
            <View style={styles.roleRow}>
              {(['user', 'admin'] as UserRole[]).map((role) => {
                const active = selectedRole === role;
                return (
                  <TouchableOpacity
                    key={role}
                    style={[styles.roleChip, active && styles.roleChipActive]}
                    onPress={() => handleRoleChange(role)}
                    activeOpacity={0.8}
                  >
                    <Ionicons
                      name={role === 'admin' ? 'shield-checkmark-outline' : 'person-outline'}
                      size={15}
                      color={active ? WHITE : MAROON}
                    />
                    <Text style={[styles.roleChipText, active && styles.roleChipTextActive]}>
                      {role === 'admin' ? 'Admin' : 'User'}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          {/* Input field */}
          <View style={styles.inputWrapper}>
            <Ionicons
              name={isOtpStep ? 'keypad-outline' : 'mail-outline'}
              size={18}
              color={Colors.borderPinkMid}
              style={styles.inputIcon}
            />
            {!isOtpStep ? (
              <TextInput
                key="email-input"
                style={styles.input}
                placeholder={`${selectedRole === 'admin' ? 'Admin' : 'Your'} @mcmaster.ca email`}
                placeholderTextColor={Colors.borderPinkMid}
                value={email}
                onChangeText={(v) => {
                  setEmail(v);
                  setShowAccessRequest(false);
                  setRequestSubmitted(false);
                  setInfo('');
                  setError('');
                }}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoFocus
              />
            ) : (
              <TextInput
                key="otp-input"
                style={[styles.input, styles.inputOtp]}
                placeholder="• • • • • •"
                placeholderTextColor={Colors.borderPinkMid}
                value={otp}
                onChangeText={(v) => setOtp(v.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6))}
                keyboardType="default"
                autoCapitalize="characters"
                autoCorrect={false}
                maxLength={6}
              />
            )}
          </View>

          {/* Error */}
          {error ? (
            <View style={styles.feedbackBox}>
              <Ionicons name="alert-circle-outline" size={15} color="#dc2626" style={{ marginRight: 6, marginTop: 1 }} />
              <Text style={styles.feedbackError}>{error}</Text>
            </View>
          ) : null}

          {/* Info */}
          {info ? (
            <View style={[styles.feedbackBox, styles.feedbackInfo]}>
              <Ionicons name="information-circle-outline" size={15} color="#166534" style={{ marginRight: 6, marginTop: 1 }} />
              <Text style={styles.feedbackInfoText}>{info}</Text>
            </View>
          ) : null}

          {/* Dev OTP */}
          {devOtp ? (
            <View style={styles.devBox}>
              <Ionicons name="code-slash-outline" size={14} color="#475569" style={{ marginRight: 6 }} />
              <Text style={styles.devText}>Dev OTP: {devOtp}</Text>
            </View>
          ) : null}

          {/* Admin access request */}
          {!isOtpStep && showAccessRequest && (
            <View style={styles.warningBox}>
              <View style={styles.warningHeader}>
                <Ionicons name="warning-outline" size={15} color="#92400E" />
                <Text style={styles.warningTitle}>No admin access yet</Text>
              </View>
              <Text style={styles.warningBody}>
                Request access and wait for approval from an existing admin.
              </Text>
              <TouchableOpacity
                style={[styles.warningBtn, (isLoading || requestSubmitted) && styles.disabledOpacity]}
                onPress={handleRequestAccess}
                disabled={isLoading || requestSubmitted}
                activeOpacity={0.8}
              >
                <Text style={styles.warningBtnText}>
                  {requestSubmitted ? 'Request Sent ✓' : isLoading ? 'Submitting…' : 'Request Admin Access'}
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Primary CTA */}
          <TouchableOpacity
            style={[styles.primaryBtn, (isLoading || (!isOtpStep && requestSubmitted)) && styles.disabledOpacity]}
            onPress={isOtpStep ? handleVerifyOtp : handleSendOtp}
            disabled={isLoading || (!isOtpStep && requestSubmitted)}
            activeOpacity={0.85}
          >
            {isLoading ? (
              <ActivityIndicator color={WHITE} />
            ) : (
              <View style={styles.primaryBtnInner}>
                <Text style={styles.primaryBtnText}>{isOtpStep ? 'Verify & Sign In' : 'Send OTP'}</Text>
                <Ionicons name={isOtpStep ? 'log-in-outline' : 'send-outline'} size={16} color={WHITE} />
              </View>
            )}
          </TouchableOpacity>

          {/* Back link */}
          {isOtpStep && (
            <TouchableOpacity style={styles.ghostBtn} onPress={resetOtpStep} disabled={isLoading} activeOpacity={0.7}>
              <Ionicons name="arrow-back-outline" size={15} color={MAROON} />
              <Text style={styles.ghostBtnText}>Change email</Text>
            </TouchableOpacity>
          )}
        </View>

        <Text style={styles.footerNote}>McMaster Engineering Society · MacEngage</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },

  scrollContent: {
    flexGrow: 1,
    backgroundColor: '#F7EEF4',
    paddingBottom: 36,
  },

  // Welcome banner
  welcomeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginHorizontal: 16,
    marginTop: 18,
    marginBottom: 4,
    backgroundColor: WHITE,
    borderRadius: 16,
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: 'rgba(232,184,75,0.35)',
    ...Platform.select({
      ios: { shadowColor: GOLD, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.18, shadowRadius: 8 },
      android: { elevation: 2 },
    }),
  },
  welcomeIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: MAROON,
    alignItems: 'center',
    justifyContent: 'center',
  },
  welcomeText: { flex: 1 },
  welcomeTitle: {
    color: MAROON,
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  welcomeSub: {
    color: Colors.maroonMid ?? '#9b3232',
    fontSize: 12,
    marginTop: 3,
    lineHeight: 17,
    opacity: 0.8,
  },

  // Card
  card: {
    margin: 16,
    backgroundColor: WHITE,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(123,28,28,0.09)',
    ...Platform.select({
      ios: { shadowColor: MAROON, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.09, shadowRadius: 14 },
      android: { elevation: 3 },
    }),
  },

  // Step indicator
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  stepDot: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: MAROON,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepDotDone: { backgroundColor: '#16a34a' },
  stepDotActive: { backgroundColor: MAROON },
  stepDotInactive: { backgroundColor: 'rgba(123,28,28,0.18)' },
  stepLine: {
    flex: 1,
    height: 2,
    backgroundColor: 'rgba(123,28,28,0.15)',
    marginHorizontal: 6,
  },
  stepLineDone: { backgroundColor: '#16a34a' },
  stepLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
    paddingHorizontal: 2,
  },
  stepLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: Colors.maroonMid ?? '#9b3232',
    letterSpacing: 0.4,
    opacity: 0.7,
  },

  cardTitle: {
    color: MAROON,
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  cardSub: {
    color: Colors.maroonMid ?? '#9b3232',
    fontSize: 13,
    marginTop: 3,
    marginBottom: 18,
    opacity: 0.8,
  },

  // Role toggle
  roleRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },
  roleChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: 'rgba(123,28,28,0.18)',
    backgroundColor: 'transparent',
  },
  roleChipActive: {
    backgroundColor: MAROON,
    borderColor: MAROON,
  },
  roleChipText: {
    color: MAROON,
    fontWeight: '700',
    fontSize: 14,
  },
  roleChipTextActive: { color: WHITE },

  // Input
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(123,28,28,0.16)',
    borderRadius: 13,
    backgroundColor: '#fffafe',
    marginBottom: 14,
    paddingHorizontal: 12,
  },
  inputIcon: { marginRight: 8 },
  input: {
    flex: 1,
    paddingVertical: 13,
    fontSize: 15,
    color: MAROON,
  },
  inputOtp: {
    letterSpacing: 8,
    fontSize: 22,
    fontWeight: '700',
    textAlign: 'center',
  },

  // Feedback
  feedbackBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    borderRadius: 12,
    padding: 11,
    marginBottom: 10,
  },
  feedbackError: {
    flex: 1,
    color: '#dc2626',
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
  },
  feedbackInfo: {
    backgroundColor: '#f0fdf4',
    borderColor: '#bbf7d0',
  },
  feedbackInfoText: {
    flex: 1,
    color: '#166534',
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
  },
  devBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#cbd5e1',
    borderRadius: 12,
    padding: 11,
    marginBottom: 10,
  },
  devText: { color: '#475569', fontSize: 13, fontWeight: '700' },

  // Admin warning
  warningBox: {
    borderWidth: 1,
    borderColor: '#F8D37B',
    backgroundColor: '#FFFBEB',
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
  },
  warningHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  warningTitle: { color: '#92400E', fontSize: 13, fontWeight: '700' },
  warningBody: { color: '#92400E', fontSize: 12, lineHeight: 17, marginBottom: 10 },
  warningBtn: {
    backgroundColor: '#92400E',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  warningBtnText: { color: WHITE, fontWeight: '700', fontSize: 13 },

  // Buttons
  primaryBtn: {
    backgroundColor: MAROON,
    borderRadius: 13,
    paddingVertical: 14,
    alignItems: 'center',
    marginBottom: 10,
    ...Platform.select({
      ios: { shadowColor: MAROON, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8 },
      android: { elevation: 4 },
    }),
  },
  primaryBtnInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  primaryBtnText: {
    color: WHITE,
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  disabledOpacity: { opacity: 0.55 },

  ghostBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: 'rgba(123,28,28,0.18)',
    paddingVertical: 11,
    marginBottom: 4,
  },
  ghostBtnText: { color: MAROON, fontSize: 14, fontWeight: '700' },

  footerNote: {
    textAlign: 'center',
    color: Colors.maroonMid ?? '#9b3232',
    fontSize: 11,
    opacity: 0.5,
    marginTop: 4,
    letterSpacing: 0.3,
  },
});
