import React, { useState, useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CameraView, Camera } from 'expo-camera';
import { apiFetch } from '../constants/api';
import { Colors } from '../constants/theme';
import type { AdminPage } from './adminTypes';

type Props = {
  onNavigate?: (page: AdminPage) => void;
};

type ScanState = 'idle' | 'scanning' | 'loading' | 'success' | 'error';


export default function CheckInScreen({ onNavigate }: Props) {
  const [hasCameraPermission, setHasCameraPermission] = useState<boolean | null>(null);
  const [scanState, setScanState] = useState<ScanState>('idle');
  const [resultMessage, setResultMessage] = useState('');
  const [scannerVisible, setScannerVisible] = useState(false);
  const [lastScanned, setLastScanned] = useState<string | null>(null);
  const [manualCode, setManualCode] = useState('');

  // Animations
  const scanLineAnim = useRef(new Animated.Value(0)).current;
  const cornerPulse = useRef(new Animated.Value(1)).current;
  const resultScale = useRef(new Animated.Value(0.8)).current;
  const resultOpacity = useRef(new Animated.Value(0)).current;
  const overlayOpacity = useRef(new Animated.Value(0)).current;

  // Scanner line loop
  useEffect(() => {
    if (scanState === 'scanning') {
      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(scanLineAnim, {
            toValue: 1,
            duration: 1800,
            easing: Easing.inOut(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(scanLineAnim, {
            toValue: 0,
            duration: 1800,
            easing: Easing.inOut(Easing.quad),
            useNativeDriver: true,
          }),
        ])
      );
      loop.start();
      return () => loop.stop();
    }
  }, [scanState]);

  // Corner pulse loop
  useEffect(() => {
    if (scanState === 'scanning') {
      const pulse = Animated.loop(
        Animated.sequence([
          Animated.timing(cornerPulse, { toValue: 1.08, duration: 900, useNativeDriver: true }),
          Animated.timing(cornerPulse, { toValue: 1, duration: 900, useNativeDriver: true }),
        ])
      );
      pulse.start();
      return () => pulse.stop();
    }
  }, [scanState]);

  // Result card entrance
  const animateResult = () => {
    resultScale.setValue(0.85);
    resultOpacity.setValue(0);
    Animated.parallel([
      Animated.spring(resultScale, { toValue: 1, useNativeDriver: true, tension: 180, friction: 12 }),
      Animated.timing(resultOpacity, { toValue: 1, duration: 220, useNativeDriver: true }),
    ]).start();
  };

  const requestCamera = async () => {
    const { status } = await Camera.requestCameraPermissionsAsync();
    setHasCameraPermission(status === 'granted');
    if (status === 'granted') {
      setScannerVisible(true);
      setScanState('scanning');
      setLastScanned(null);
    }
  };

  const handleManualCheckIn = async () => {
    const code = manualCode.trim();
    if (!code) return;
    await handleBarcodeScanned({ data: code });
  };

  const handleOpenScanner = async () => {
    if (Platform.OS === 'web') {
      setScannerVisible(true);
      setScanState('idle');
      setLastScanned(null);
      return;
    }

    if (hasCameraPermission === null || hasCameraPermission === false) {
      await requestCamera();
    } else {
      setScannerVisible(true);
      setScanState('scanning');
      setLastScanned(null);
    }
  };

  const handleBarcodeScanned = async ({ data }: { data: string }) => {
    if (lastScanned === data || scanState === 'loading') return;
    setLastScanned(data);
    setScanState('loading');

    try {
      const res = await apiFetch('/api/events/check-in', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ qrCode: data }),
      });
      const result = await res.json();

      if (res.ok) {
        const name = result.name || result.email || 'Attendee';
        const eventName = result.eventName || 'the event';
        setResultMessage(`Checked ${name} in for ${eventName}!`);
        setScanState('success');
      } else {
        setResultMessage(result.error || 'QR code not recognised.');
        setScanState('error');
      }
    } catch (err: any) {
      console.error('Check-in fetch error:', err);
      setResultMessage(`Network error: ${err?.message ?? 'unknown'}`);
      setScanState('error');
    }

    animateResult();
  };

  const handleCloseScanner = () => {
    setScannerVisible(false);
    setScanState('idle');
    setLastScanned(null);
  };

  const handleScanAgain = () => {
    setScanState('scanning');
    setLastScanned(null);
  };

  const scanLineTranslateY = scanLineAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 220],
  });

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* ── Header card ── */}
      <View style={styles.headerCard}>
        <View style={styles.headerTop}>
          <View style={styles.headerIconBadge}>
            <Ionicons name="qr-code-outline" size={22} color={Colors.white} />
          </View>
          <View style={styles.headerTextBlock}>
            <Text style={styles.headerEyebrow}>Admin</Text>
            <Text style={styles.headerTitle}>Event Check-In</Text>
          </View>
        </View>
        <View style={styles.divider} />
        <Text style={styles.headerSubtitle}>
          Scan attendee QR codes to check them in to your event.
        </Text>
      </View>

      {/* ── Scan CTA card ── */}
      <View style={styles.scanCard}>
        {/* Decorative rings */}
        <View style={styles.ringOuter} />
        <View style={styles.ringInner} />

        <View style={styles.qrIconCircle}>
          <Ionicons name="scan-outline" size={40} color={Colors.maroonPrimary} />
        </View>
        <Text style={styles.scanCardTitle}>Ready to scan</Text>
        <Text style={styles.scanCardBody}>
          {Platform.OS === 'web'
            ? 'Enter an attendee QR code manually, or use the mobile app to scan with your camera.'
            : "Tap the button below to open the camera and scan an attendee's QR code."}
        </Text>

        {Platform.OS === 'web' ? (
          <View style={styles.webInputRow}>
            <TextInput
              value={manualCode}
              onChangeText={setManualCode}
              placeholder="Paste QR code value"
              placeholderTextColor={Colors.maroonMid}
              style={styles.webInput}
              autoCapitalize="none"
              autoCorrect={false}
            />
            <Pressable
              style={({ pressed }) => [styles.scanBtn, pressed && styles.scanBtnPressed]}
              onPress={handleManualCheckIn}
            >
              <Text style={styles.scanBtnText}>Check In</Text>
            </Pressable>
          </View>
        ) : (
        <Pressable
          style={({ pressed }) => [styles.scanBtn, pressed && styles.scanBtnPressed]}
          onPress={handleOpenScanner}
        >
          <Ionicons name="camera-outline" size={18} color={Colors.white} style={{ marginRight: 8 }} />
          <Text style={styles.scanBtnText}>Open Scanner</Text>
        </Pressable>
        )}
      </View>

      {/* ── Tip card ── */}
      <View style={styles.tipCard}>
        <Ionicons name="information-circle-outline" size={16} color={Colors.maroonMid} />
        <Text style={styles.tipText}>
          Make sure attendees have signed waiver prior to check in
        </Text>
      </View>

      {/* ── Scanner modal ── */}
      <Modal
        visible={scannerVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={handleCloseScanner}
      >
        <View style={styles.modalContainer}>
          {/* Modal handle */}
          <View style={styles.modalHandle} />

          {/* Modal header */}
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Scan QR Code</Text>
            <Pressable onPress={handleCloseScanner} style={styles.closeBtn} hitSlop={10}>
              <Ionicons name="close" size={20} color={Colors.maroonPrimary} />
            </Pressable>
          </View>

          {/* Camera viewport */}
          <View style={styles.cameraWrapper}>
            {Platform.OS === 'web' ? (
              <View style={styles.permissionBox}>
                <Text style={styles.permissionText}>Paste the QR code value below to check in on web.</Text>
                <TextInput
                  value={manualCode}
                  onChangeText={setManualCode}
                  placeholder="QR code value"
                  placeholderTextColor={Colors.maroonMid}
                  style={styles.webInput}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                <Pressable style={styles.scanBtn} onPress={handleManualCheckIn}>
                  <Text style={styles.scanBtnText}>Check In</Text>
                </Pressable>
              </View>
            ) : hasCameraPermission === false ? (
              <View style={styles.permissionBox}>
                {/* <Ionicons name="camera-off-outline" size={40} color={Colors.maroonMid} /> */}
                <Text style={styles.permissionText}>Camera access is required to scan QR codes.</Text>
                <Pressable style={styles.scanBtn} onPress={requestCamera}>
                  <Text style={styles.scanBtnText}>Grant Permission</Text>
                </Pressable>
              </View>
            ) : (
              <View style={styles.cameraContainer}>
                {(scanState === 'scanning' || scanState === 'loading') && (
                  <CameraView
                    style={StyleSheet.absoluteFillObject}
                    facing="back"
                    onBarcodeScanned={scanState === 'scanning' ? handleBarcodeScanned : undefined}
                    barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                  />
                )}

                {/* Dark overlay with viewport cutout feel */}
                <View style={styles.cameraOverlay} pointerEvents="none">
                  {/* Corner brackets */}
                  <Animated.View style={[styles.viewfinder, { transform: [{ scale: cornerPulse }] }]}>
                    <View style={[styles.corner, styles.cornerTL]} />
                    <View style={[styles.corner, styles.cornerTR]} />
                    <View style={[styles.corner, styles.cornerBL]} />
                    <View style={[styles.corner, styles.cornerBR]} />

                    {/* Scan line */}
                    {scanState === 'scanning' && (
                      <Animated.View
                        style={[styles.scanLine, { transform: [{ translateY: scanLineTranslateY }] }]}
                      />
                    )}

                    {/* Loading spinner inside viewfinder */}
                    {scanState === 'loading' && (
                      <View style={styles.loadingOverlay}>
                        <ActivityIndicator size="large" color={Colors.white} />
                        <Text style={styles.loadingText}>Checking in…</Text>
                      </View>
                    )}
                  </Animated.View>

                  <Text style={styles.cameraHint}>
                    {scanState === 'scanning'
                      ? 'Align the QR code within the frame'
                      : scanState === 'loading'
                      ? 'Processing…'
                      : ''}
                  </Text>
                </View>
              </View>
            )}
          </View>

          {/* Result card */}
          {(scanState === 'success' || scanState === 'error') && (
            <Animated.View
              style={[
                styles.resultCard,
                scanState === 'success' ? styles.resultSuccess : styles.resultError,
                { transform: [{ scale: resultScale }], opacity: resultOpacity },
              ]}
            >
              <View style={styles.resultIconRow}>
                <Ionicons
                  name={scanState === 'success' ? 'checkmark-circle' : 'alert-circle'}
                  size={28}
                  color={scanState === 'success' ? '#16a34a' : '#dc2626'}
                />
                <Text
                  style={[
                    styles.resultTitle,
                    { color: scanState === 'success' ? '#16a34a' : '#dc2626' },
                  ]}
                >
                  {scanState === 'success' ? 'Checked In!' : 'Error'}
                </Text>
              </View>
              <Text style={styles.resultMessage}>{resultMessage}</Text>

              <Pressable
                style={({ pressed }) => [
                  styles.scanAgainBtn,
                  pressed && styles.scanBtnPressed,
                ]}
                onPress={handleScanAgain}
              >
                <Ionicons name="scan-outline" size={16} color={Colors.white} style={{ marginRight: 6 }} />
                <Text style={styles.scanBtnText}>Scan Next</Text>
              </Pressable>
            </Animated.View>
          )}
        </View>
      </Modal>
    </ScrollView>
  );
}

const VIEWFINDER_SIZE = 240;
const CORNER_SIZE = 28;
const CORNER_THICKNESS = 4;
const CORNER_RADIUS = 8;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.lightPinkBg },
  content: {  gap: 12 },

  // ── Header card ──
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
  headerTop: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 14 },
  headerIconBadge: {
    width: 48, height: 48, borderRadius: 14,
    backgroundColor: Colors.maroonPrimary,
    alignItems: 'center', justifyContent: 'center', flexShrink: 0,
  },
  headerTextBlock: { flex: 1, gap: 2 },
  headerEyebrow: { fontSize: 11, fontWeight: '600', color: Colors.maroonMid, textTransform: 'uppercase', letterSpacing: 0.8 },
  headerTitle: { fontSize: 24, fontWeight: '800', color: Colors.maroonPrimary },
  divider: { height: 1, backgroundColor: Colors.borderPink, marginBottom: 12 },
  headerSubtitle: { fontSize: 13, color: Colors.maroonMid, lineHeight: 19 },

  // ── Scan CTA card ──
  scanCard: {
    backgroundColor: Colors.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Colors.borderPink,
    padding: 28,
    alignItems: 'center',
    overflow: 'hidden',
    position: 'relative',
    ...Platform.select({
      ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.07, shadowRadius: 10 },
      android: { elevation: 3 },
    }),
  },
  ringOuter: {
    position: 'absolute', top: -60, right: -60,
    width: 160, height: 160, borderRadius: 80,
    backgroundColor: Colors.maroonPrimary,
    opacity: 0.05,
  },
  ringInner: {
    position: 'absolute', top: -30, right: -30,
    width: 90, height: 90, borderRadius: 45,
    backgroundColor: Colors.maroonPrimary,
    opacity: 0.07,
  },
  qrIconCircle: {
    width: 80, height: 80, borderRadius: 24,
    backgroundColor: '#FDF0F5',
    borderWidth: 1.5, borderColor: Colors.borderPink,
    alignItems: 'center', justifyContent: 'center',
    marginBottom: 16,
  },
  scanCardTitle: { fontSize: 18, fontWeight: '800', color: Colors.maroonPrimary, marginBottom: 8 },
  scanCardBody: { fontSize: 13, color: Colors.maroonMid, textAlign: 'center', lineHeight: 19, marginBottom: 22, maxWidth: 260 },
  scanBtn: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.maroonPrimary,
    paddingVertical: 13, paddingHorizontal: 28,
    borderRadius: 14,
    ...Platform.select({
      ios: { shadowColor: Colors.maroonPrimary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.35, shadowRadius: 10 },
      android: { elevation: 5 },
    }),
  },
  scanBtnPressed: { opacity: 0.82, transform: [{ scale: 0.97 }] },
  scanBtnText: { color: Colors.white, fontWeight: '700', fontSize: 14 },

  // ── Tip card ──
  tipCard: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 8,
    backgroundColor: '#FDF6FA',
    borderRadius: 14, borderWidth: 1, borderColor: Colors.borderPink,
    padding: 14,
  },
  tipText: { flex: 1, fontSize: 12, color: Colors.maroonMid, lineHeight: 18 },

  // ── Modal ──
  modalContainer: {
    flex: 1,
    backgroundColor: Colors.lightPinkBg,
  },
  modalHandle: {
    width: 40, height: 4, borderRadius: 2,
    backgroundColor: Colors.borderPink,
    alignSelf: 'center', marginTop: 12, marginBottom: 4,
  },
  modalHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingVertical: 14,
  },
  modalTitle: { fontSize: 20, fontWeight: '800', color: Colors.maroonPrimary },
  closeBtn: {
    width: 36, height: 36, borderRadius: 10,
    backgroundColor: '#FDF0F5',
    borderWidth: 1, borderColor: Colors.borderPink,
    alignItems: 'center', justifyContent: 'center',
  },

  // ── Camera area ──
  cameraWrapper: { flex: 1 },
  cameraContainer: { flex: 1, backgroundColor: '#000', position: 'relative' },
  cameraOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.45)',
  },

  // ── Viewfinder ──
  viewfinder: {
    width: VIEWFINDER_SIZE,
    height: VIEWFINDER_SIZE,
    position: 'relative',
    overflow: 'hidden',
  },
  corner: {
    position: 'absolute',
    width: CORNER_SIZE, height: CORNER_SIZE,
  },
  cornerTL: {
    top: 0, left: 0,
    borderTopWidth: CORNER_THICKNESS, borderLeftWidth: CORNER_THICKNESS,
    borderColor: Colors.white, borderTopLeftRadius: CORNER_RADIUS,
  },
  cornerTR: {
    top: 0, right: 0,
    borderTopWidth: CORNER_THICKNESS, borderRightWidth: CORNER_THICKNESS,
    borderColor: Colors.white, borderTopRightRadius: CORNER_RADIUS,
  },
  cornerBL: {
    bottom: 0, left: 0,
    borderBottomWidth: CORNER_THICKNESS, borderLeftWidth: CORNER_THICKNESS,
    borderColor: Colors.white, borderBottomLeftRadius: CORNER_RADIUS,
  },
  cornerBR: {
    bottom: 0, right: 0,
    borderBottomWidth: CORNER_THICKNESS, borderRightWidth: CORNER_THICKNESS,
    borderColor: Colors.white, borderBottomRightRadius: CORNER_RADIUS,
  },
  scanLine: {
    position: 'absolute', left: 6, right: 6,
    height: 2,
    backgroundColor: Colors.maroonPrimary,
    borderRadius: 1,
    opacity: 0.9,
    shadowColor: Colors.maroonPrimary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 6,
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: 4,
    gap: 10,
  },
  loadingText: { color: Colors.white, fontSize: 13, fontWeight: '600' },
  cameraHint: {
    marginTop: 20,
    color: 'rgba(255,255,255,0.75)',
    fontSize: 13, fontWeight: '500',
    textAlign: 'center',
  },

  // ── Permission box ──
  permissionBox: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    padding: 32, gap: 14,
    backgroundColor: Colors.lightPinkBg,
  },
  permissionText: {
    fontSize: 14, color: Colors.maroonMid,
    textAlign: 'center', lineHeight: 20,
  },

  // ── Result card ──
  resultCard: {
    margin: 16,
    borderRadius: 20, borderWidth: 1,
    padding: 20,
    ...Platform.select({
      ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.1, shadowRadius: 12 },
      android: { elevation: 4 },
    }),
  },
  resultSuccess: { backgroundColor: '#f0fdf4', borderColor: '#bbf7d0' },
  resultError: { backgroundColor: '#fff1f2', borderColor: '#fecdd3' },
  resultIconRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  resultTitle: { fontSize: 18, fontWeight: '800' },
  resultMessage: { fontSize: 14, color: '#374151', lineHeight: 20, marginBottom: 18 },
  scanAgainBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    backgroundColor: Colors.maroonPrimary,
    paddingVertical: 12, borderRadius: 12,
    ...Platform.select({
      ios: { shadowColor: Colors.maroonPrimary, shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.3, shadowRadius: 8 },
      android: { elevation: 4 },
    }),
  },
  webInputRow: {
    width: '100%',
    gap: 12,
    marginTop: 4,
  },
  webInput: {
    width: '100%',
    borderWidth: 1,
    borderColor: Colors.maroonMid,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    color: Colors.maroonPrimary,
    backgroundColor: Colors.white,
  },
});