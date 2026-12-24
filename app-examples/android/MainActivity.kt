package com.example.poepay

import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.TextView
import android.app.Activity
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

/**
 * Minimal Android (Kotlin) example. Sandbox only: do not ship the merchant API
 * key in a production app; create payments on your game server instead.
 */
class MainActivity : Activity() {
    // Android emulator -> host machine is 10.0.2.2.
    private var baseUrl = "http://10.0.2.2:8090"
    private var apiKey = "sk_test"

    private lateinit var item: EditText
    private lateinit var amount: EditText
    private lateinit var user: EditText
    private lateinit var status: TextView
    private lateinit var payUrl: TextView
    private var payId: String? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val pad = (16 * resources.displayMetrics.density).toInt()

        item = EditText(this).apply { setText("gold_sword") }
        amount = EditText(this).apply { setText("10") }
        user = EditText(this).apply { setText("12345-67") }
        status = TextView(this).apply { text = "idle" }
        payUrl = TextView(this).apply { text = "" }

        val create = Button(this).apply {
            text = "Create payment"
            setOnClickListener { createPayment() }
        }
        val poll = Button(this).apply {
            text = "Poll status"
            setOnClickListener { payId?.let { pollPayment(it) } }
        }
        val simulate = Button(this).apply {
            text = "Simulate payment (sandbox)"
            setOnClickListener { payId?.let { simulatePayment(it) } }
        }
        val open = Button(this).apply {
            text = "Open pay_url"
            setOnClickListener {
                val u = payUrl.text.toString()
                if (u.startsWith("http")) startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(u)))
            }
        }

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(pad, pad, pad, pad)
            addView(TextView(this@MainActivity).apply { text = "PoE Pay - Android sandbox" })
            addView(item)
            addView(amount)
            addView(user)
            addView(create)
            addView(poll)
            addView(simulate)
            addView(open)
            addView(status)
            addView(payUrl)
            addView(TextView(this@MainActivity).apply {
                text = "Sandbox only: production API keys belong on your server."
            })
        }
        setContentView(root)
    }

    private fun createPayment() {
        status.text = "creating..."
        val body = JSONObject()
            .put("item", item.text.toString())
            .put("amount", amount.text.toString())
            .put("user", user.text.toString())
        request("POST", "/v1/app/pay", body)
    }

    private fun pollPayment(id: String) {
        status.text = "polling..."
        request("GET", "/v1/app/pay/$id?wait=30s", null)
    }

    private fun simulatePayment(id: String) {
        status.text = "simulating..."
        request("POST", "/v1/sandbox/pay/$id/simulate", null)
    }

    private fun request(method: String, path: String, body: JSONObject?) {
        Thread {
            try {
                val conn = (URL(baseUrl.trimEnd('/') + path).openConnection() as HttpURLConnection).apply {
                    requestMethod = method
                    connectTimeout = 15_000
                    readTimeout = 35_000
                    setRequestProperty("Authorization", "Bearer $apiKey")
                    setRequestProperty("Accept", "application/json")
                    if (body != null) {
                        doOutput = true
                        setRequestProperty("Content-Type", "application/json")
                        outputStream.use { it.write(body.toString().toByteArray()) }
                    }
                }
                val code = conn.responseCode
                val stream = if (code in 200..299) conn.inputStream else conn.errorStream
                val text = stream?.bufferedReader()?.use { it.readText() } ?: ""
                val json = if (text.isNotEmpty()) JSONObject(text) else JSONObject()
                runOnUiThread {
                    if (code !in 200..299) {
                        status.text = "HTTP $code: ${json.optString("error", text)}"
                    } else {
                        payId = json.optString("pay_id")
                        status.text = "status: ${json.optString("status")}"
                        payUrl.text = json.optString("pay_url")
                    }
                }
                conn.disconnect()
            } catch (e: Exception) {
                runOnUiThread { status.text = "error: ${e.message}" }
            }
        }.start()
    }
}

