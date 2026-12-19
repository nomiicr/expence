package expo.modules.smsreader

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.net.Uri
import android.os.Build
import android.provider.Telephony
import android.util.Log
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

private const val TAG = "SmsReader"
private const val EVENT = "onSmsReceived"

/**
 * Read-only SMS access. It can list inbox messages and notify JS when a new SMS arrives
 * while the app is running. It cannot send, delete or modify messages.
 */
class SmsReaderModule : Module() {
  private var receiver: BroadcastReceiver? = null

  override fun definition() = ModuleDefinition {
    Name("SmsReader")

    Events(EVENT)

    /**
     * Inbox messages newer than [sinceMs] (epoch millis), newest first, at most [limit].
     * When [addresses] is non-empty only those senders are returned.
     */
    AsyncFunction("getMessages") { sinceMs: Double, limit: Int, addresses: List<String> ->
      val context = appContext.reactContext ?: throw IllegalStateException("No React context")
      val out = ArrayList<Map<String, Any>>()
      val selection = StringBuilder("date > ?")
      val args = arrayListOf(sinceMs.toLong().toString())
      if (addresses.isNotEmpty()) {
        selection.append(" AND address IN (")
        selection.append(addresses.joinToString(",") { "?" })
        selection.append(")")
        args.addAll(addresses)
      }
      val cursor = context.contentResolver.query(
        Uri.parse("content://sms/inbox"),
        arrayOf("_id", "address", "body", "date"),
        selection.toString(),
        args.toTypedArray(),
        "date DESC"
      )
      cursor?.use { c ->
        val idIdx = c.getColumnIndexOrThrow("_id")
        val addrIdx = c.getColumnIndexOrThrow("address")
        val bodyIdx = c.getColumnIndexOrThrow("body")
        val dateIdx = c.getColumnIndexOrThrow("date")
        while (c.moveToNext() && out.size < limit) {
          out.add(
            mapOf(
              "id" to (c.getString(idIdx) ?: ""),
              "address" to (c.getString(addrIdx) ?: ""),
              "body" to (c.getString(bodyIdx) ?: ""),
              "date" to c.getLong(dateIdx).toDouble()
            )
          )
        }
      }
      return@AsyncFunction out
    }

    OnStartObserving(EVENT) { register() }
    OnStopObserving(EVENT) { unregister() }
    OnDestroy { unregister() }
  }

  private fun register() {
    if (receiver != null) return
    val context = appContext.reactContext ?: return
    val r = object : BroadcastReceiver() {
      override fun onReceive(ctx: Context?, intent: Intent?) {
        if (intent?.action != Telephony.Sms.Intents.SMS_RECEIVED_ACTION) return
        try {
          val parts = Telephony.Sms.Intents.getMessagesFromIntent(intent) ?: return
          if (parts.isEmpty()) return
          val address = parts[0].displayOriginatingAddress ?: parts[0].originatingAddress ?: ""
          val body = parts.joinToString("") { it.messageBody ?: "" }
          val date = parts[0].timestampMillis
          sendEvent(
            EVENT,
            mapOf("id" to "live-$address-$date", "address" to address, "body" to body, "date" to date.toDouble())
          )
        } catch (e: Exception) {
          Log.e(TAG, "Failed to read incoming SMS", e)
        }
      }
    }
    val filter = IntentFilter(Telephony.Sms.Intents.SMS_RECEIVED_ACTION)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      context.registerReceiver(r, filter, Context.RECEIVER_EXPORTED)
    } else {
      context.registerReceiver(r, filter)
    }
    receiver = r
  }

  private fun unregister() {
    val r = receiver ?: return
    try {
      appContext.reactContext?.unregisterReceiver(r)
    } catch (e: Exception) {
      Log.w(TAG, "unregister failed", e)
    }
    receiver = null
  }
}
