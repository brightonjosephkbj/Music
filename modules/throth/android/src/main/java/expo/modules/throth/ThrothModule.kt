package expo.modules.throth

import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class ThrothModule : Module() {
    override fun definition() = ModuleDefinition {
        Name("Throth")

        AsyncFunction("extract") { movieUrl: String, promise: Promise ->
            val ctx = appContext.reactContext
            if (ctx == null) {
                promise.reject("E_CTX", "no context", null)
                return@AsyncFunction
            }
            ThrothExtractor(ctx.applicationContext).extract(movieUrl, 30000L) { url, err ->
                if (url != null) promise.resolve(url)
                else promise.reject("E_EXTRACT", err ?: "failed", null)
            }
        }
    }
}
