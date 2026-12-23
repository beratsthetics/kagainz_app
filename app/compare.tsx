import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, PanResponder, ScrollView, View } from 'react-native';
import { Text } from '@/components/T';

import { CheckinPhoto } from '@/components/CheckinPhoto';
import { useWeights } from '@/components/WeightSheet';
import { Body, Button, Card, Chip, EmptyState, Icon, Label, LockedCard, Row, Screen, Segmented, SkeletonList } from '@/components/ui';
import { fonts, radius, spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { buildSnapshots, daysBetween, diffs, sharedPoses, type Snapshot } from '@/lib/beforeAfter';
import { FORM_CHECK_SELECT, POSES, type FormCheck } from '@/lib/formcheck';
import { locale, tx } from '@/lib/i18n';
import { useMyCheckins } from '@/lib/checkins';
import { useSignedUrl } from '@/lib/media';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { makeStyles, useColors } from '@/lib/theme';
import { hasFeature } from '@/lib/tiers';
import { plansFor } from '@/lib/routes';

const LABELS: Record<string, string> = { weight: 'Kilo', waist: 'Bel', chest: 'Göğüs', hip: 'Kalça', arm: 'Kol', thigh: 'Bacak' };
const dateLabel = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: 'numeric' });
const num = (v: number) => v.toLocaleString(locale(), { maximumFractionDigits: 1 });

// Önce / sonra: check-in'lerin ve vücut formu form check'lerinin fotoğrafları, kilo ve ölçüleriyle
// iki tarih arasında karşılaştırılır. Fotoğraflar sadece kullanıcıya ve koçuna açık depolarda kalır.
export default function CompareScreen() {
  const colors = useColors();
  const styles = useStyles();
  const { session, tier, isCoach } = useAuth();
  const allowed = isCoach || hasFeature(tier, 'before_after');
  const { items: checkins } = useMyCheckins(allowed ? session?.user.id : undefined);
  const { weights } = useWeights();
  const [forms, setForms] = useState<FormCheck[] | null>(null);
  const [beforeId, setBeforeId] = useState<string | null>(null);
  const [afterId, setAfterId] = useState<string | null>(null);
  const [pose, setPose] = useState(0);
  const [view, setView] = useState<'slide' | 'side'>('slide');

  useEffect(() => {
    if (!allowed || !session || !isSupabaseConfigured) return setForms([]);
    supabase
      .from('form_checks')
      .select(FORM_CHECK_SELECT)
      .eq('user_id', session.user.id)
      .order('created_at', { ascending: true })
      .then(({ data }) => setForms((data ?? []) as unknown as FormCheck[]));
  }, [allowed, session]);

  const snaps = useMemo(() => (checkins && forms ? buildSnapshots(checkins, forms, weights) : null), [checkins, forms, weights]);
  const before = snaps?.find((s) => s.id === beforeId) ?? snaps?.[0];
  const after = snaps?.find((s) => s.id === afterId) ?? snaps?.[snaps.length - 1];
  const poses = before && after ? sharedPoses(before, after) : [];
  const activePose = poses.includes(pose) ? pose : poses[0];

  if (!allowed) {
    return (
      <Screen edges={[]}>
        <LockedCard
          tier="max"
          title="Önce / sonra"
          body="Check-in fotoğraflarını iki tarih arasında yan yana karşılaştır, kilo ve ölçü farkını gör."
          preview={[
            ['Önden', '✓'],
            ['Yandan', '✓'],
            ['Arkadan', '✓'],
          ]}
          onPress={() => router.push(plansFor('max'))}
        />
      </Screen>
    );
  }
  if (snaps == null) {
    return (
      <Screen edges={[]}>
        <SkeletonList variant="detail" />
      </Screen>
    );
  }
  if (snaps.length < 2 || !before || !after) {
    return (
      <Screen edges={[]}>
        <Card>
          <EmptyState
            icon={{ ios: 'photo.on.rectangle', android: 'compare', web: 'compare' }}
            title={snaps.length ? 'Bir kayıt daha gerekiyor' : 'Henüz ilerleme fotoğrafın yok'}
            body={
              snaps.length
                ? 'Karşılaştırma için iki farklı tarihte check-in gerekiyor. Bir sonraki check-in\'inde aynı ışıkta ve aynı açıdan çek.'
                : 'Check-in\'de önden, yandan ve arkadan fotoğraf çek. İkinci kayıttan sonra burada yan yana görürsün.'
            }
          />
          <Button title="İlerleme fotoğrafı ekle" icon={{ ios: 'camera.fill', android: 'photo_camera', web: 'photo_camera' }} onPress={() => router.push('/checkin')} />
          <Body muted style={{ fontSize: 12, textAlign: 'center' }}>{tx('Fotoğrafları sadece sen{0} görebilir.', [tx(' ve koçun')])}</Body>
        </Card>
      </Screen>
    );
  }

  const rows = diffs(before, after);
  const days = daysBetween(before.date, after.date);

  return (
    <Screen edges={[]}>
      <Card>
        {/* "Önce"de son kayıt, "Sonra"da ilk kayıt seçilemez: aynı tarihler iki sırada tekrar etmez. */}
        <DatePicker label="Önce" snaps={snaps.slice(0, -1)} value={before.id} onChange={setBeforeId} />
        <DatePicker label="Sonra" snaps={snaps.slice(1)} value={after.id} onChange={setAfterId} />
        <Body muted raw style={{ fontSize: 13 }}>
          {days > 0 ? tx('İki kayıt arasında {0} gün var.', [days]) : days < 0 ? tx('"Önce" tarihi "Sonra"dan yeni; tarihleri değiştir.') : tx('Aynı gün seçili.')}
        </Body>
      </Card>

      <Card>
        {activePose != null ? (
          <>
            <Row gap={spacing.sm} style={{ justifyContent: 'space-between' }}>
              <Row gap={spacing.xs}>
                {POSES.map((p, i) =>
                  poses.includes(i) ? <Chip key={p.key} label={p.label} active={activePose === i} onPress={() => setPose(i)} /> : null,
                )}
              </Row>
            </Row>
            <Segmented
              options={[
                { value: 'slide', label: 'Kaydır' },
                { value: 'side', label: 'Yan yana' },
              ]}
              value={view}
              onChange={setView}
            />
            {view === 'slide' ? (
              <>
                <Slider before={before} after={after} pose={activePose} />
                <Body muted style={{ fontSize: 12 }}>Ortadaki çizgiyi sağa sola kaydır.</Body>
              </>
            ) : (
              <Row gap={spacing.sm} style={{ alignItems: 'flex-start' }}>
                {[before, after].map((s, i) => (
                  <View key={s.id} style={{ flex: 1, gap: 4 }}>
                    <CheckinPhoto path={s.photos[activePose]} bucket={s.bucket} width="100%" />
                    <Text style={styles.caption}>{i === 0 ? 'Önce' : 'Sonra'}</Text>
                  </View>
                ))}
              </Row>
            )}
          </>
        ) : (
          <Body muted style={{ fontSize: 13 }}>
            Bu iki tarihte aynı pozda fotoğraf yok. Fotoğrafı olan başka bir tarih seç ya da yeni check-in'de önden, yandan ve arkadan çek.
          </Body>
        )}
      </Card>

      {rows.length > 0 && (
        <Card>
          <Label>Kilo ve ölçüler</Label>
          <Row style={styles.tableHead}>
            <Text style={[styles.headCell, { flex: 1.2, textAlign: 'left' }]}> </Text>
            <Text raw style={styles.headCell}>{dateLabel(before.date)}</Text>
            <Text raw style={styles.headCell}>{dateLabel(after.date)}</Text>
            <Text style={styles.headCell}>Fark</Text>
          </Row>
          {rows.map((r) => {
            const unit = r.key === 'weight' ? 'kg' : 'cm';
            return (
              <Row key={r.key} style={styles.tableRow}>
                <Text style={[styles.cell, { flex: 1.2, textAlign: 'left', color: colors.textMuted }]}>{LABELS[r.key]}</Text>
                <Text raw style={styles.cell}>{r.before != null ? `${num(r.before)} ${unit}` : '–'}</Text>
                <Text raw style={styles.cell}>{r.after != null ? `${num(r.after)} ${unit}` : '–'}</Text>
                <Text raw style={[styles.cell, styles.delta]}>
                  {r.delta == null ? '–' : r.delta === 0 ? '0' : `${r.delta > 0 ? '+' : '−'}${num(Math.abs(r.delta))}`}
                </Text>
              </Row>
            );
          })}
          {(before.weightFromLog || after.weightFromLog) && (
            <Body muted style={{ fontSize: 12 }}>Kayıtta kilo yoksa o tarihe en yakın tartın kullanıldı.</Body>
          )}
        </Card>
      )}

      <Button title="Yeni ilerleme fotoğrafı ekle" variant="outline" icon={{ ios: 'camera.fill', android: 'photo_camera', web: 'photo_camera' }} onPress={() => router.push('/checkin')} />
    </Screen>
  );
}

function DatePicker({ label, snaps, value, onChange }: { label: string; snaps: Snapshot[]; value: string; onChange: (id: string) => void }) {
  return (
    <View style={{ gap: spacing.xs }}>
      <Label>{label}</Label>
      {/* Üç tarihe kadar eşit genişlikte tek satır (telefonda sonuncusu sağda kesiliyordu); daha fazlası kaydırılır. */}
      {snaps.length <= 3 ? (
        <Row gap={6}>
          {snaps.map((s) => (
            <Chip fill key={s.id} label={dateLabel(s.date)} active={value === s.id} onPress={() => onChange(s.id)} />
          ))}
        </Row>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
          {snaps.map((s) => (
            <Chip key={s.id} label={dateLabel(s.date)} active={value === s.id} onPress={() => onChange(s.id)} />
          ))}
        </ScrollView>
      )}
    </View>
  );
}

function Slider({ before, after, pose }: { before: Snapshot; after: Snapshot; pose: number }) {
  const colors = useColors();
  const [width, setWidth] = useState(0);
  const [pos, setPos] = useState(0.5);
  const widthRef = useRef(0);
  widthRef.current = width;
  const start = useRef(0.5);
  const beforeUrl = useSignedUrl(before.bucket, before.photos[pose]);
  const afterUrl = useSignedUrl(after.bucket, after.photos[pose]);
  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (e) => {
        // Dokunulan yere atlar, oradan sürüklenir.
        const w = widthRef.current || 1;
        start.current = Math.min(1, Math.max(0, e.nativeEvent.locationX / w));
        setPos(start.current);
      },
      onPanResponderMove: (_, g) => setPos(Math.min(1, Math.max(0, start.current + g.dx / (widthRef.current || 1)))),
      onPanResponderTerminationRequest: () => false,
    }),
  ).current;

  const height = Math.round((width * 4) / 3);
  return (
    <View
      onLayout={(e) => setWidth(Math.round(e.nativeEvent.layout.width))}
      style={{ width: '100%', aspectRatio: 3 / 4, borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.surfaceHigh }}
      {...pan.panHandlers}>
      {beforeUrl && afterUrl && width > 0 ? (
        <>
          <Image source={{ uri: afterUrl }} style={{ position: 'absolute', width, height }} contentFit="cover" />
          <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: width * pos, overflow: 'hidden' }}>
            <Image source={{ uri: beforeUrl }} style={{ width, height }} contentFit="cover" />
          </View>
          <View pointerEvents="none" style={{ position: 'absolute', top: 0, bottom: 0, left: width * pos - 1, width: 2, backgroundColor: '#fff' }} />
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: height / 2 - 18,
              left: width * pos - 18,
              width: 36,
              height: 36,
              borderRadius: 18,
              backgroundColor: '#fff',
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <Icon name={{ ios: 'arrow.left.and.right', android: 'swap_horiz', web: 'swap_horiz' }} size={18} color="#000" />
          </View>
          <Tag text="Önce" left />
          <Tag text="Sonra" />
        </>
      ) : (
        <ActivityIndicator style={{ flex: 1 }} color={colors.textMuted} />
      )}
    </View>
  );
}

function Tag({ text, left }: { text: string; left?: boolean }) {
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: spacing.sm,
        [left ? 'left' : 'right']: spacing.sm,
        paddingHorizontal: spacing.sm,
        paddingVertical: 4,
        borderRadius: radius.sm,
        backgroundColor: 'rgba(0,0,0,0.6)',
      }}>
      <Text style={{ fontFamily: fonts.bodyBold, fontSize: 12, color: '#fff' }}>{text}</Text>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  caption: { fontFamily: fonts.bodyBold, fontSize: 12, color: colors.textMuted, textAlign: 'center' },
  tableHead: { paddingBottom: 6, borderBottomWidth: 1, borderBottomColor: colors.border },
  headCell: { flex: 1, fontFamily: fonts.body, fontSize: 11, color: colors.textDim, textAlign: 'right' },
  tableRow: { paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.border },
  cell: { flex: 1, fontFamily: fonts.body, fontSize: 13, color: colors.text, textAlign: 'right' },
  delta: { fontFamily: fonts.bodyBold },
}));
