namespace SyllabusTracker.Api;

public record PlanTopic(int Id, string Title, string Chapter, string Book, string Subject, TopicStatus Status);
public record PlanDay(DateOnly Date, int Count);
public record PlanResult(
    bool NeedsExamDate,
    bool ExamPassed,
    DateOnly? ExamDate,
    int DaysLeft,
    int StudyDaysLeft,
    int RemainingTopics,
    int DailyTarget,
    int DoneToday,
    List<PlanTopic> Today,
    List<PlanDay> Upcoming);

public record RevisionDue(int TopicId, string Title, string Book, int Stage, DateOnly DueOn, bool Overdue);

/// <summary>
/// The plan is not stored; it is recomputed from the current state every time.
/// So if a day's target is missed, the leftover topics are automatically spread
/// over the remaining days the next time the plan is opened.
/// </summary>
public static class Planner
{
    public static readonly int[] RevisionDays = [1, 7, 30];

    public static PlanResult Build(List<Topic> all, UserSettings? settings, DateOnly today)
    {
        if (settings?.ExamDate is not DateOnly exam)
            return new PlanResult(true, false, null, 0, 0, 0, 0, 0, [], []);

        int daysLeft = exam.DayNumber - today.DayNumber; // exam day itself is not a study day
        if (daysLeft <= 0)
            return new PlanResult(false, true, exam, daysLeft, 0, 0, 0, 0, [], []);

        int studyDays = Math.Max(1, daysLeft - Math.Max(0, settings.RevisionBufferDays));

        var remaining = Interleave(all.Where(t => t.Status == TopicStatus.NotStarted));
        var doneToday = all.Where(t => t.ReadOn == today).ToList();

        // Target counts today's finished topics too, so it doesn't shrink while studying.
        int target = (int)Math.Ceiling((remaining.Count + doneToday.Count) / (double)studyDays);
        var todayPending = remaining.Take(Math.Max(0, target - doneToday.Count)).ToList();

        var upcoming = new List<PlanDay>();
        int left = remaining.Count - todayPending.Count;
        for (int i = 1; i < studyDays && i <= 7 && left > 0; i++)
        {
            int n = (int)Math.Ceiling(left / (double)(studyDays - i));
            upcoming.Add(new PlanDay(today.AddDays(i), n));
            left -= n;
        }

        var todayList = doneToday.Concat(todayPending).Select(ToPlan).ToList();
        return new PlanResult(false, false, exam, daysLeft, studyDays, remaining.Count, target,
            doneToday.Count, todayList, upcoming);
    }

    /// Round-robin across books so a day's list mixes subjects instead of
    /// finishing one whole book first. Order inside a book is kept.
    static List<Topic> Interleave(IEnumerable<Topic> topics)
    {
        var queues = topics
            .OrderBy(t => t.Chapter!.Order).ThenBy(t => t.Order)
            .GroupBy(t => t.Chapter!.BookId)
            .OrderBy(g => g.Key)
            .Select(g => new Queue<Topic>(g))
            .ToList();
        var result = new List<Topic>();
        while (queues.Any(q => q.Count > 0))
            foreach (var q in queues)
                if (q.Count > 0) result.Add(q.Dequeue());
        return result;
    }

    static PlanTopic ToPlan(Topic t) =>
        new(t.Id, t.Title, t.Chapter!.Title, t.Chapter.Book!.Title, t.Chapter.Book.Subject, t.Status);

    /// Next pending revision for each studied topic: 1, 7 and 30 days after first reading.
    public static List<RevisionDue> Revisions(List<Topic> all, DateOnly today, int lookAheadDays)
    {
        var list = new List<RevisionDue>();
        foreach (var t in all)
        {
            if (t.ReadOn is not DateOnly read || t.Status == TopicStatus.NotStarted) continue;

            int stage;
            if (t.Status == TopicStatus.Read) stage = 1;
            else if (t.Status == TopicStatus.Revision1) stage = 2;
            else if (t.LastRevisedOn is DateOnly lr && lr >= read.AddDays(RevisionDays[2])) continue; // all done
            else stage = 3;

            var due = read.AddDays(RevisionDays[stage - 1]);
            if (due.DayNumber - today.DayNumber > lookAheadDays) continue;
            list.Add(new RevisionDue(t.Id, t.Title, t.Chapter!.Book!.Title, stage, due, due < today));
        }
        return list.OrderBy(r => r.DueOn).ToList();
    }
}
