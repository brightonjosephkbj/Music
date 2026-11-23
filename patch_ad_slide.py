# Patch: real Start.io banner inside the hero card.
# Each edit asserts its anchor exists exactly once, so a bad match fails loudly.

def patch(path, edits):
    s = open(path).read()
    for old, new in edits:
        assert s.count(old) == 1, f"anchor not unique/found in {path}: {old[:50]}"
        s = s.replace(old, new)
    open(path, "w").write(s)

# 1) HomeScreen: mark the placeholder slide as an ad slide
patch("screens/HomeScreen.js", [
    ('    key: "ad",\n', '    key: "ad",\n    ad: true,\n'),
])

# 2) HomeHeroCard: import ads helpers, add AdSlide, route ad slides to it
ADSLIDE = '''function AdSlide({ s }) {
  // Placeholder text shows until the Start.io banner reports it loaded.
  const [loaded, setLoaded] = useState(false);
  useEffect(() => { initAds(); }, []);
  const sdk = getStartIo();
  const Banner = sdk && sdk.StartIoBannerAd;
  return (
    <View style={styles.slide}>
      <LinearGradient
        colors={s.colors}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.adCol}>
        <Text style={styles.label}>{s.label}</Text>
        {!loaded && (
          <>
            <Text style={styles.title} numberOfLines={2}>{s.title}</Text>
            <Text style={styles.tagline} numberOfLines={1}>{s.tagline}</Text>
          </>
        )}
        {Banner && (
          <View style={{ marginTop: 12 }}>
            <Banner
              adTag="hero"
              onReceiveAd={() => setLoaded(true)}
              style={{ width: 320, height: 50 }}
            />
          </View>
        )}
      </View>
    </View>
  );
}

export default function HeroCard({ slides = [] }) {'''

patch("components/home/HomeHeroCard.js", [
    ('import { Ionicons } from "@expo/vector-icons";\n',
     'import { Ionicons } from "@expo/vector-icons";\nimport { initAds, getStartIo } from "../../src/ads";\n'),
    ('export default function HeroCard({ slides = [] }) {', ADSLIDE),
    ('{slides.map((s) => (',
     '{slides.map((s) => s.ad ? (\n            <AdSlide key={s.key} s={s} />\n          ) : ('),
    ('  dots: { flexDirection',
     '  adCol: { alignItems: "center", justifyContent: "center", width: "100%", paddingHorizontal: 14 },\n  dots: { flexDirection'),
])
print("patched OK")
