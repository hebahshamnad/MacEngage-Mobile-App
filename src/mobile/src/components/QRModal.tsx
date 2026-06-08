import React from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { Colors } from '../constants/theme';

interface QRModalProps {
  visible: boolean;
  onClose: () => void;
  qrValue: string;
  isNewRegistration?: boolean;
}

export default function QRModal({
  visible,
  onClose,
  qrValue,
  isNewRegistration = false,
}: QRModalProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.container}>
          <Text style={styles.title}>
            {isNewRegistration
              ? 'Registration Successful!'
              : 'Your QR Code'}
          </Text>
          <Text style={styles.subtitle}>
            {isNewRegistration
              ? 'Show this QR code at the event for check-in.'
              : 'Present this QR code at the event entrance.'}
          </Text>

          <View style={styles.qrContainer}>
            {qrValue ? (
              <QRCode
                value={qrValue}
                size={200}
                color={Colors.maroonPrimary}
                backgroundColor={Colors.white}
              />
            ) : (
              <Text style={styles.noQr}>No QR code available</Text>
            )}
          </View>

          <TouchableOpacity style={styles.button} onPress={onClose}>
            <Text style={styles.buttonText}>Close</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  container: {
    backgroundColor: Colors.white,
    borderRadius: 24,
    padding: 28,
    width: '100%',
    maxWidth: 360,
    alignItems: 'center',
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: Colors.maroonPrimary,
    marginBottom: 8,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    color: Colors.maroonMid,
    textAlign: 'center',
    marginBottom: 20,
  },
  qrContainer: {
    // backgroundColor: Colors.lightPinkBg,
    // borderRadius: 16,
    padding: 24,
    marginBottom: 20,
  },
  noQr: {
    color: Colors.gray600,
    fontSize: 14,
  },
  button: {
    backgroundColor: Colors.maroonPrimary,
    borderRadius: 999,
    paddingVertical: 14,
    paddingHorizontal: 40,
    width: '100%',
    alignItems: 'center',
  },
  buttonText: {
    color: Colors.white,
    fontWeight: '700',
    fontSize: 16,
  },
});
