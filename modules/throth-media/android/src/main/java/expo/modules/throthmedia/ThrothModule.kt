package expo.modules.throthmedia

import android.os.Build
import org.json.JSONObject
import java.util.concurrent.TimeUnit
import java.io.IOException
import java.io.FileOutputStream
import okhttp3.Request
import okhttp3.OkHttpClient
import android.net.Uri
import android.webkit.WebView
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import android.util.Log
import java.io.BufferedReader
import java.io.File
import java.io.InputStreamReader
import java.net.InetSocketAddress
import java.net.Socket
import java.nio.ByteBuffer
import java.nio.channels.SocketChannel

class ThrothModule : Module() {
  companion object {
    private const val TAG = "ThrothModule"
    init {
      try {
        try { System.loadLibrary("throth") } catch (e: UnsatisfiedLinkError) { Log.e(TAG, "libthroth.so missing", e) }
      } catch (t: Throwable) {
        Log.e(TAG, "libthroth.so failed to load", t)
      }
    }
  }

  external fun nativeSearch(query: String): String
  external fun nativeMovieSearch(query: String): String
  external fun nativeMovieExtract(movieUrl: String): String
  external fun nativePopular(): String
  external fun nativeMovieDetails(movieUrl: String): String
  external fun nativeMusicSearch(query: String): String
  external fun nativeMusicStream(trackUrl: String): String
  external fun nativeMusicDownload(trackUrl: String, title: String, outDir: String): String

  override fun definition() = ModuleDefinition {
    Name("ThrothMedia")

    // Enable WebView debugging globally for Chromium DevTools Protocol discovery
    Function("setWebContentsDebuggingEnabled") { enabled: Boolean ->
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.KITKAT) {
        WebView.setWebContentsDebuggingEnabled(enabled)
        Log.i(TAG, "WebView debugging enabled set to: $enabled")
        true
      } else {
        false
      }
    }

    // Discover webview devtools abstract unix socket and diagnose CDP accessibility
    AsyncFunction("diagnoseCdp") { promise: Promise ->
      Thread {
        try {
          val pid = android.os.Process.myPid()
          Log.i(TAG, "Diagnosing CDP for PID: $pid")
          
          val socketsFound = mutableListOf<String>()
          try {
            val procUnix = File("/proc/net/unix")
            if (procUnix.exists()) {
              val reader = BufferedReader(InputStreamReader(procUnix.inputStream()))
              var line: String? = reader.readLine()
              while (line != null) {
                if (line.contains("webview_devtools_remote") || line.contains("webview")) {
                  socketsFound.add(line.trim())
                }
                line = reader.readLine()
              }
              reader.close()
            }
          } catch (e: Throwable) {
            Log.w(TAG, "Failed reading /proc/net/unix: ${e.message}")
          }

          val abstractSocketName = "webview_devtools_remote_$pid"
          
          // Test connecting to abstract unix socket directly via Java LocalSocket / SocketChannel if supported
          var abstractSocketAccessible = false
          var testError = ""
          try {
            // In Android / Linux, abstract unix socket names start with a null byte '\0'
            val socketAddress = android.net.LocalSocketAddress(
              abstractSocketName,
              android.net.LocalSocketAddress.Namespace.ABSTRACT
            )
            val localSocket = android.net.LocalSocket()
            localSocket.connect(socketAddress)
            abstractSocketAccessible = localSocket.isConnected
            localSocket.close()
          } catch (t: Throwable) {
            testError = t.message ?: t.javaClass.simpleName
          }

          val diagnostics = mapOf(
            "pid" to pid,
            "abstractSocketName" to abstractSocketName,
            "socketsFoundInProc" to socketsFound,
            "abstractSocketAccessible" to abstractSocketAccessible,
            "connectionError" to testError,
            "message" to if (abstractSocketAccessible) "CDP abstract socket connected successfully!" else "Abstract socket connection failed or restricted: $testError"
          )

          promise.resolve(org.json.JSONObject(diagnostics).toString())
        } catch (e: Throwable) {
          promise.reject("E_CDP_DIAGNOSTIC", e.message ?: "CDP diagnosis failed", e)
        }
      }.start()
      Unit
    }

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

    AsyncFunction("musicSearch") { query: String, promise: Promise ->
      Thread {
        try { promise.resolve(nativeMusicSearch(query)) }
        catch (t: Throwable) { promise.reject("E_THROTH_MUSIC_SEARCH", t.message ?: "music search failed", t) }
      }.start()
      Unit
    }

    AsyncFunction("musicStream") { trackUrl: String, promise: Promise ->
      Thread {
        try { promise.resolve(nativeMusicStream(trackUrl)) }
        catch (t: Throwable) { promise.reject("E_THROTH_MUSIC_STREAM", t.message ?: "music stream failed", t) }
      }.start()
      Unit
    }

    AsyncFunction("youtubeDownload") { streamUrl: String, destinationUri: String, headersJson: String, promise: Promise ->
      Thread {
        try {
          val uri = Uri.parse(destinationUri)
          if (uri.scheme != "file") {
            throw IOException("Destination must be a private file:// URI")
          }

          val outputFile = File(uri.path ?: throw IOException("Invalid destination path"))
          outputFile.parentFile?.mkdirs()

          val headers = JSONObject(headersJson)
          val requestBuilder = Request.Builder().url(streamUrl).get()
          val keys = headers.keys()
          while (keys.hasNext()) {
            val key = keys.next()
            requestBuilder.header(key, headers.getString(key))
          }

          val client = OkHttpClient.Builder()
            .connectTimeout(30, TimeUnit.SECONDS)
            .readTimeout(120, TimeUnit.SECONDS)
            .followRedirects(true)
            .build()

          client.newCall(requestBuilder.build()).execute().use { response ->
            if (!response.isSuccessful) {
              val detail = response.body?.string()?.take(500) ?: ""
              throw IOException("YouTube OkHttp HTTP ${response.code}: $detail")
            }

            val body = response.body ?: throw IOException("Empty HTTP response body")
            val contentType = body.contentType()?.toString() ?: ""
            val written = body.byteStream().use { input ->
              FileOutputStream(outputFile).use { output ->
                input.copyTo(output)
              }
            }

            if (written <= 0L) throw IOException("OkHttp downloaded an empty file")

            promise.resolve(JSONObject().apply {
              put("status", response.code)
              put("path", outputFile.absolutePath)
              put("size", written)
              put("contentType", contentType)
            }.toString())
          }
        } catch (t: Throwable) {
          promise.reject("E_YOUTUBE_DOWNLOAD", t.message ?: "Native YouTube download failed", t)
        }
      }.start()
      Unit
    }

    AsyncFunction("musicDownload") { trackUrl: String, title: String, outDir: String, promise: Promise ->
      Thread {
        try { promise.resolve(nativeMusicDownload(trackUrl, title, outDir)) }
        catch (t: Throwable) { promise.reject("E_THROTH_MUSIC_DOWNLOAD", t.message ?: "music download failed", t) }
      }.start()
      Unit
    }

    AsyncFunction("popular") { promise: Promise ->
      Thread {
        try {
          promise.resolve(nativePopular())
        } catch (t: Throwable) {
          promise.reject("E_THROTH_POPULAR", t.message ?: "popular failed", t)
        }
      }.start()
      Unit
    }

    AsyncFunction("movieDetails") { movieUrl: String, promise: Promise ->
      Thread {
        try {
          promise.resolve(nativeMovieDetails(movieUrl))
        } catch (t: Throwable) {
          promise.reject("E_THROTH_MOVIE_DETAILS", t.message ?: "movie details failed", t)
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
