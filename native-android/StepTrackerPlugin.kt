package com.arcanesteps.app

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

@CapacitorPlugin(name = "StepTracker")
class StepTrackerPlugin : Plugin() {

    @PluginMethod
    fun startService(call: PluginCall) {
        val ctx = context
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            if (ContextCompat.checkSelfPermission(ctx, Manifest.permission.ACTIVITY_RECOGNITION) != PackageManager.PERMISSION_GRANTED) {
                activity?.let {
                    ActivityCompat.requestPermissions(it, arrayOf(Manifest.permission.ACTIVITY_RECOGNITION), 2001)
                }
                val ret = JSObject()
                ret.put("started", false)
                ret.put("message", "Permission requested")
                call.resolve(ret)
                return
            }
        }
        val intent = Intent(ctx, StepService::class.java)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            ctx.startForegroundService(intent)
        } else {
            ctx.startService(intent)
        }
        val ret = JSObject()
        ret.put("started", true)
        call.resolve(ret)
    }

    @PluginMethod
    fun getPendingSteps(call: PluginCall) {
        val prefs = context.getSharedPreferences("arcane_steps_prefs", Context.MODE_PRIVATE)
        val pending = prefs.getLong("pending_steps", 0L)
        if (pending > 0) {
            prefs.edit().putLong("pending_steps", 0L).apply()
        }
        val ret = JSObject()
        ret.put("steps", pending)
        call.resolve(ret)
    }
}
