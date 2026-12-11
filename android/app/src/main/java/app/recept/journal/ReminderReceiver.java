package app.recept.journal;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;

import org.json.JSONArray;

import java.time.DateTimeException;
import java.time.ZonedDateTime;
import java.util.Collections;
import java.util.LinkedHashSet;
import java.util.Set;

public final class ReminderReceiver extends BroadcastReceiver {
    private static final String CHANNEL = "medication";
    private static final String FIRE = "app.recept.journal.MEDICATION_REMINDER";

    private static SharedPreferences settings(Context context) {
        return context.getSharedPreferences("reminders", Context.MODE_PRIVATE);
    }

    private static Set<String> entries(Context context) {
        return settings(context).getStringSet("times", Collections.emptySet());
    }

    private static Set<String> times(Set<String> entries) {
        Set<String> times = new LinkedHashSet<>();
        for (String entry : entries) times.add(ReminderSchedule.parse(entry).time());
        return times;
    }

    static boolean isEnabled(Context context) {
        return settings(context).getBoolean("enabled", false);
    }

    static boolean canNotify(Context context) {
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        NotificationChannel channel = manager.getNotificationChannel(CHANNEL);
        return manager.areNotificationsEnabled()
                && (channel == null || channel.getImportance() != NotificationManager.IMPORTANCE_NONE);
    }

    static void createChannel(Context context) {
        NotificationChannel channel = new NotificationChannel(
                CHANNEL, "복약 알림", NotificationManager.IMPORTANCE_DEFAULT);
        context.getSystemService(NotificationManager.class).createNotificationChannel(channel);
    }

    static void setEnabled(Context context, boolean enabled) {
        settings(context).edit().putBoolean("enabled", enabled).apply();
        reschedule(context);
    }

    static void replaceSchedules(Context context, JSONArray values) {
        if (values == null || values.length() > 10000) return;
        Set<String> updated = new LinkedHashSet<>();
        for (int index = 0; index < values.length(); index++) {
            String value = values.optString(index);
            try {
                ReminderSchedule.parse(value);
            } catch (IllegalArgumentException | DateTimeException invalid) {
                return;
            }
            updated.add(value);
        }
        Set<String> previous = entries(context);
        if (previous.equals(updated)) return;
        settings(context).edit().putStringSet("times", updated).apply();
        AlarmManager alarms = context.getSystemService(AlarmManager.class);
        for (String time : times(previous)) alarms.cancel(operation(context, time));
        if (isEnabled(context)) {
            for (String time : times(updated)) schedule(context, time);
        }
    }

    private static PendingIntent operation(Context context, String time) {
        Intent intent = new Intent(context, ReminderReceiver.class)
                .setAction(FIRE).setData(Uri.fromParts("ibd-reminder", time, null)).putExtra("time", time);
        return PendingIntent.getBroadcast(context, 0, intent, PendingIntent.FLAG_IMMUTABLE);
    }

    private static void schedule(Context context, String time) {
        ZonedDateTime now = ZonedDateTime.now();
        ZonedDateTime next = null;
        for (String entry : entries(context)) {
            ReminderSchedule schedule = ReminderSchedule.parse(entry);
            if (!schedule.time().equals(time)) continue;
            ZonedDateTime candidate = schedule.nextAfter(now);
            if (next == null || candidate.isBefore(next)) next = candidate;
        }
        if (next != null) context.getSystemService(AlarmManager.class).setAndAllowWhileIdle(
                AlarmManager.RTC_WAKEUP, next.toInstant().toEpochMilli(), operation(context, time));
    }

    private static void reschedule(Context context) {
        AlarmManager alarms = context.getSystemService(AlarmManager.class);
        for (String time : times(entries(context))) {
            alarms.cancel(operation(context, time));
            if (isEnabled(context)) schedule(context, time);
        }
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        if (!FIRE.equals(intent.getAction())) {
            reschedule(context);
            return;
        }
        String time = intent.getStringExtra("time");
        if (time == null || !isEnabled(context) || !times(entries(context)).contains(time)) return;
        schedule(context, time);
        if (!canNotify(context)) return;
        createChannel(context);
        Intent launch = new Intent(context, MainActivity.class).setAction(MainActivity.OPEN_MEDICATION)
                .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent open = PendingIntent.getActivity(context, 0, launch, PendingIntent.FLAG_IMMUTABLE);
        Notification notification = new Notification.Builder(context, CHANNEL)
                .setSmallIcon(R.drawable.ic_reminder)
                .setContentTitle("복약 알림")
                .setContentText("예약한 복용 시간을 확인하세요.")
                .setVisibility(Notification.VISIBILITY_PRIVATE)
                .setContentIntent(open)
                .setAutoCancel(true)
                .build();
        context.getSystemService(NotificationManager.class).notify(time, 1, notification);
    }
}
