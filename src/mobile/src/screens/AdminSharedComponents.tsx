import React, { useState } from 'react';
import {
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
import { Colors } from '../constants/theme';
import type { SelectOption } from './adminTypes';

// ─── Section Header ───────────────────────────────────────────────────────────

export function SectionHeader({ label, icon }: { label: string; icon?: string }) {
  return (
    <View style={styles.sectionHeaderRow}>
      {icon && (
        <Ionicons name={icon as any} size={13} color={Colors.maroonMid} style={{ marginRight: 5 }} />
      )}
      <Text style={styles.sectionHeaderText}>{label}</Text>
    </View>
  );
}

// ─── Field ────────────────────────────────────────────────────────────────────

export function Field({
  label,
  value,
  editable,
  placeholder,
  error,
  helperText,
  isLast,
  multiline,
  onChangeText,
}: {
  label: string;
  value: string;
  editable: boolean;
  placeholder?: string;
  error?: string;
  helperText?: string;
  isLast?: boolean;
  multiline?: boolean;
  onChangeText?: (v: string) => void;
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
          multiline={multiline}
          numberOfLines={multiline ? 3 : 1}
          style={[
            styles.fieldInput,
            multiline && styles.fieldInputMultiline,
            !!error && styles.fieldInputError,
          ]}
        />
      ) : (
        <Text style={[styles.fieldValue, !value && styles.fieldValueEmpty]}>
          {value || (placeholder || '—')}
        </Text>
      )}
      {helperText ? <Text style={styles.fieldHelper}>{helperText}</Text> : null}
      {error ? <Text style={styles.fieldError}>{error}</Text> : null}
    </View>
  );
}

// ─── Select Field ─────────────────────────────────────────────────────────────

export function SelectField({
  label,
  value,
  editable,
  error,
  helperText,
  options,
  isLast,
  onChange,
}: {
  label: string;
  value: string;
  editable: boolean;
  error?: string;
  helperText?: string;
  options: SelectOption[];
  isLast?: boolean;
  onChange: (v: string) => void;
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

// ─── Consent Switch Row ───────────────────────────────────────────────────────

export function ConsentSwitchRow({
  value,
  editable,
  onChange,
}: {
  value: boolean;
  editable: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <View style={styles.switchRow}>
      <View style={styles.switchLabelBlock}>
        <Text style={styles.fieldLabel}>Media Consent</Text>
        <Text style={styles.fieldHelper}>Allow photos/videos at events</Text>
      </View>
      <View style={styles.switchRight}>
        <View style={[styles.consentBadge, value && styles.consentBadgeOn]}>
          <Text style={[styles.consentBadgeText, value && styles.consentBadgeTextOn]}>
            {value ? 'Given' : 'Not given'}
          </Text>
        </View>
        <Switch
          value={value}
          onValueChange={onChange}
          disabled={!editable}
          trackColor={{ true: Colors.maroonPrimary, false: '#e2d4da' }}
          thumbColor={Colors.white}
        />
      </View>
    </View>
  );
}

// ─── Toast ────────────────────────────────────────────────────────────────────

export function Toast({ toast }: { toast: { type: 'success' | 'error'; message: string } }) {
  return (
    <View style={toast.type === 'success' ? styles.successBox : styles.errorBox}>
      <Ionicons
        name={toast.type === 'success' ? 'checkmark-circle-outline' : 'alert-circle-outline'}
        size={16}
        color={toast.type === 'success' ? '#166534' : '#b91c1c'}
      />
      <Text style={toast.type === 'success' ? styles.successText : styles.toastErrorText}>
        {toast.message}
      </Text>
    </View>
  );
}

// ─── Error Banner ─────────────────────────────────────────────────────────────

export function ErrorBanner({ message }: { message: string }) {
  return (
    <View style={styles.errorBanner}>
      <Text style={styles.errorBannerText}>{message}</Text>
    </View>
  );
}

// ─── Section Card ─────────────────────────────────────────────────────────────

export function SectionCard({ children }: { children: React.ReactNode }) {
  return <View style={styles.sectionCard}>{children}</View>;
}

// ─── Profile Action Row ───────────────────────────────────────────────────────

export function ProfileActionRow({
  isEditing,
  isSaving,
  onEdit,
  onCancel,
  onSave,
}: {
  isEditing: boolean;
  isSaving: boolean;
  onEdit: () => void;
  onCancel: () => void;
  onSave: () => void;
}) {
  return (
    <View style={styles.actionRow}>
      {isEditing ? (
        <>
          <TouchableOpacity style={styles.cancelBtn} onPress={onCancel}>
            <Text style={styles.cancelBtnText}>Cancel</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.saveBtn, isSaving && styles.disabledBtn]}
            onPress={onSave}
            disabled={isSaving}
            activeOpacity={0.75}
          >
            <Ionicons name="checkmark" size={15} color={Colors.white} />
            <Text style={styles.saveBtnText}>{isSaving ? 'Saving…' : 'Save Changes'}</Text>
          </TouchableOpacity>
        </>
      ) : (
        <TouchableOpacity style={styles.editBtn} onPress={onEdit} activeOpacity={0.75}>
          <Ionicons name="pencil-outline" size={14} color={Colors.white} />
          <Text style={styles.editBtnText}>Edit Profile</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

// ─── Metric Bar ───────────────────────────────────────────────────────────────

export function MetricBar({
  label,
  percent,
  rightText,
}: {
  label: string;
  percent: number;
  rightText: string;
}) {
  const safePercent = Math.max(0, Math.min(100, percent));
  return (
    <View style={styles.metricWrap}>
      <View style={styles.metricRow}>
        <Text style={styles.metricLabel}>{label}</Text>
        <Text style={styles.metricValue}>{rightText}</Text>
      </View>
      <View style={styles.metricTrack}>
        <View style={[styles.metricFill, { width: `${safePercent}%` as any }]} />
      </View>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

export const sharedStyles = StyleSheet.create({
  // re-exported for screens that need the modal sheet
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
    alignSelf: 'center' as const,
    width: 36,
    height: 4,
    borderRadius: 99,
    backgroundColor: Colors.borderPinkMid,
    marginBottom: 4,
  },
  modalTitle: {
    fontSize: 15,
    fontWeight: '700' as const,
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
    fontWeight: '500' as const,
  },
  modalOptionTextSelected: {
    fontWeight: '700' as const,
  },
});

const styles = StyleSheet.create({
  // Section header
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

  // Section card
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

  // Fields
  fieldWrap: {
    paddingHorizontal: 14,
    paddingTop: 11,
    paddingBottom: 11,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderPink,
    gap: 4,
  },
  fieldWrapLast: { borderBottomWidth: 0 },
  fieldLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.maroonMid,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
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
  fieldInputMultiline: {
    minHeight: 72,
    textAlignVertical: 'top',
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

  // Switch row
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
  consentBadgeTextOn: { color: Colors.maroonPrimary },

  // Toast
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

  // Error banner (no icon variant)
  errorBanner: {
    borderWidth: 1,
    borderColor: '#fca5a5',
    backgroundColor: '#fef2f2',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
  },
  errorBannerText: { color: '#b91c1c', fontSize: 13, fontWeight: '600' },

  // Action row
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

  // Metric bar
  metricWrap: { gap: 6 },
  metricRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  metricLabel: { color: Colors.maroonPrimary, fontSize: 13, fontWeight: '700' },
  metricValue: { color: Colors.maroonMid, fontSize: 12, fontWeight: '600' },
  metricTrack: {
    height: 10,
    borderRadius: 999,
    backgroundColor: '#ecd9e2',
    overflow: 'hidden',
  },
  metricFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: Colors.maroonMid,
  },

  // Modal sheet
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
  modalOptionSelected: { backgroundColor: Colors.lightPinkBg },
  modalOptionText: { color: Colors.maroonPrimary, fontSize: 14, fontWeight: '500' },
  modalOptionTextSelected: { fontWeight: '700' },
});
