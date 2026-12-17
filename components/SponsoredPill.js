import React, { useRef } from "react";
import { View, Linking } from "react-native";
import { WebView } from "react-native-webview";

const BASE = "https://b24j.top";
const HTML = `<html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;background:transparent">
<script>atOptions={key:'bb0f7ff023cf30855be70457fe3470f1',format:'iframe',height:50,width:320,params:{}};</script>
<script data-cfasync="false" src="https://bicea.org/22/bb0f7ff023cf30855be70457fe3470f1"></script>
</body></html>`;

export default function SponsoredPill({ style }) {
  const touched = useRef(0);
  const open = (url) => Linking.openURL(url).catch(() => {});
  return (
    <View style={[{ width: 320, height: 50, alignSelf: "center" }, style]} onTouchStart={() => { touched.current = Date.now(); }}>
      <WebView
        source={{ html: HTML, baseUrl: BASE }}
        originWhitelist={["*"]}
        style={{ backgroundColor: "transparent" }}
        scrollEnabled={false}
        onOpenWindow={(e) => open(e.nativeEvent.targetUrl)}
        onShouldStartLoadWithRequest={(r) => {
          if (Date.now() - touched.current < 3000 && /^https?:/.test(r.url) && !r.url.startsWith(BASE)) {
            touched.current = 0;
            open(r.url);
            return false;
          }
          return true;
        }}
      />
    </View>
  );
}
