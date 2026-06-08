import React, { useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Image,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { RouteProp } from '@react-navigation/native';
import { apiFetch } from '../constants/api';
import { Colors } from '../constants/theme';
import { MyEventsStackParamList } from '../navigation/AppNavigator';

interface Track {
  id?: string | number;
  name: string;
  artist: string;
  album?: string;
  image?: string;
  popularity?: number;
}

interface SongRequest {
  id: number;
  trackName: string;
  artistName: string;
  albumName?: string;
  requestedBy: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
  albumArt?: string | null;
}

type Props = {
  route: RouteProp<MyEventsStackParamList, 'RequestSongs'>;
};

export default function RequestSongsScreen({ route }: Props) {
  const { eventId } = route.params;
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Track[]>([]);
  const [trendingTracks, setTrendingTracks] = useState<Track[]>([]);
  const [searching, setSearching] = useState(false);
  const [loadingTrending, setLoadingTrending] = useState(true);
  const [requestedSongs, setRequestedSongs] = useState<SongRequest[]>([]);
  const [loadingRequests, setLoadingRequests] = useState(true);
  const [eventName, setEventName] = useState('');
  const [apiError, setApiError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [expandedRequests, setExpandedRequests] = useState(false);
  const [expandedTrending, setExpandedTrending] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (successMessage) {
      const t = setTimeout(() => setSuccessMessage(''), 3000);
      return () => clearTimeout(t);
    }
  }, [successMessage]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const eventRes = await apiFetch(`/api/events/${eventId}`);
        if (eventRes.ok) {
          const d = await eventRes.json();
          setEventName(d.name);
        }
        const trendingRes = await apiFetch('/api/itunes/trending');
        if (trendingRes.ok) {
          const d = await trendingRes.json();
          setTrendingTracks(d.tracks || []);
        }
        const reqRes = await apiFetch(`/api/events/${eventId}/song-requests`);
        if (reqRes.ok) setRequestedSongs(await reqRes.json());
      } catch (err) {
        console.error('Failed to load data:', err);
        setApiError('Error loading data.');
      } finally {
        setLoadingTrending(false);
        setLoadingRequests(false);
      }
    };
    fetchData();
  }, [eventId]);

  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults([]);
      setApiError('');
      return;
    }
    setSearching(true);
    setApiError('');

    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      try {
        const res = await apiFetch(`/api/itunes/search?query=${encodeURIComponent(searchQuery)}`);
        if (!res.ok) {
          const d = await res.json();
          setApiError(d.error || 'Search failed');
          setSearchResults([]);
        } else {
          const d = await res.json();
          setSearchResults(d.tracks?.length > 0 ? d.tracks : []);
          if (!d.tracks?.length) setApiError('No songs found.');
        }
      } catch {
        setApiError('Failed to search songs.');
      } finally {
        setSearching(false);
      }
    }, 500);

    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [searchQuery]);

  const isAlreadyRequested = (track: Track) =>
    requestedSongs.some(
      (r) =>
        r.trackName.toLowerCase() === track.name.toLowerCase() &&
        r.artistName.toLowerCase() === track.artist.toLowerCase()
    );

const getAvailableTrendingTracks = () => {
  const filtered = trendingTracks.filter(track => !isAlreadyRequested(track));
  if (!expandedTrending) {
    // Collapsed: show 0 tracks
    return [];
  }
  // Expanded: show up to 5
  return filtered.slice(0, 5);
};

const availableTrendingTracks = getAvailableTrendingTracks();
const totalFilteredTrending = trendingTracks.filter(track => !isAlreadyRequested(track)).length;
  const requestSong = async (track: Track) => {
    try {
      const res = await apiFetch(`/api/events/${eventId}/song-requests`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: 3,
          trackName: track.name,
          artistName: track.artist,
          albumName: track.album || '',
        }),
      });
      const d = await res.json();
      if (!res.ok) { setApiError(d.error || 'Failed to submit request.'); return; }
      setRequestedSongs([d, ...requestedSongs]);
      setSearchQuery('');
      setSearchResults([]);
      setApiError('');
      setSuccessMessage('Song requested!');
    } catch {
      setApiError('Error submitting request.');
    }
  };

  const deleteSongRequest = async (requestId: number) => {
    setDeletingId(requestId);
    try {
      const res = await apiFetch(`/api/events/${eventId}/song-requests/${requestId}`, { method: 'DELETE' });
      if (!res.ok) { setApiError('Failed to delete.'); return; }
      setRequestedSongs((p) => p.filter((r) => r.id !== requestId));
      setSuccessMessage('Song request deleted.');
    } catch {
      setApiError('Error deleting request.');
    } finally {
      setDeletingId(null);
    }
  };

  const renderTrack = (track: Track, idx: number, showRank = false) => (
    <View key={idx} style={styles.trackCard}>
      {showRank && <Text style={styles.rank}>#{idx + 1}</Text>}
      {track.image ? (
        <Image source={{ uri: track.image }} style={styles.trackImg} />
      ) : (
        <View style={[styles.trackImg, styles.trackImgPlaceholder]}>
          <Ionicons name="musical-notes" size={24} color={Colors.pink700} />
        </View>
      )}
      <View style={styles.trackInfo}>
        <Text style={styles.trackName} numberOfLines={1}>{track.name}</Text>
        <Text style={styles.trackArtist} numberOfLines={1}>{track.artist}</Text>
      </View>
      <TouchableOpacity
        style={[styles.reqBtn, isAlreadyRequested(track) && styles.reqBtnDisabled]}
        onPress={() => requestSong(track)}
        disabled={isAlreadyRequested(track)}
      >
        <Text style={[styles.reqBtnText, isAlreadyRequested(track) && styles.reqBtnTextDisabled]}>
          {isAlreadyRequested(track) ? 'Requested' : 'Request'}
        </Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Header */}
      <View style={styles.headerCard}>
        <Text style={styles.headerTitle}>{eventName}</Text>
        {/* {eventName ? <Text style={styles.headerSub}>for {eventName}</Text> : null} */}
      </View>

      {/* Search */}
      <View style={styles.section}>
        <View style={styles.searchRow}>
          {searching ? (
            <ActivityIndicator size="small" color={Colors.maroonPrimary} style={styles.searchIcon} />
          ) : (
            <Ionicons name="search" size={18} color={Colors.gray400} style={styles.searchIcon} />
          )}
          <TextInput
            style={styles.searchInput}
            placeholder="Search by song name or artist..."
            placeholderTextColor={Colors.borderPinkMid}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery ? (
            <TouchableOpacity onPress={() => { setSearchQuery(''); setSearchResults([]); }}>
              <Ionicons name="close-circle" size={20} color={Colors.gray400} />
            </TouchableOpacity>
          ) : null}
        </View>

        {apiError ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorBoxText}>{apiError}</Text>
            <TouchableOpacity onPress={() => setApiError('')}>
              <Ionicons name="close" size={16} color={Colors.error} />
            </TouchableOpacity>
          </View>
        ) : null}

        {searchResults.length > 0 && (
          <>
            <Text style={styles.resultsLabel}>Search Results ({searchResults.length})</Text>
            {searchResults.map((t, i) => renderTrack(t, i))}
          </>
        )}
      </View>

      {/* Trending */}
      {/* Trending */}
      {totalFilteredTrending > 0 && (
        <View style={styles.section}>
          <TouchableOpacity 
            style={styles.trendingHeader} 
            onPress={() => setExpandedTrending(!expandedTrending)}
            activeOpacity={0.7}
          >
            <Text style={styles.sectionTitle}>
              <Ionicons name="trending-up" size={18} color={Colors.maroonPrimary} /> Trending Songs
            </Text>
            <View style={styles.expandBadge}>
              {/* <Text style={styles.expandBadgeText}>
                {expandedTrending ? totalFilteredTrending : Math.min(totalFilteredTrending, 0)}
              </Text> */}
              <Ionicons
                name={expandedTrending ? 'chevron-up' : 'chevron-down'}
                size={16}
                color={Colors.maroonPrimary}
              />
            </View>
          </TouchableOpacity>

          {loadingTrending ? (
  <ActivityIndicator size="large" color={Colors.maroonPrimary} />
) : (
  availableTrendingTracks.map((t, i) => renderTrack(t, i, true))
)}
        </View>
      )}
      {/* Your Requests */}
      <View style={styles.section}>
        <View style={styles.requestsHeader}>
          <Text style={styles.sectionTitle}>Your Song Requests</Text>
          {requestedSongs.length > 0 && (
            <TouchableOpacity
              onPress={() => setExpandedRequests(!expandedRequests)}
              activeOpacity={0.7}
            >
              <View style={styles.expandBadge}>
                {/* <Text style={styles.expandBadgeText}>{requestedSongs.length}</Text> */}
                <Ionicons
                  name={expandedRequests ? 'chevron-up' : 'chevron-down'}
                  size={16}
                  color={Colors.maroonPrimary}
                />
              </View>
            </TouchableOpacity>
          )}
        </View>

        {successMessage ? (
          <View style={styles.successBox}>
            <Text style={styles.successBoxText}>{successMessage}</Text>
          </View>
        ) : null}

        {loadingRequests ? (
          <ActivityIndicator size="large" color={Colors.maroonPrimary} />
        ) : requestedSongs.length === 0 ? (
          <Text style={styles.emptyText}>No songs requested yet.</Text>
        ) : (
          <>
            {requestedSongs.slice(0, expandedRequests ? undefined : 5).map((req) => (
              <View key={req.id} style={styles.trackCard}>
                {req.albumArt ? (
                  <Image source={{ uri: req.albumArt }} style={styles.trackImg} />
                ) : (
                  <View style={[styles.trackImg, styles.trackImgPlaceholder]}>
                    <Ionicons name="musical-notes" size={24} color={Colors.pink700} />
                  </View>
                )}
                <View style={styles.trackInfo}>
                  <Text style={styles.trackName} numberOfLines={1}>{req.trackName}</Text>
                  <Text style={styles.trackArtist} numberOfLines={1}>{req.artistName}</Text>
                </View>
                <View style={styles.statusCol}>
                  <View style={[
                    styles.statusBadge,
                    req.status === 'approved' && styles.statusApproved,
                    req.status === 'rejected' && styles.statusRejected,
                  ]}>
                    <Text style={[
                      styles.statusText,
                      req.status === 'approved' && { color: '#15803d' },
                      req.status === 'rejected' && { color: Colors.error },
                    ]}>
                      {req.status.charAt(0).toUpperCase() + req.status.slice(1)}
                    </Text>
                  </View>
                  {req.status === 'pending' && (
                    <TouchableOpacity
                      onPress={() => deleteSongRequest(req.id)}
                      disabled={deletingId === req.id}
                      style={styles.deleteBtn}
                    >
                      {deletingId === req.id ? (
                        <ActivityIndicator size="small" color={Colors.error} />
                      ) : (
                        <Ionicons name="trash-outline" size={16} color={Colors.error} />
                      )}
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            ))}
            {!expandedRequests && requestedSongs.length > 5 && (
              <TouchableOpacity
                style={styles.showMoreBtn}
                onPress={() => setExpandedRequests(true)}
              >
                <Text style={styles.showMoreText}>Show {requestedSongs.length - 5} more</Text>
                <Ionicons name="chevron-down" size={16} color={Colors.maroonPrimary} />
              </TouchableOpacity>
            )}
          </>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.lightPinkBg },
  content: { padding: 16, paddingBottom: 40, gap: 16 },
  headerCard: {
    backgroundColor: Colors.maroonPrimary,
    borderRadius: 24,
    padding: 20,
    marginBottom: 6,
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
  headerTitle: { fontSize: 28, fontWeight: '800', color: Colors.white },
  headerSub: { fontSize: 13, color: 'rgba(255,255,255,0.8)', marginTop: 4 },
  section: {
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.borderPinkMid,
    borderRadius: 18,
    padding: 16,
    gap: 12,
    ...Platform.select({
      ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8 },
      android: { elevation: 2 },
    }),
  },
  requestsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  trendingHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: Colors.maroonPrimary, flex: 1 },
  expandBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.lightPinkBg,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: Colors.borderPink,
  },
  expandBadgeText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.maroonPrimary,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.borderPinkMid,
    borderRadius: 12,
    backgroundColor: Colors.white,
    paddingHorizontal: 10,
  },
  searchIcon: { marginRight: 6 },
  searchInput: { flex: 1, paddingVertical: 10, fontSize: 14, color: Colors.textDark },
  errorBox: {
    backgroundColor: '#fee2e2',
    borderWidth: 1,
    borderColor: '#fca5a5',
    borderRadius: 10,
    padding: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  errorBoxText: { color: Colors.error, fontSize: 13, flex: 1 },
  successBox: {
    backgroundColor: '#dcfce7',
    borderWidth: 1,
    borderColor: '#86efac',
    borderRadius: 10,
    padding: 12,
  },
  successBoxText: { color: '#15803d', fontSize: 13, fontWeight: '500' },
  resultsLabel: { fontSize: 15, fontWeight: '600', color: Colors.maroonPrimary },
  emptyText: { textAlign: 'center', color: Colors.gray600, paddingVertical: 16 },
  trackCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Colors.lightPinkBg,
    borderWidth: 1,
    borderColor: Colors.borderPink,
    borderRadius: 14,
    padding: 10,
  },
  rank: { fontWeight: '700', color: Colors.maroonPrimary, fontSize: 13, minWidth: 30, textAlign: 'center' },
  trackImg: { width: 48, height: 48, borderRadius: 10 },
  trackImgPlaceholder: { backgroundColor: Colors.pinkLight, justifyContent: 'center', alignItems: 'center' },
  trackInfo: { flex: 1 },
  trackName: { fontWeight: '600', color: Colors.maroonPrimary, fontSize: 14 },
  trackArtist: { fontSize: 12, color: Colors.gray600 },
  reqBtn: {
    backgroundColor: Colors.maroonPrimary,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  reqBtnDisabled: { backgroundColor: '#d1d5db' },
  reqBtnText: { color: Colors.white, fontWeight: '600', fontSize: 12 },
  reqBtnTextDisabled: { color: Colors.gray600 },
  statusCol: { alignItems: 'center', gap: 4 },
  statusBadge: {
    backgroundColor: '#fef9c3',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  statusApproved: { backgroundColor: '#dcfce7' },
  statusRejected: { backgroundColor: '#fee2e2' },
  statusText: { fontSize: 11, fontWeight: '600', color: '#a16207' },
  deleteBtn: { padding: 4 },
  showMoreBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.borderPink,
    marginHorizontal: -16,
    marginBottom: -16,
    borderBottomLeftRadius: 14,
    borderBottomRightRadius: 14,
    backgroundColor: Colors.lightPinkBg,
  },
  showMoreText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.maroonPrimary,
  },
});
