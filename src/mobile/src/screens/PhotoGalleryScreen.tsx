import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  Image,
  StyleSheet,
  ActivityIndicator,
  Dimensions,
  TouchableOpacity,
} from 'react-native';
import { RouteProp } from '@react-navigation/native';
import { apiFetch } from '../constants/api';
import { formatDateEST } from '../lib/dateUtils';
import { Colors } from '../constants/theme';
import { MyEventsStackParamList } from '../navigation/AppNavigator';

const { width } = Dimensions.get('window');
const IMAGE_SIZE = (width - 48 - 12) / 3;

type Props = {
  route: RouteProp<MyEventsStackParamList, 'PhotoGallery'>;
};

export default function PhotoGalleryScreen({ route }: Props) {
  const { eventId } = route.params;
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchEvent = async () => {
      try {
        const res = await apiFetch(`/api/users/me/registrations/${eventId}`);
        if (!res.ok) throw new Error('Failed to fetch event');
        setData(await res.json());
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchEvent();
  }, [eventId]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={Colors.maroonPrimary} />
      </View>
    );
  }

  if (!data?.event || !data?.registration) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>Event not found.</Text>
      </View>
    );
  }

  const { event, registration } = data;
  const formattedDate = formatDateEST(event.date, {
    year: 'numeric', month: 'long', day: 'numeric',
  });

  const galleryImages: string[] = registration.photos || [
    'https://picsum.photos/seed/event1/400/300',
    'https://picsum.photos/seed/event2/400/300',
    'https://picsum.photos/seed/event3/400/300',
    'https://picsum.photos/seed/event4/400/300',
    'https://picsum.photos/seed/event5/400/300',
    'https://picsum.photos/seed/event6/400/300',
  ];

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.headerCard}>
        <Text style={styles.headerTitle}>{event.name} Photo Gallery</Text>
        <Text style={styles.headerSubtitle}>
          {formattedDate}  |  {event.location}
        </Text>
      </View>

      <View style={styles.galleryCard}>
        <View style={styles.grid}>
          {galleryImages.map((img: string, i: number) => (
            <TouchableOpacity key={i} activeOpacity={0.8}>
              <Image source={{ uri: img }} style={styles.image} />
            </TouchableOpacity>
          ))}
        </View>
        {galleryImages.length === 0 && (
          <Text style={styles.emptyText}>No photos available yet.</Text>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.lightPinkBg },
  content: { padding: 16, paddingBottom: 40, gap: 16 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: Colors.lightPinkBg },
  errorText: { color: Colors.error, fontSize: 16 },
  headerCard: {
    backgroundColor: Colors.white, borderRadius: 16, padding: 18,
    borderWidth: 1, borderColor: Colors.borderPink,
  },
  headerTitle: { fontSize: 20, fontWeight: '800', color: Colors.maroonPrimary, marginBottom: 4 },
  headerSubtitle: { fontSize: 13, color: Colors.gray600 },
  galleryCard: {
    backgroundColor: Colors.pinkLight, borderWidth: 1, borderColor: '#fbcfe8',
    borderRadius: 16, padding: 12,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  image: {
    width: IMAGE_SIZE,
    height: IMAGE_SIZE * 0.75,
    borderRadius: 10,
    backgroundColor: Colors.borderPink,
  },
  emptyText: {
    textAlign: 'center',
    color: Colors.gray600,
    paddingVertical: 20,
  },
});
