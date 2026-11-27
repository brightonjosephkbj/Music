package expo.modules.throthmedia

import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class ThrothModule : Module() {
  companion object {
    init {
      System.loadLibrary("throth")
    }
  }

  external fun nativeSearch(query: String): String

  override fun definition() = ModuleDefinition {
    Name("ThrothMedia")

    AsyncFunction("search") { query: String, promise: Promise ->
      Thread {
        try {
          val json = nativeSearch(query)
          promise.resolve(json)
        } catch (t: Throwable) {
          promise.reject("E_THROTH_SEARCH", t.message ?: "search failed", t)
        }
      }.start()
      Unit
    }
  }
}
