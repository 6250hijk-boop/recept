package app.recept.journal;

import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZonedDateTime;
import java.time.temporal.ChronoUnit;

final class ReminderSchedule {
    private final LocalTime time;
    private final int days;
    private final LocalDate firstDate;

    private ReminderSchedule(LocalTime time, int days, LocalDate firstDate) {
        this.time = time;
        this.days = days;
        this.firstDate = firstDate;
    }

    static ReminderSchedule parse(String value) {
        String[] parts = value.split("\\|", -1);
        if (!parts[0].matches("(?:[01][0-9]|2[0-3]):[0-5][0-9]")) {
            throw new IllegalArgumentException("Invalid reminder time");
        }
        LocalTime time = LocalTime.parse(parts[0]);
        if (parts.length == 1) return new ReminderSchedule(time, 1, null);
        if (parts.length != 3 || !parts[1].matches("7|14") || !parts[2].matches("[0-9]{4}-[0-9]{2}-[0-9]{2}")) {
            throw new IllegalArgumentException("Invalid reminder cycle");
        }
        return new ReminderSchedule(time, Integer.parseInt(parts[1]), LocalDate.parse(parts[2]));
    }

    String time() {
        return time.toString();
    }

    ZonedDateTime nextAfter(ZonedDateTime now) {
        LocalDate today = now.toLocalDate();
        LocalDate date = today;
        if (firstDate != null) {
            long elapsed = ChronoUnit.DAYS.between(firstDate, today);
            date = firstDate.plusDays(Math.max(0, elapsed / days) * days);
        }
        ZonedDateTime next = date.atTime(time).atZone(now.getZone());
        return next.isAfter(now) ? next : date.plusDays(days).atTime(time).atZone(now.getZone());
    }
}
