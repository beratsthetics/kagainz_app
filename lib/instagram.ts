// Instagram hikâyesine doğrudan paylaşım (react-native-share). Meta'nın istediği Facebook App ID
// EXPO_PUBLIC_FACEBOOK_APP_ID ile gelir; yoksa, Instagram kurulu değilse ya da Expo Go'daysak
// false döner ve ekran normal paylaşım menüsünü açar.
import { Linking, Platform } from 'react-native';

const APP_ID = process.env.EXPO_PUBLIC_FACEBOOK_APP_ID;
export const instagramStoriesEnabled = Platform.OS !== 'web' && !!APP_ID;

export async function shareToInstagramStory(imageUri: string, link?: string): Promise<boolean> {
  if (!instagramStoriesEnabled) return false;
  try {
    // Native modül sadece EAS build'de var; Expo Go'da require hata verir.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Share = require('react-native-share').default;
    const installed =
      Platform.OS === 'ios'
        ? await Linking.canOpenURL('instagram-stories://share')
        : (await Share.isPackageInstalled('com.instagram.android')).isInstalled;
    if (!installed) return false;
    // Instagram açıldıktan sonra vazgeçilirse de hata gelir; o zaman ikinci bir menü açılmasın.
    await Share.shareSingle({
      social: Share.Social.INSTAGRAM_STORIES,
      appId: APP_ID,
      backgroundImage: imageUri,
      ...(link ? { linkUrl: link } : {}),
    }).catch(() => undefined);
    return true;
  } catch {
    return false;
  }
}
