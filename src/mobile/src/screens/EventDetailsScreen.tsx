import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Platform,
  Image,
} from 'react-native';
import { API_BASE_URL } from '../constants/api';
import { formatDateEST, formatTimeEST } from '../lib/dateUtils';
import { Ionicons } from '@expo/vector-icons';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RouteProp } from '@react-navigation/native';
import { apiFetch } from '../constants/api';
import { Colors } from '../constants/theme';
import { MyEventsStackParamList } from '../navigation/AppNavigator';

type Props = {
  navigation: NativeStackNavigationProp<MyEventsStackParamList, 'EventDetails'>;
  route: RouteProp<MyEventsStackParamList, 'EventDetails'>;
};

// ─── Lightweight HTML → React Native renderer ────────────────────────────────
type InlineNode =
  | { type: 'text'; value: string }
  | { type: 'bold'; children: InlineNode[] }
  | { type: 'italic'; children: InlineNode[] }
  | { type: 'underline'; children: InlineNode[] }
  | { type: 'link'; children: InlineNode[] };

type BlockNode =
  | { type: 'paragraph'; children: InlineNode[] }
  | { type: 'heading'; level: 1 | 2 | 3; children: InlineNode[] }
  | { type: 'listItem'; ordered: boolean; index: number; children: InlineNode[] }
  | { type: 'spacer' };

function decodeEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ');
}

function stripTags(html: string): string {
  return decodeEntities(html.replace(/<[^>]*>/g, ''));
}

function parseHtml(html: string): BlockNode[] {
  const blocks: BlockNode[] = [];
  const normalised = html.replace(/\r\n?/g, '\n').replace(/>\s+</g, '><').trim();
  let inOrderedList = false;
  let listIndex = 0;

  const flushInline = (raw: string, wrapper: (c: InlineNode[]) => BlockNode) => {
    const children = parseInline(raw);
    if (children.length) blocks.push(wrapper(children));
  };

  let inlineBuffer = '';
  const segments = normalised.split(/(<(?:\/?)(?:p|h[1-3]|ul|ol|li|div|br)(?:[^>]*)>)/i);

  for (const seg of segments) {
    const tagMatch = seg.match(/^<(\/?)(\w+)([^>]*)>$/i);
    if (!tagMatch) { inlineBuffer += seg; continue; }

    const [, closing, tag] = tagMatch;
    const tagLow = tag.toLowerCase();

    if (closing) {
      const buf = inlineBuffer.trim();
      inlineBuffer = '';
      if (['p', 'h1', 'h2', 'h3', 'div'].includes(tagLow) && buf) {
        if (tagLow === 'p' || tagLow === 'div') {
          flushInline(buf, c => ({ type: 'paragraph', children: c }));
        } else {
          const lvl = parseInt(tagLow[1], 10) as 1 | 2 | 3;
          flushInline(buf, c => ({ type: 'heading', level: lvl, children: c }));
        }
      } else if (tagLow === 'li' && buf) {
        listIndex += 1;
        flushInline(buf, c => ({ type: 'listItem', ordered: inOrderedList, index: listIndex, children: c }));
      } else if (tagLow === 'ul' || tagLow === 'ol') {
        inOrderedList = false;
        listIndex = 0;
        blocks.push({ type: 'spacer' });
      }
    } else {
      if (tagLow === 'br') {
        const buf = inlineBuffer.trim();
        inlineBuffer = '';
        if (buf) flushInline(buf, c => ({ type: 'paragraph', children: c }));
        else blocks.push({ type: 'spacer' });
      } else if (tagLow === 'ul') {
        inOrderedList = false; listIndex = 0;
      } else if (tagLow === 'ol') {
        inOrderedList = true; listIndex = 0;
      }
    }
  }

  const trailing = inlineBuffer.trim();
  if (trailing) flushInline(trailing, c => ({ type: 'paragraph', children: c }));
  return blocks;
}

function parseInline(html: string): InlineNode[] {
  const nodes: InlineNode[] = [];
  const inlineTagRe = /<(strong|b|em|i|u|a|span)([^>]*)>([\s\S]*?)<\/\1>/i;
  let remaining = html;

  while (remaining.length > 0) {
    const m = remaining.match(inlineTagRe);
    if (!m || m.index === undefined) {
      const text = decodeEntities(stripTags(remaining));
      if (text) nodes.push({ type: 'text', value: text });
      break;
    }
    if (m.index > 0) {
      const pre = decodeEntities(stripTags(remaining.slice(0, m.index)));
      if (pre) nodes.push({ type: 'text', value: pre });
    }
    const tagName = m[1].toLowerCase();
    const children = parseInline(m[3]);
    if (tagName === 'strong' || tagName === 'b') nodes.push({ type: 'bold', children });
    else if (tagName === 'em' || tagName === 'i') nodes.push({ type: 'italic', children });
    else if (tagName === 'u') nodes.push({ type: 'underline', children });
    else if (tagName === 'a') nodes.push({ type: 'link', children });
    else nodes.push(...children);
    remaining = remaining.slice(m.index + m[0].length);
  }
  return nodes;
}

function renderInline(nodes: InlineNode[], key?: string): React.ReactNode {
  return nodes.map((node, i) => {
    const k = `${key ?? 'n'}-${i}`;
    if (node.type === 'text') return <Text key={k}>{node.value}</Text>;
    if (node.type === 'bold') return <Text key={k} style={{ fontWeight: '700' }}>{renderInline(node.children, k)}</Text>;
    if (node.type === 'italic') return <Text key={k} style={{ fontStyle: 'italic' }}>{renderInline(node.children, k)}</Text>;
    if (node.type === 'underline') return <Text key={k} style={{ textDecorationLine: 'underline' }}>{renderInline(node.children, k)}</Text>;
    if (node.type === 'link') return <Text key={k} style={{ color: Colors.maroonPrimary, fontWeight: '600' }}>{renderInline(node.children, k)}</Text>;
    return null;
  });
}

const COLLAPSED_LINES = 6;

function HtmlDescription({ html }: { html: string }) {
  const [expanded, setExpanded] = useState(false);
  const [isTruncated, setIsTruncated] = useState(false);
  const blocks = parseHtml(html);
  const flatText = blocks
    .map(b => {
      if (b.type === 'spacer') return '';
      if (b.type === 'paragraph') return stripTags(b.children.map(c => (c as any).value ?? '').join(''));
      if (b.type === 'heading') return stripTags(b.children.map(c => (c as any).value ?? '').join(''));
      if (b.type === 'listItem') return `${b.ordered ? `${b.index}.` : '•'} ${stripTags(b.children.map(c => (c as any).value ?? '').join(''))}`;
      return '';
    })
    .filter(Boolean)
    .join('\n');

  return (
    <View>
      {expanded ? (
        blocks.map((block, i) => {
          if (block.type === 'spacer') return <View key={i} style={{ height: 6 }} />;
          if (block.type === 'heading') {
            const fs = block.level === 1 ? 18 : block.level === 2 ? 15 : 13;
            return (
              <Text key={i} style={[styles.detailsText, { fontWeight: '700', fontSize: fs, color: '#1f2937', marginBottom: 4, marginTop: i > 0 ? 10 : 0 }]}>
                {renderInline(block.children, `h${i}`)}
              </Text>
            );
          }
          if (block.type === 'paragraph') {
            return <Text key={i} style={[styles.detailsText, { marginBottom: 6 }]}>{renderInline(block.children, `p${i}`)}</Text>;
          }
          if (block.type === 'listItem') {
            const bullet = block.ordered ? `${block.index}.` : '•';
            return (
              <View key={i} style={styles.listItemRow}>
                <Text style={[styles.detailsText, styles.listBullet]}>{bullet}</Text>
                <Text style={[styles.detailsText, { flex: 1 }]}>{renderInline(block.children, `li${i}`)}</Text>
              </View>
            );
          }
          return null;
        })
      ) : (
        <Text
          style={styles.detailsText}
          numberOfLines={COLLAPSED_LINES}
          ellipsizeMode="tail"
          onTextLayout={e => { if (e.nativeEvent.lines.length >= COLLAPSED_LINES) setIsTruncated(true); }}
        >
          {flatText}
        </Text>
      )}
      {(isTruncated || expanded) && (
        <TouchableOpacity style={styles.seeMoreRow} onPress={() => setExpanded(v => !v)} activeOpacity={0.7}>
          <Text style={styles.seeMoreText}>{expanded ? 'See less' : 'See more'}</Text>
          <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={13} color={Colors.maroonPrimary} />
        </TouchableOpacity>
      )}
    </View>
  );
}

function PlainDescription({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false);
  const [isTruncated, setIsTruncated] = useState(false);
  return (
    <View>
      <Text
        style={styles.detailsText}
        numberOfLines={expanded ? undefined : COLLAPSED_LINES}
        ellipsizeMode="tail"
        onTextLayout={e => { if (!expanded && e.nativeEvent.lines.length >= COLLAPSED_LINES) setIsTruncated(true); }}
      >
        {text}
      </Text>
      {(isTruncated || expanded) && (
        <TouchableOpacity style={styles.seeMoreRow} onPress={() => setExpanded(v => !v)} activeOpacity={0.7}>
          <Text style={styles.seeMoreText}>{expanded ? 'See less' : 'See more'}</Text>
          <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={13} color={Colors.maroonPrimary} />
        </TouchableOpacity>
      )}
    </View>
  );
}

function isHtml(str: string) {
  return /<[a-z][\s\S]*>/i.test(str);
}

function PastCheckInStatus({ checkedIn, checkedInAt }: { checkedIn: boolean; checkedInAt?: string }) {
  if (checkedIn) {
    const timeStr = checkedInAt
      ? new Date(checkedInAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
      : null;
    return (
      <View style={styles.pastCheckInCard}>
        <View style={styles.pastCheckInIconWrap}>
          <Ionicons name="checkmark-circle" size={40} color="#15803d" />
        </View>
        <Text style={styles.pastCheckInTitle}>You attended this event</Text>
        {timeStr && <Text style={styles.pastCheckInSub}>Checked in at {timeStr}</Text>}
      </View>
    );
  }
  return (
    <View style={[styles.pastCheckInCard, styles.pastCheckInCardMissed]}>
      <View style={styles.pastCheckInIconWrap}>
        <Ionicons name="close-circle-outline" size={40} color="#9ca3af" />
      </View>
      <Text style={[styles.pastCheckInTitle, { color: '#6b7280' }]}>Not checked in</Text>
      <Text style={styles.pastCheckInSub}>You weren't checked in to this event</Text>
    </View>
  );
}

// ─── Feedback CTA card (prominent, full-width) ────────────────────────────────
function FeedbackCard({ onPress }: { onPress: () => void }) {
  return (
    <TouchableOpacity style={styles.feedbackCard} onPress={onPress} activeOpacity={0.85}>
      <View style={styles.feedbackCardLeft}>
        <View style={styles.feedbackStars}>
          {[1, 2, 3, 4, 5].map(i => (
            <Ionicons key={i} name="star" size={14} color="#fcd34d" />
          ))}
        </View>
        <Text style={styles.feedbackCardTitle}>How was the event?</Text>
        <Text style={styles.feedbackCardSub}>Share your experience and help us improve</Text>
      </View>
      <View style={styles.feedbackCardBtn}>
        <Text style={styles.feedbackCardBtnText}>Leave Feedback</Text>
        <Ionicons name="arrow-forward" size={14} color={Colors.maroonPrimary} />
      </View>
    </TouchableOpacity>
  );
}

// ─── Main screen ──────────────────────────────────────────────────────────────

export default function EventDetailsScreen({ navigation, route }: Props) {
  const { eventId } = route.params;
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const fetchEvent = async () => {
    setError(false);
    try {
      const res = await apiFetch(`/api/users/me/registrations/${eventId}`);
      if (!res.ok) throw new Error('Failed to fetch event');
      setData(await res.json());
    } catch (err) {
      console.error(err);
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchEvent(); }, [eventId]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={Colors.maroonPrimary} />
      </View>
    );
  }

  if (error || !data?.event || !data?.registration) {
    return (
      <View style={styles.center}>
        <View style={styles.errorCard}>
          <Ionicons name="alert-circle-outline" size={36} color={Colors.maroonPrimary} style={{ marginBottom: 12 }} />
          <Text style={styles.errorText}>Could not load event details.</Text>
          <TouchableOpacity
            style={styles.retryBtn}
            onPress={() => { setLoading(true); fetchEvent(); }}
          >
            <Text style={styles.retryBtnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const { event, registration } = data;

  // ── Safe date parsing — fall back gracefully if date is missing/invalid ──
  const hasDate = !!event.date && !isNaN(new Date(event.date).getTime());
  const day   = hasDate ? formatDateEST(event.date, { day: '2-digit' }) : '—';
  const month = hasDate ? formatDateEST(event.date, { month: 'short' }).toUpperCase() : '—';
  const year  = hasDate ? formatDateEST(event.date, { year: 'numeric' }) : '—';
  const time  = hasDate ? formatTimeEST(event.date) : 'Time TBD';
  const isPast = hasDate ? new Date(event.date).getTime() < Date.now() : false;

  const eventName     = event.name?.trim()     || 'Untitled Event';
  const eventLocation = event.location?.trim() || 'Location TBD';

  const details = event.details || '';
  const hasHtml = isHtml(details);

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>

        {/* ── Hero card ── */}
        <View style={styles.heroCard}>

          {/* Status pill — absolutely pinned to top-right corner */}
          <View style={styles.heroStatusPill} pointerEvents="none">
            <Ionicons
              name={isPast ? 'calendar-outline' : 'time-outline'}
              size={11}
              color={isPast ? 'rgba(255,255,255,0.55)' : '#fff'}
            />
            <Text style={[styles.heroStatusPillText, isPast && styles.heroStatusPillTextPast]}>
              {isPast ? 'Past event' : 'Upcoming'}
            </Text>
          </View>

          <View style={styles.heroBody}>
            <View style={styles.heroDateBadge}>
              <Text style={styles.heroDateDay}>{day}</Text>
              <Text style={styles.heroDateMonth}>{month}</Text>
              <Text style={styles.heroDateMonth}>{year}</Text>
            </View>
            {/* heroInfo must not overlap the pill — paddingRight reserves space */}
            <View style={[styles.heroInfo, { paddingRight: 90 }]}>
              <Text style={styles.heroTitle} numberOfLines={3}>{eventName}</Text>
              <View style={styles.heroMetaRow}>
                <Ionicons name="time-outline" size={13} color="rgba(255,255,255,0.9)" />
                <Text style={styles.heroMetaText} numberOfLines={1}>{time}</Text>
              </View>
              <View style={styles.heroMetaRow}>
                <Ionicons name="location-outline" size={13} color="rgba(255,255,255,0.9)" />
                <Text style={styles.heroMetaText} numberOfLines={2}>{eventLocation}</Text>
              </View>
            </View>
          </View>

          {/* Secondary pills row — check-in status + waiver/registration badges */}
          <View style={styles.heroPillsRow}>
            {registration.checkedIn && (
              <View style={styles.heroPillGreen}>
                <Ionicons name="checkmark-circle" size={11} color="#86efac" />
                <Text style={styles.heroPillGreenText}>Checked in</Text>
              </View>
            )}

            {!isPast && (
              <>
                {/* "Registered" badge — mirrors the Required badge shape, green tint */}
                {/* <View style={styles.heroPillRegistered}>
                  <Ionicons name="checkmark-circle" size={11} color="#86efac" />
                  <Text style={styles.heroPillRegisteredText}>Registered</Text>
                </View> */}

                {registration.waiverSigned ? (
                  <View style={styles.heroPillGreen}>
                    <Ionicons name="checkmark-circle" size={11} color="#86efac" />
                    <Text style={styles.heroPillGreenText}>Waiver signed</Text>
                  </View>
                ) : (
                  <View style={styles.heroPillAmber}>
                    <Ionicons name="warning-outline" size={11} color="#fcd34d" />
                    <Text style={styles.heroPillAmberText}>Waiver needed</Text>
                  </View>
                )}
              </>
            )}
          </View>
        </View>

        {/* ── Feedback CTA — prominent card, only for past events ── */}
        {isPast && (
          <FeedbackCard onPress={() => navigation.navigate('Feedback', { eventId })} />
        )}

        {/* ── Event Details ── */}
        {details.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Event Details</Text>
            <View style={styles.sectionDivider} />
            <View style={styles.detailsBody}>
              {hasHtml ? <HtmlDescription html={details} /> : <PlainDescription text={details} />}
            </View>
          </View>
        )}

        {/* ── Check-In / QR ── */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Check-In</Text>
          <View style={styles.sectionDivider} />
          {isPast ? (
            <PastCheckInStatus checkedIn={registration.checkedIn} checkedInAt={registration.qrCheckedInAt} />
          ) : (
            <View style={styles.qrContainer}>
              <View style={styles.qrImageWrap}>
                <Image
                  source={{ uri: `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(`${registration.qrCode}`)}` }}
                  style={styles.qrImage}
                  resizeMode="contain"
                />
              </View>
              <Text style={styles.qrLabel}>Show this at the door to check in</Text>
              {registration.checkedIn && (
                <View style={styles.checkedInBanner}>
                  <Ionicons name="checkmark-circle" size={16} color="#15803d" />
                  <Text style={styles.checkedInText}>
                    Checked In
                    {registration.qrCheckedInAt
                      ? ` · ${formatTimeEST(registration.qrCheckedInAt)}`
                      : ''}
                  </Text>
                </View>
              )}
            </View>
          )}
        </View>

        {/* ── Actions ──
            For upcoming events: show all actions.
            For past events: only show waiver if it was signed (read-only). ── */}
        {!isPast ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Actions</Text>
            <View style={styles.sectionDivider} />

            <TouchableOpacity
              style={styles.actionRow}
              onPress={() => navigation.navigate('Waiver', { eventId })}
              activeOpacity={0.75}
            >
              <View style={styles.actionIconWrap}>
                <Ionicons name="document-text-outline" size={20} color={Colors.maroonPrimary} />
              </View>
              <View style={styles.actionContent}>
                <View style={styles.actionTitleRow}>
                  <Text style={styles.actionTitle} numberOfLines={1}>
                    {registration.waiverSigned ? 'View Waiver' : 'Sign Waiver'}
                  </Text>
                  {!registration.waiverSigned && (
                    <View style={styles.requiredBadge}>
                      <Text style={styles.requiredBadgeText}>Required</Text>
                    </View>
                  )}
                  {registration.waiverSigned && (
                    // <View style={styles.requiredBadge}>
                    //   <Text style={styles.requiredBadgeText}>Signed</Text>
                    // </View>
                    <View style={styles.signedBadge}>
                    <Ionicons name="checkmark-circle" size={10} color="#15803d" />
                    <Text style={styles.signedBadgeText}>Signed</Text>
                  </View>
                  )}
                </View>
                <Text style={styles.actionSubtitle} numberOfLines={2}>
                  {registration.waiverSigned ? 'Your waiver has been signed' : 'Sign before attending the event'}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={Colors.borderPinkMid} />
            </TouchableOpacity>

            <View style={styles.rowDivider} />

            <TouchableOpacity
              style={styles.actionRow}
              onPress={() => navigation.navigate('RequestSongs', { eventId })}
              activeOpacity={0.75}
            >
              <View style={styles.actionIconWrap}>
                <Ionicons name="musical-notes-outline" size={20} color={Colors.maroonPrimary} />
              </View>
              <View style={styles.actionContent}>
                <Text style={styles.actionTitle} numberOfLines={1}>Request Songs</Text>
                <Text style={styles.actionSubtitle} numberOfLines={2}>Submit your song requests for the event</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={Colors.borderPinkMid} />
            </TouchableOpacity>
          </View>
        ) : registration.waiverSigned ? (
          // Past event + waiver was signed → show a slim read-only waiver row
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Documents</Text>
            <View style={styles.sectionDivider} />
            <TouchableOpacity
              style={styles.actionRow}
              onPress={() => navigation.navigate('Waiver', { eventId })}
              activeOpacity={0.75}
            >
              <View style={styles.actionIconWrap}>
                <Ionicons name="document-text-outline" size={20} color={Colors.maroonPrimary} />
              </View>
              <View style={styles.actionContent}>
                <View style={styles.actionTitleRow}>
                  <Text style={styles.actionTitle} numberOfLines={1}>View Signed Waiver</Text>
                  <View style={styles.signedBadge}>
                    <Ionicons name="checkmark-circle" size={10} color="#15803d" />
                    <Text style={styles.signedBadgeText}>Signed</Text>
                  </View>
                </View>
                <Text style={styles.actionSubtitle} numberOfLines={1}>Tap to view your submission</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={Colors.borderPinkMid} />
            </TouchableOpacity>
          </View>
        ) : null}

      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.lightPinkBg },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: Colors.lightPinkBg, padding: 24 },

  errorCard: {
    backgroundColor: Colors.white, borderRadius: 20, padding: 28,
    alignItems: 'center', borderWidth: 1, borderColor: Colors.borderPink, width: '100%',
    ...Platform.select({
      ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.07, shadowRadius: 10 },
      android: { elevation: 3 },
    }),
  },
  errorText: { color: Colors.maroonPrimary, fontSize: 14, textAlign: 'center', marginBottom: 18, lineHeight: 20 },
  retryBtn: { backgroundColor: Colors.maroonPrimary, borderRadius: 12, paddingHorizontal: 28, paddingVertical: 11 },
  retryBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },

  content: { padding: 16, paddingTop: 20, paddingBottom: 40, gap: 10 },

  // ── Hero ──
  heroCard: {
    backgroundColor: Colors.maroonPrimary, borderRadius: 24, padding: 20,
    ...Platform.select({
      ios: { shadowColor: Colors.maroonPrimary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 12 },
      android: { elevation: 6 },
    }),
  },
  // Absolute-positioned status pill — top-right corner of the card
  heroStatusPill: {
    position: 'absolute', top: 16, right: 16,
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: 'rgba(0,0,0,0.25)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)',
    borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4,
    zIndex: 1,
  },
  heroStatusPillText: { fontSize: 10, fontWeight: '700', color: '#fff' },
  heroStatusPillTextPast: { color: 'rgba(255,255,255,0.55)' },

  heroBody: { flexDirection: 'row', alignItems: 'flex-start', gap: 14, marginBottom: 14 },
  heroDateBadge: {
    width: 52, borderRadius: 14, paddingVertical: 10,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.28)',
    alignItems: 'center', justifyContent: 'center', flexShrink: 0,
  },
  heroDateDay: { fontSize: 20, fontWeight: '800', color: '#fff', lineHeight: 24 },
  heroDateMonth: { fontSize: 9, fontWeight: '700', color: 'rgba(255,255,255,0.9)', letterSpacing: 0.5 },
  heroInfo: { flex: 1 },
  heroTitle: { fontSize: 22, fontWeight: '800', color: '#fff', lineHeight: 28, marginBottom: 8 },
  heroMetaRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 5, marginBottom: 4 },
  heroMetaText: { fontSize: 13, color: 'rgba(255,255,255,0.92)', flex: 1, lineHeight: 18 },
  heroPillsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  heroPillGreen: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: 'rgba(134,239,172,0.15)', borderWidth: 1, borderColor: 'rgba(134,239,172,0.3)',
    borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4,
  },
  heroPillGreenText: { fontSize: 10, fontWeight: '700', color: '#86efac' },
  heroPillRegistered: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: 'rgba(134,239,172,0.18)', borderWidth: 1, borderColor: 'rgba(134,239,172,0.35)',
    borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4,
  },
  heroPillRegisteredText: { fontSize: 10, fontWeight: '700', color: '#86efac' },
  heroPillAmber: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: 'rgba(252,211,77,0.15)', borderWidth: 1, borderColor: 'rgba(252,211,77,0.3)',
    borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4,
  },
  heroPillAmberText: { fontSize: 10, fontWeight: '700', color: '#fcd34d' },

  // ── Feedback CTA card ──
  feedbackCard: {
    backgroundColor: Colors.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Colors.borderPinkMid,
    padding: 18,
    gap: 14,
    ...Platform.select({
      ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 6 },
      android: { elevation: 2 },
    }),
  },
  feedbackCardLeft: { gap: 4 },
  feedbackStars: { flexDirection: 'row', gap: 3, marginBottom: 2 },
  feedbackCardTitle: { fontSize: 16, fontWeight: '800', color: Colors.textDark },
  feedbackCardSub: { fontSize: 13, color: Colors.gray600, lineHeight: 18 },
  feedbackCardBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: Colors.lightPinkBg,
    borderWidth: 1.5,
    borderColor: Colors.maroonPrimary,
    borderRadius: 12,
    paddingVertical: 12,
  },
  feedbackCardBtnText: { fontSize: 14, fontWeight: '700', color: Colors.maroonPrimary },

  // ── Sections ──
  section: {
    backgroundColor: Colors.white, borderWidth: 1, borderColor: Colors.borderPinkMid,
    borderRadius: 18, overflow: 'hidden',
    ...Platform.select({
      ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 6 },
      android: { elevation: 2 },
    }),
  },
  sectionTitle: {
    fontSize: 11, fontWeight: '700', color: Colors.maroonPrimary,
    letterSpacing: 0.8, textTransform: 'uppercase',
    paddingHorizontal: 16, paddingTop: 14, paddingBottom: 12,
  },
  sectionDivider: { height: 1, backgroundColor: Colors.borderPink, marginHorizontal: 16 },

  detailsBody: { padding: 16 },
  detailsText: { fontSize: 14, color: Colors.gray600, lineHeight: 22 },
  seeMoreRow: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingTop: 8 },
  seeMoreText: { fontSize: 13, fontWeight: '700', color: Colors.maroonPrimary },
  listItemRow: { flexDirection: 'row', gap: 8, marginBottom: 4 },
  listBullet: { width: 18, flexShrink: 0 },

  actionRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 14 },
  actionIconWrap: {
    width: 40, height: 40, borderRadius: 12,
    backgroundColor: Colors.lightPinkBg, borderWidth: 1, borderColor: Colors.borderPink,
    alignItems: 'center', justifyContent: 'center', flexShrink: 0,
  },
  actionContent: { flex: 1, minWidth: 0 },
  actionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 2 },
  actionTitle: { fontSize: 14, fontWeight: '700', color: Colors.textDark, flexShrink: 1 },
  actionSubtitle: { fontSize: 12, color: Colors.gray600, lineHeight: 17 },
  requiredBadge: { backgroundColor: '#fee2e2', borderRadius: 999, paddingHorizontal: 7, paddingVertical: 2, flexShrink: 0 },
  requiredBadgeText: { fontSize: 9, fontWeight: '700', color: '#dc2626' },
  signedBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 3,
    backgroundColor: '#f0fdf4', borderRadius: 999, paddingHorizontal: 7, paddingVertical: 2, flexShrink: 0,
  },
  signedBadgeText: { fontSize: 9, fontWeight: '700', color: '#15803d' },
  rowDivider: { height: 1, backgroundColor: Colors.borderPink, marginLeft: 68 },

  qrContainer: { alignItems: 'center', paddingVertical: 20, paddingHorizontal: 16, gap: 12 },
  qrImageWrap: { padding: 14, borderColor: Colors.borderPink },
  qrImage: { width: 200, height: 200 },
  qrLabel: { fontSize: 13, color: Colors.gray600, textAlign: 'center' },
  checkedInBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 7,
    backgroundColor: '#f0fdf4', borderWidth: 1, borderColor: '#bbf7d0',
    borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10,
    alignSelf: 'stretch', justifyContent: 'center',
  },
  checkedInText: { fontSize: 13, fontWeight: '600', color: '#15803d' },

  pastCheckInCard: { alignItems: 'center', paddingVertical: 28, paddingHorizontal: 24, gap: 8 },
  pastCheckInCardMissed: {},
  pastCheckInIconWrap: { marginBottom: 4 },
  pastCheckInTitle: { fontSize: 16, fontWeight: '700', color: '#15803d', textAlign: 'center' },
  pastCheckInSub: { fontSize: 13, color: Colors.gray600, textAlign: 'center', lineHeight: 18 },
});