import re, ast

path = "components/home/HomeHeroCard.js"
s = open(path).read()

def rep(old, new):
    global s
    assert s.count(old) == 1, f"anchor not unique/found: {old[:50]}"
    s = s.replace(old, new)

# 1) Replace the whole AdSlide component (works whether or not the earlier
#    text patch was applied). The slide is 0px wide until the ad loads.
NEW_AD = '''function AdSlide({ s, ready, onLoaded }) {
  useEffect(() => { initAds(); }, []);
  const sdk = getStartIo();
  const Banner = sdk && sdk.StartIoBannerAd;
  if (!Banner) return null;
  return (
    <View style={[styles.slide, !ready && { width: 0, overflow: "hidden" }]}>
      <LinearGradient
        colors={s.colors}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.adCol}>
        <Text style={styles.label}>{s.label}</Text>
        <View style={{ marginTop: 12 }}>
          <Banner
            adTag="hero"
            onReceiveAd={onLoaded}
            style={{ width: 320, height: 50 }}
          />
        </View>
      </View>
    </View>
  );
}

export default function HeroCard({ slides = [] }) {'''

pat = re.compile(r"function AdSlide\(\{ s \}\) \{.*?\n\}\n\nexport default function HeroCard\(\{ slides = \[\] \}\) \{", re.S)
s, n = pat.subn(lambda m: NEW_AD, s)
assert n == 1, "AdSlide block not found"

# 2) Track whether the ad loaded; count only visible slides
rep("  const [index, setIndex] = useState(0);\n",
    "  const [index, setIndex] = useState(0);\n"
    "  const [adReady, setAdReady] = useState(false);\n"
    "  const hasAd = slides.some((x) => x.ad);\n"
    "  const count = slides.length - (hasAd && !adReady ? 1 : 0);\n")

# 3) Auto-swipe and dots use the visible count
rep("if (slides.length < 2) return;", "if (count < 2) return;")
rep("(indexRef.current + 1) % slides.length", "(indexRef.current + 1) % count")
rep("}, [slides.length]);", "}, [count]);")
rep("{slides.length > 1 && (", "{count > 1 && (")
rep("{slides.map((s, i) => (",
    "{slides.filter((x) => !x.ad || adReady).map((s, i) => (")

# 4) Pass the ready state to the ad slide
rep("<AdSlide key={s.key} s={s} />",
    "<AdSlide key={s.key} s={s} ready={adReady} onLoaded={() => setAdReady(true)} />")

open(path, "w").write(s)
print("patched OK")
