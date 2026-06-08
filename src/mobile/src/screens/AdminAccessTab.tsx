import React, { useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Platform,
} from 'react-native';

import { Colors } from '../constants/theme';
import { apiFetchAdmin } from '../constants/api';
import { useAuth } from '../contexts/AuthContext';
import { ErrorBanner } from './AdminSharedComponents';
import type { AdminAccessUser } from './adminTypes';

type Props = {
  admins: AdminAccessUser[];
  adminRequests: AdminAccessUser[];
  currentUserEmail: string;
  onReload: () => Promise<void>;
};

export default function AdminAccessTab({
  admins,
  adminRequests,
  currentUserEmail,
  onReload,
}: Props) {
  const { forceLogout } = useAuth();

  const [actioningId, setActioningId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleAction = async (
    targetUserId: number,
    action: 'approve' | 'deny' | 'revoke',
  ) => {
    setError(null);
    setActioningId(targetUserId);

    try {
      const res = await apiFetchAdmin(
        `/api/auth/admin-access/${targetUserId}/${action}`,
        { method: 'POST' },
      );

      if (res.status === 401) {
        await forceLogout();
        return;
      }

      if (!res.ok) throw new Error();

      await onReload();
    } catch {
      setError('Failed to update admin access. Please retry.');
    } finally {
      setActioningId(null);
    }
  };

  const getDisplayName = (user: AdminAccessUser) =>
    user.preferred_name?.trim() ||
    (user.first_name?.trim()
      ? `${user.first_name} ${user.last_name || ''}`.trim()
      : '') ||
    user.email.split('@')[0];

  return (
    <View style={styles.wrap}>
      {/* Hero / Welcome Card */}
      <View style={styles.welcomeCard}>
        <View style={styles.headerRow}>
          <View style={styles.headerIconBadge}>
            <Ionicons name="key" size={22} color={Colors.white} />
          </View>

          <View style={styles.headerTextStack}>
            <Text style={styles.welcomeGreeting}>Admin Tools</Text>
            <Text style={styles.welcomeTitle}>Admin Access</Text>
          </View>
        </View>

        <View style={styles.divider} />

        <Text style={styles.welcomeSubtitle}>Manage current admins</Text>

        <View style={styles.chipRow}>
          {/* Chip counters can be uncommented here */}
        </View>
      </View>

      {error && <ErrorBanner message={error} />}

      {/* Current Admins */}
      <Text style={styles.sectionLabel}>Current Admins</Text>
      <View style={styles.glanceCard}>
        {admins.length === 0 ? (
          <Text style={styles.mutedText}>No active admins found.</Text>
        ) : (
          <View style={styles.adminList}>
            {admins.map((admin) => {
              const displayName = getDisplayName(admin);
              const isSelf = admin.email.toLowerCase() === currentUserEmail.toLowerCase();
              const isBusy = actioningId === admin.id;

              return (
                <View key={admin.id} style={styles.adminRow}>
                  <View style={styles.adminInfo}>
                    <Text style={styles.adminName}>{displayName}</Text>
                    <Text style={styles.adminEmail} numberOfLines={1}>
                      {admin.email}
                    </Text>
                  </View>

                  <TouchableOpacity
                    style={[
                      styles.revokeBtn,
                      (isSelf || isBusy) && styles.disabledBtn,
                    ]}
                    disabled={isSelf || isBusy}
                    onPress={() => {
                      if (admin.id != null) {
                        handleAction(admin.id, 'revoke');
                      }
                    }}
                  >
                    <Text style={styles.revokeBtnText}>
                      {isBusy ? 'Removing…' : isSelf ? 'You' : 'Revoke'}
                    </Text>
                  </TouchableOpacity>
                </View>
              );
            })}
          </View>
        )}
      </View>

      {/* Pending Access Requests */}
      <Text style={styles.sectionLabel}>Pending Access Requests</Text>
      <View style={styles.glanceCard}>
        {adminRequests.length === 0 ? (
          <Text style={styles.mutedText}>No pending requests.</Text>
        ) : (
          <View style={styles.requestList}>
            {adminRequests.map((req) => {
              const displayName = getDisplayName(req);
              const isBusy = actioningId === req.id;

              return (
                <View key={req.id} style={styles.requestRow}>
                  <View style={styles.requestInfo}>
                    <Text style={styles.requestName}>{displayName}</Text>
                    <Text style={styles.requestEmail} numberOfLines={1}>
                      {req.email}
                    </Text>
                  </View>

                  <View style={styles.requestActions}>
                    <TouchableOpacity
                      style={[
                        styles.approveBtn,
                        isBusy && styles.disabledBtn,
                      ]}
                      disabled={isBusy}
                      onPress={() => {
                        if (req.id != null) {
                          handleAction(req.id, 'approve');
                        }
                      }}
                    >
                      <Text style={styles.approveBtnText}>
                        {isBusy ? 'Updating…' : 'Approve'}
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.denyBtn,
                        isBusy && styles.disabledBtn,
                      ]}
                      disabled={isBusy}
                      onPress={() => {
                        if (req.id != null) {
                          handleAction(req.id, 'deny');
                        }
                      }}
                    >
                      <Text style={styles.denyBtnText}>Deny</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // ── Layout ──
  wrap: {
    gap: 16,
    paddingBottom: 32,
  },

  // ── Welcome / Hero Card ──
  welcomeCard: {
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.borderPink,
    borderRadius: 20,
    padding: 20,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.07,
        shadowRadius: 10,
      },
      android: { elevation: 3 },
    }),
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  headerTextStack: {
    flex: 1,
    justifyContent: 'center',
  },
  headerIconBadge: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: Colors.maroonPrimary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  welcomeGreeting: {
    fontSize: 12,
    color: Colors.maroonMid,
    fontWeight: '500',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  welcomeTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: Colors.maroonPrimary,
    marginTop: -2,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.borderPink,
    marginVertical: 16,
  },
  welcomeSubtitle: {
    fontSize: 13,
    color: Colors.maroonMid,
    lineHeight: 18,
  },
  chipRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },

  // ── Section Labels ──
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.maroonMid,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 6,
    marginLeft: 4,
  },

  // ── Content Cards ──
  glanceCard: {
    backgroundColor: Colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.borderPink,
    padding: 16,
    gap: 12,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.06,
        shadowRadius: 6,
      },
      android: { elevation: 2 },
    }),
  },
  mutedText: {
    color: '#666',
    fontSize: 14,
    textAlign: 'center',
    paddingVertical: 20,
  },

  // ── List Items ──
  adminList: { gap: 10 },
  adminRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 4,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderPink,
  },
  adminInfo: { flex: 1, gap: 2 },
  adminName: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.maroonPrimary,
  },
  adminEmail: {
    fontSize: 13,
    color: Colors.maroonMid,
  },
  revokeBtn: {
    backgroundColor: Colors.maroonPrimary,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  revokeBtnText: {
    color: Colors.white,
    fontWeight: '700',
    fontSize: 13,
  },

  requestList: { gap: 12 },
  requestRow: {
    borderWidth: 1,
    borderColor: Colors.borderPinkMid,
    borderRadius: 14,
    padding: 14,
    backgroundColor: Colors.lightPinkBg,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  requestInfo: { flex: 1, gap: 3 },
  requestName: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.maroonPrimary,
  },
  requestEmail: {
    fontSize: 13,
    color: Colors.maroonMid,
  },
  requestActions: {
    flexDirection: 'row',
    gap: 10,
  },
  approveBtn: {
    backgroundColor: Colors.maroonPrimary,
    borderRadius: 12,
    paddingHorizontal: 18,
    paddingVertical: 10,
    minWidth: 90,
    alignItems: 'center',
  },
  approveBtnText: {
    color: Colors.white,
    fontWeight: '700',
    fontSize: 13,
  },
  denyBtn: {
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.borderPinkMid,
    borderRadius: 12,
    paddingHorizontal: 18,
    paddingVertical: 10,
    minWidth: 70,
    alignItems: 'center',
  },
  denyBtnText: {
    color: Colors.maroonPrimary,
    fontWeight: '700',
    fontSize: 13,
  },

  disabledBtn: {
    opacity: 0.55,
  },
});