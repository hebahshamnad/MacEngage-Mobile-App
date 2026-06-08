import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Switch,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { apiFetch } from '../constants/api';
import { Colors } from '../constants/theme';
import { MyEventsStackParamList } from '../navigation/AppNavigator';

type Props = {
  navigation: NativeStackNavigationProp<MyEventsStackParamList, 'Feedback'>;
  route: RouteProp<MyEventsStackParamList, 'Feedback'>;
};

export default function FeedbackScreen({ navigation, route }: Props) {
  const { eventId } = route.params;
  const [eventName, setEventName] = useState('this event');
  const [eventDate, setEventDate] = useState<string | null>(null);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [willingToFollowup, setWillingToFollowup] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    const fetchEvent = async () => {
      try {
        const res = await apiFetch(`/api/users/me/registrations/${eventId}`);
        if (!res.ok) throw new Error('Failed to load event');
        const data = await res.json();
        setEventName(data?.event?.name || 'this event');
        setEventDate(data?.event?.date || null);
      } catch {
        setError('Unable to load event details for feedback.');
      } finally {
        setLoading(false);
      }
    };
    fetchEvent();
  }, [eventId]);

  const isPastEvent = eventDate ? new Date(eventDate).getTime() < Date.now() : false;

  const onSubmit = async () => {
    setError('');
    setSuccess('');

    if (!isPastEvent) {
      setError('Feedback is only available after the event has finished.');
      return;
    }
    if (!rating) {
      setError('Please select a star rating before submitting.');
      return;
    }

    const normalizedComment = comment.trim().length > 0 ? comment.trim() : '0';
    if (normalizedComment.length > 2000) {
      setError('Feedback text is too long.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiFetch(`/api/events/${eventId}/feedback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rating, comment: normalizedComment, willingToFollowup }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload?.error || 'Failed to submit feedback');
      setSuccess('Feedback submitted successfully.');
      setTimeout(() => navigation.goBack(), 700);
    } catch (err: any) {
      setError(err?.message || 'Failed to submit feedback.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.card}>
        <Text style={styles.title}>Event Feedback</Text>
        <Text style={styles.subtitle}>Help us improve future MES events</Text>

        <Text style={styles.question}>
          How would you rate your experience at {eventName}?
        </Text>

        {/* Star Rating */}
        <View style={styles.stars}>
          {[1, 2, 3, 4, 5].map((star) => (
            <TouchableOpacity key={star} onPress={() => setRating(star)}>
              <Ionicons
                name={star <= rating ? 'star' : 'star-outline'}
                size={36}
                color={star <= rating ? '#C25A94' : '#E7BFD5'}
              />
            </TouchableOpacity>
          ))}
        </View>

        <TextInput
          style={styles.textarea}
          placeholder="Tell us what you liked or what we could improve on"
          placeholderTextColor={Colors.borderPinkMid}
          multiline
          value={comment}
          onChangeText={setComment}
        />

        <View style={styles.followupRow}>
          <Switch
            value={willingToFollowup}
            onValueChange={setWillingToFollowup}
            trackColor={{ true: Colors.maroonPrimary, false: '#ccc' }}
            thumbColor={Colors.white}
          />
          <Text style={styles.followupText}>
            I'm open to being contacted for follow-up feedback
          </Text>
        </View>

        {error ? <Text style={styles.errorText}>{error}</Text> : null}
        {success ? <Text style={styles.successText}>{success}</Text> : null}
        {loading ? (
          <ActivityIndicator color={Colors.maroonPrimary} style={{ marginTop: 10 }} />
        ) : null}

        {/* ── Buttons ── */}
        <View style={styles.buttonRow}>
          <TouchableOpacity
            style={styles.cancelBtn}
            onPress={() => navigation.goBack()}
            activeOpacity={0.7}
          >
            <Text style={styles.cancelBtnText}>Cancel</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.submitBtn, (submitting || loading || !isPastEvent) && styles.disabled]}
            onPress={onSubmit}
            disabled={submitting || loading || !isPastEvent}
            activeOpacity={0.85}
          >
            {submitting ? (
              <ActivityIndicator size="small" color={Colors.white} />
            ) : (
              <Text style={styles.submitBtnText}>Submit Feedback</Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#B9B2B8' },
  content: { padding: 16, paddingBottom: 40, justifyContent: 'center', flexGrow: 1 },
  card: {
    backgroundColor: Colors.white, borderRadius: 24, padding: 24,
    shadowColor: '#000', shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15, shadowRadius: 16, elevation: 6,
  },
  title: { fontSize: 24, fontWeight: '800', color: Colors.maroonPrimary, textAlign: 'center' },
  subtitle: { fontSize: 14, color: Colors.maroonMid, textAlign: 'center', marginTop: 6, marginBottom: 16 },
  question: { fontSize: 16, fontWeight: '600', color: Colors.maroonPrimary, textAlign: 'center', marginBottom: 12 },
  stars: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginBottom: 16 },
  textarea: {
    borderWidth: 1, borderColor: '#E8C4D7', borderRadius: 14,
    padding: 14, fontSize: 14, color: Colors.textDark, minHeight: 100,
    textAlignVertical: 'top', marginBottom: 14,
  },
  followupRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    borderWidth: 1, borderColor: '#E8C4D7', borderStyle: 'dashed',
    backgroundColor: '#F8EFF4', borderRadius: 14, padding: 12, marginBottom: 14,
  },
  followupText: { flex: 1, fontSize: 14, color: Colors.maroonPrimary },
  errorText: { color: Colors.error, fontSize: 14, textAlign: 'center', marginBottom: 10 },
  successText: { color: Colors.success, fontSize: 14, textAlign: 'center', marginBottom: 10 },

  // ── Fixed button styles ──
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 4,
  },
  cancelBtn: {
    flex: 1,
    height: 48,
    borderWidth: 1.5,
    borderColor: '#E8C4D7',
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    color: Colors.maroonPrimary,
    fontWeight: '600',
    fontSize: 15,
    lineHeight: 20,
  },
  submitBtn: {
    flex: 2,
    height: 48,
    backgroundColor: Colors.maroonPrimary,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitBtnText: {
    color: Colors.white,
    fontWeight: '600',
    fontSize: 15,
    lineHeight: 20,
  },
  disabled: { opacity: 0.6 },
});