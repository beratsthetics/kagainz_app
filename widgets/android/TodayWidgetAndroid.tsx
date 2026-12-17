// Android ana ekran widget'ı (react-native-android-widget): kalan kalori, protein, su ve seri.
// iPhone'daki widgets/TodayWidget.tsx ile aynı veriyi gösterir. Dokununca uygulama açılır.
import { FlexWidget, TextWidget } from 'react-native-android-widget';

import type { TodayProps } from '../TodayWidget';

const TEXT = '#F4F4F5';
const MUTED = '#8B8D98';
const BLUE = '#0073F9';
const BG = '#08090B';

export function TodayWidgetAndroid({ data }: { data: TodayProps | null }) {
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  // Gün değiştiyse ve uygulama henüz açılmadıysa sıfırdan göster.
  const fresh = data?.day === today;
  const kcal = fresh ? data!.kcal : 0;
  const protein = fresh ? data!.protein : 0;
  const water = fresh ? data!.water : 0;
  const goal = data?.kcalGoal ?? 0;
  const left = Math.max(0, goal - kcal);
  const pct = goal > 0 ? Math.min(1, kcal / goal) : 0;

  return (
    <FlexWidget
      clickAction="OPEN_APP"
      style={{ height: 'match_parent', width: 'match_parent', backgroundColor: BG, borderRadius: 22, padding: 14, flexDirection: 'column', justifyContent: 'space-between' }}>
      <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', justifyContent: 'space-between' }}>
        <TextWidget text="KAGAINZ" style={{ fontSize: 11, fontWeight: '800', color: TEXT, letterSpacing: 0.15 }} />
        <TextWidget text={`🔥 ${data?.streak ?? 0}`} style={{ fontSize: 11, fontWeight: '600', color: MUTED }} />
      </FlexWidget>
      {data ? (
        <FlexWidget style={{ flexDirection: 'column' }}>
          <TextWidget text={left.toLocaleString('tr-TR')} style={{ fontSize: 30, fontWeight: '700', color: TEXT }} />
          <TextWidget text="kcal kaldı" style={{ fontSize: 12, color: MUTED }} />
          <FlexWidget style={{ marginTop: 6, height: 5, width: 'match_parent', backgroundColor: '#1C1E24', borderRadius: 3, flexDirection: 'row' }}>
            <FlexWidget style={{ height: 5, flex: Math.max(0.001, pct), backgroundColor: BLUE, borderRadius: 3 }} />
            <FlexWidget style={{ height: 5, flex: Math.max(0.001, 1 - pct) }} />
          </FlexWidget>
        </FlexWidget>
      ) : (
        <TextWidget text="Uygulamayı aç, günün burada görünsün." style={{ fontSize: 13, color: MUTED }} />
      )}
      <TextWidget
        text={data ? `Protein ${Math.round(protein)}/${data.proteinGoal} g  ·  💧 ${water}/${data.waterGoal}` : ''}
        style={{ fontSize: 12, color: TEXT }}
      />
    </FlexWidget>
  );
}
