package expo.modules.throthmedia

import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class ThrothModule : Module() {
  companion object {
    init {
      try {
        try { System.loadLibrary("throth") } catch (e: UnsatisfiedLinkError) { android.util.Log.e("Throth", "libthroth.so missing", e) }
      } catch (t: Throwable) {
        android.util.Log.e("ThrothModule", "libthroth.so failed to load", t)
      }
    }
  }

  external fun nativeSearch(query: String): String
  external fun nativeMovieSearch(query: String): String
  external fun nativeMovieExtract(movieUrl: String): String

  override fun definition() = ModuleDefinition {
    Name("ThrothMedia")

    AsyncFunction("search") { query: String, promise: Promise ->
      Thread {
        try {
          promise.resolve(nativeSearch(query))
        } catch (t: Throwable) {
          promise.reject("E_THROTH_SEARCH", t.message ?: "search failed", t)
        }
      }.start()
      Unit
    }

    AsyncFunction("movieSearch") { query: String, promise: Promise ->
      Thread {
        try {
          promise.resolve(nativeMovieSearch(query))
        } catch (t: Throwable) {
          promise.reject("E_THROTH_MOVIE_SEARCH", t.message ?: "movie search failed", t)
        }
      }.start()
      Unit
    }

    AsyncFunction("movieExtract") { movieUrl: String, promise: Promise ->
      Thread {
        try {
          promise.resolve(nativeMovieExtract(movieUrl))
        } catch (t: Throwable) {
          promise.reject("E_THROTH_MOVIE_EXTRACT", t.message ?: "movie extraction failed", t)
        }
      }.start()
      Unit
    }
  }
}
