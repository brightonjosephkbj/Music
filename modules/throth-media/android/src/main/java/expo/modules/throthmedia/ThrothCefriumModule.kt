package expo.modules.throthmedia

import android.app.Activity
import android.content.Context
import android.os.Handler
import android.os.Looper
import android.webkit.ValueCallback
import android.widget.FrameLayout
import com.cefrium.CefriumBrowser
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.viewevent.EventDispatcher
import expo.modules.kotlin.views.ExpoView
import org.json.JSONObject

class CefriumBrowserView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
    val browser: CefriumBrowser
    private val uiHandler = Handler(Looper.getMainLooper())

    val onPageLoaded by EventDispatcher<Map<String, Any?>>()
    val onLoadingStateChange by EventDispatcher<Map<String, Any?>>()
    val onConsoleMessage by EventDispatcher<Map<String, Any?>>()

    init {
        layoutParams = FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.MATCH_PARENT,
            FrameLayout.LayoutParams.MATCH_PARENT
        )

        val activity = context as? Activity
            ?: throw IllegalStateException("CefriumBrowser requires an Activity context.")

        browser = CefriumBrowser.createWithSurface(activity)

        browser.surfaceContainer?.let { addView(it) }

        setupDevToolsListeners()
    }

    private fun setupDevToolsListeners() {
        try {
            browser.setDevToolsEventListener { method, paramsJson ->
                uiHandler.post {
                    try {
                        val json = JSONObject(paramsJson)
                        when (method) {
                            "Page.loadEventFired" -> {
                                onPageLoaded(mapOf("url" to browser.url))
                            }
                            "Page.domContentEventFired" -> {
                                onLoadingStateChange(mapOf("loading" to false, "url" to browser.url))
                            }
                            "Runtime.consoleAPICalled" -> {
                                val args = json.optJSONArray("args")
                                val msg = if (args != null && args.length() > 0) args.optJSONObject(0)?.optString("value") ?: "" else paramsJson
                                val level = json.optString("type", "log")
                                onConsoleMessage(mapOf("message" to msg, "level" to level))
                            }
                            else -> {}
                        }
                    } catch (e: Exception) {}
                }
            }
        } catch (e: Exception) {}
    }

    fun loadUrl(url: String) {
        uiHandler.post {
            browser.loadUrl(url)
            onLoadingStateChange(mapOf("loading" to true, "url" to url))
        }
    }

    fun goBack() {
        uiHandler.post {
            if (browser.canGoBack()) {
                browser.goBack()
            }
        }
    }

    fun goForward() {
        uiHandler.post {
            if (browser.canGoForward()) {
                browser.goForward()
            }
        }
    }

    fun reload() {
        uiHandler.post {
            browser.reload()
        }
    }

    fun evaluateJavaScript(script: String, callback: (String) -> Unit) {
        uiHandler.post {
            browser.evaluateJavaScript(script, ValueCallback { result ->
                callback(result ?: "")
            })
        }
    }

    fun callDevToolsMethod(method: String, paramsJson: String, callback: (String) -> Unit) {
        uiHandler.post {
            browser.executeDevToolsMethod(method, paramsJson) { success, response ->
                callback(if (success) (response ?: "{}") else "{\"error\":\"devtools call failed\"}")
            }
        }
    }

    fun onDestroy() {
        try {
            browser.close()
        } catch (e: Exception) {}
    }
}

class ThrothCefriumModule : Module() {
    override fun definition() = ModuleDefinition {
        Name("ThrothCefrium")

        View(CefriumBrowserView::class) {
            OnViewDestroys { view: CefriumBrowserView ->
                view.onDestroy()
            }

            Prop("url") { view: CefriumBrowserView, url: String ->
                view.loadUrl(url)
            }

            AsyncFunction("loadUrl") { view: CefriumBrowserView, url: String ->
                view.loadUrl(url)
            }

            AsyncFunction("goBack") { view: CefriumBrowserView ->
                view.goBack()
            }

            AsyncFunction("goForward") { view: CefriumBrowserView ->
                view.goForward()
            }

            AsyncFunction("reload") { view: CefriumBrowserView ->
                view.reload()
            }

            AsyncFunction("evaluateJavaScript") { view: CefriumBrowserView, script: String, promise: expo.modules.kotlin.Promise ->
                try {
                    view.evaluateJavaScript(script) { result ->
                        promise.resolve(result)
                    }
                } catch (e: Exception) {
                    promise.reject("E_CEFRIUM_JS", e.message, e)
                }
            }

            AsyncFunction("callDevToolsMethod") { view: CefriumBrowserView, method: String, params: Map<String, Any>?, promise: expo.modules.kotlin.Promise ->
                try {
                    val paramsJson = if (params != null) JSONObject(params).toString() else "{}"
                    view.callDevToolsMethod(method, paramsJson) { response ->
                        promise.resolve(response)
                    }
                } catch (e: Exception) {
                    promise.reject("E_CEFRIUM_DEVTOOLS", e.message, e)
                }
            }

            Events("onPageLoaded", "onLoadingStateChange", "onConsoleMessage")
        }
    }
}
