import { query } from '../db';
import { notify } from '../notify';

/** Hourly job: remind enrolled students about assignments due within 24 hours. Deduplicated per day. */
export function startReminders() {
  const run = async () => {
    try {
      const { rows } = await query(
        `SELECT e.student_id, u.email, ('Reminder: ' || a.title || ' is due within 24 hours.') AS msg
         FROM assignments a
         JOIN course_enrollments e ON e.course_id = a.course_id
         JOIN users u ON u.id = e.student_id
         WHERE a.due_at BETWEEN now() AND now() + interval '24 hours'
           AND NOT EXISTS (
             SELECT 1 FROM notifications n
             WHERE n.user_id = e.student_id
               AND n.message = ('Reminder: ' || a.title || ' is due within 24 hours.')
               AND n.created_at > now() - interval '24 hours'
           )`,
      );
      for (const r of rows) await notify(r.student_id, r.msg, r.email);
      if (rows.length) console.log(`Sent ${rows.length} assignment reminders`);
    } catch (err) {
      console.error('Reminder job failed:', err);
    }
  };
  run();
  setInterval(run, 60 * 60 * 1000);
}
