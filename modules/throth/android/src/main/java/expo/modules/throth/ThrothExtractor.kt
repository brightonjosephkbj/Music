package expo.modules.throth

import android.annotation.SuppressLint
import android.content.Context
import android.os.Handler
import android.os.Looper
import android.webkit.CookieManager
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import java.util.concurrent.atomic.AtomicBoolean

class ThrothExtractor(private val ctx: Context) {
    private val main = Handler(Looper.getMainLooper())
    private var web: WebView? = null
    private val done = AtomicBoolean(false)
    @Volatile private var embedUrl: String? = null
    @Volatile private var stage = 0

    companion object {
        const val UA = "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36"

        const val CLICK_ADA = """(() => {
            const btn = document.querySelector(".ada[data-host='1']") || document.querySelector(".ada");
            if (btn) { btn.removeAttribute("disabled"); btn.click(); return "Clicked ada"; }
            return "No ada";
        })()"""

        const val CLICK_PRIME = """(() => {
            const prime = document.getElementById("prime");
            if (prime) prime.click();
            if (typeof ply === "function") ply();
            return "Clicked prime";
        })()"""

        const val FIND_IFRAME = """(() => {
            const f = document.querySelector("iframe[src*='wootly'], iframe[src*='embed'], iframe[src*='/e/']");
            return f ? f.src : "";
        })()"""
    }

    private fun isEmbed(u: String) = u.contains("wootly.") && (u.contains("/e/") || u.contains("embed"))
    private fun isStream(u: String) = u.contains("source?") || u.contains(".mp4") || u.contains(".m3u8")

    private fun finish(url: String?, err: String?, cb: (String?, String?) -> Unit) {
        if (!done.compareAndSet(false, true)) return
        main.post {
            main.removeCallbacksAndMessages(null)
            web?.apply { stopLoading(); destroy() }
            web = null
            cb(url, err)
        }
    }

    private fun poll(w: WebView, movieUrl: String, cb: (String?, String?) -> Unit) {
        if (done.get()) return
        val e = embedUrl
        if (e != null) {
            stage = 2
            w.loadUrl(e, mapOf("Referer" to movieUrl))
            return
        }
        w.evaluateJavascript(FIND_IFRAME) { r ->
            val s = (r ?: "").trim('"').replace("\\/", "/")
            if (s.isNotEmpty() && s != "null" && embedUrl == null) embedUrl = s
        }
        main.postDelayed({ poll(w, movieUrl, cb) }, 500)
    }

    @SuppressLint("SetJavaScriptEnabled")
    fun extract(movieUrl: String, timeoutMs: Long, cb: (String?, String?) -> Unit) {
        main.post {
            val w = WebView(ctx)
            web = w
            w.settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true
                userAgentString = UA
                mediaPlaybackRequiresUserGesture = false
                setSupportMultipleWindows(false)
                javaScriptCanOpenWindowsAutomatically = false
                mixedContentMode = WebSettings.MIXED_CONTENT_ALWAYS_ALLOW
            }
            CookieManager.getInstance().setAcceptThirdPartyCookies(w, true)

            w.webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {
                    val u = request.url.toString()
                    if (stage == 2 && isStream(u)) finish(u, null, cb)
                    else if (stage == 1 && embedUrl == null && isEmbed(u)) embedUrl = u
                    return null
                }

                override fun onPageFinished(view: WebView, url: String?) {
                    if (stage == 2 && url != null && url != "about:blank") {
                        main.postDelayed({ view.evaluateJavascript(CLICK_PRIME, null) }, 1500)
                        main.postDelayed({ view.evaluateJavascript(CLICK_PRIME, null) }, 4000)
                    }
                }
            }

            main.postDelayed({ finish(null, "timeout", cb) }, timeoutMs)
            stage = 0
            w.loadUrl(movieUrl)
            main.postDelayed({
                stage = 1
                w.evaluateJavascript(CLICK_ADA, null)
                poll(w, movieUrl, cb)
            }, 4000)
        }
    }
}
