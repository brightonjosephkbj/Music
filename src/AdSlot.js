import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useAdsEnabled } from './adsConfig';
import { initAds, getStartIo } from './ads';

export default function AdSlot({ placement, children }) {
  const enabled = useAdsEnabled();
  const [loaded, setLoaded] = useState(false);
  useEffect(() => { initAds(); }, []);
  if (!enabled) return null;
  const sdk = children ? null : getStartIo();
  const Banner = sdk && sdk.StartIoBannerAd;
  // Box is visible only when there is custom content or a real ad loaded.
  // Until then the banner stays mounted (so it can request an ad) but is
  // collapsed to 1px and invisible, so nothing shows on screen.
  const show = !!children || loaded;
  return (
    <View
      pointerEvents={show ? 'auto' : 'none'}
      style={show
        ? { marginVertical: 12, marginHorizontal: 16, minHeight: 60, justifyContent: 'center', alignItems: 'center', borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.06)', overflow: 'hidden' }
        : { height: 1, opacity: 0, overflow: 'hidden' }}
    >
      {children || (Banner && (
        <Banner
          adTag={placement}
          onReceiveAd={() => setLoaded(true)}
          style={{ width: 320, height: 50 }}
        />
      ))}
    </View>
  );
}
