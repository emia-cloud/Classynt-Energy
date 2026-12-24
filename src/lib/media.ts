import heroSolarLivingRoom from '../assets/images/hero_solar_living_room_1797808477065.jpg';
import heroSolarSystems from '../assets/images/hero_solar_balanced_1798070373516.jpg';
import heroAfricaRooftop from '../assets/images/hero_africa_rooftop_1797824126247.jpg';
import storySolarLifestyle from '../assets/images/story_solar_lifestyle_1797808476549.jpg';
import productSolarFan from '../assets/images/product_solar_fan_1797808475418.jpg';
import productSolarRouter from '../assets/images/product_solar_router_1797808476784.jpg';
import productSolarSpeaker from '../assets/images/product_solar_speaker_1797808477395.jpg';
import productSolarLamp from '../assets/images/product_solar_lamp_1797808477362.jpg';
import guideChooseSolar from '../assets/images/guide_choose_clean_1798029114129.jpg';
import guideSolarExplained from '../assets/images/guide_solar_explained_1798029094760.jpg';
import catSolarPowerBank from '../assets/images/cat_solar_power_bank_1798066759931.jpg';
import storyClassyntTransition from '../assets/images/story_indoor_inverter_1798067682577.jpg';

export const HERO_IMAGE = heroSolarSystems;
export const HERO_SYSTEMS_IMAGE = heroSolarSystems;
export const HERO_AFRICA_IMAGE = heroAfricaRooftop;
export const HERO_LIVING_IMAGE = heroSolarLivingRoom;
export const STORY_IMAGE = storySolarLifestyle;
export const TRANSITION_STORY_IMAGE = storyClassyntTransition;
export const IMG_FAN = productSolarFan;
export const IMG_ROUTER = productSolarRouter;
export const IMG_SPEAKER = productSolarSpeaker;
export const IMG_LAMP = productSolarLamp;
export const IMG_POWER_BANK = catSolarPowerBank;
export const IMG_GUIDE_CHOOSE = guideChooseSolar;
export const IMG_GUIDE_EXPLAINED = guideSolarExplained;

const LEGACY_ASSET_MAP: Record<string, string> = {
  '/src/assets/images/hero_solar_living_room_1797808477065.jpg': HERO_IMAGE,
  '/src/assets/images/hero_solar_systems_1797824105274.jpg': HERO_SYSTEMS_IMAGE,
  '/src/assets/images/hero_solar_balanced_1798070373516.jpg': HERO_SYSTEMS_IMAGE,
  '/src/assets/images/story_solar_lifestyle_1797808476549.jpg': STORY_IMAGE,
  '/src/assets/images/story_classynt_transition_1798067249064.jpg': TRANSITION_STORY_IMAGE,
  '/src/assets/images/story_transition_simple_1798067544026.jpg': TRANSITION_STORY_IMAGE,
  '/src/assets/images/story_indoor_inverter_1798067682577.jpg': TRANSITION_STORY_IMAGE,
  '/src/assets/images/product_solar_fan_1797808475418.jpg': IMG_FAN,
  '/src/assets/images/product_solar_router_1797808476784.jpg': IMG_ROUTER,
  '/src/assets/images/product_solar_speaker_1797808477395.jpg': IMG_SPEAKER,
  '/src/assets/images/product_solar_lamp_1797808477362.jpg': IMG_LAMP,
  '/src/assets/images/cat_solar_power_bank_1798066759931.jpg': IMG_POWER_BANK,
  '/src/assets/images/guide_choose_clean_1798029114129.jpg': IMG_GUIDE_CHOOSE,
  '/src/assets/images/guide_solar_explained_1798029094760.jpg': IMG_GUIDE_EXPLAINED,
  '/assets/solar-hero.jpg': HERO_IMAGE,
};

/**
 * Resolves stored image URLs so legacy /src/assets/images/* strings stored in
 * Supabase rows automatically point to Vite-bundled production assets.
 */
export function resolveMediaUrl(url: string | null | undefined): string {
  const trimmed = (url ?? '').trim();
  if (!trimmed) return '';
  return LEGACY_ASSET_MAP[trimmed] ?? trimmed;
}

export function friendlyNetworkError(err: unknown, context: 'account' | 'checkout' | 'general' = 'general'): string {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  if (/load failed|failed to fetch|networkerror|network request failed|fetch failed/i.test(raw)) {
    if (context === 'account') {
      return 'Could not reach the account server. Check your connection (or pause your VPN) and try again, or continue as a guest.';
    }
    if (context === 'checkout') {
      return 'Could not connect to the payment server. Check your connection (or pause your VPN) and tap Pay again.';
    }
    return 'Network connection failed. Please check your internet (or pause your VPN) and try again.';
  }
  return raw || 'Something went wrong. Please try again.';
}
