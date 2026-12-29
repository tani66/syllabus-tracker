using System.Text;
using System.Text.RegularExpressions;

namespace SyllabusTracker.Api;

public record ParsedChapter(string Title, List<string> Topics);

/// <summary>
/// Turns raw OCR text of a book's index / table of contents into chapters and topics.
/// Heuristic only — the student can always edit the result before saving.
/// Works for English and Hindi (Devanagari) indexes.
/// </summary>
public static partial class IndexParser
{
    const string Digit = @"[0-9०-९]";

    [GeneratedRegex(@"[\.·…_\-–—]{2,}")] private static partial Regex DotLeaders();
    [GeneratedRegex(@"\s+(?<n>" + Digit + @"{1,4})(\s*[-–]\s*" + Digit + @"{1,4})?\s*$")] private static partial Regex TrailingPage();
    [GeneratedRegex(@"[\.·…_\-–—]{2,}\s*" + Digit + @"{1,4}(\s*[-–]\s*" + Digit + @"{1,4})?\s*$")] private static partial Regex LeaderThenPage();
    [GeneratedRegex(@"^(chapter|unit|part|section|lesson|module|अध्याय|इकाई|भाग|खंड|खण्ड|पाठ)(?=[\s:.\-–)0-9०-९]|$)\.?\s*([0-9०-९]+|[IVXLC]+)?\s*[:.\-–)]?\s*", RegexOptions.IgnoreCase)]
    private static partial Regex ChapterKeyword();
    [GeneratedRegex(@"^" + Digit + @"{1,3}\s*[.)]\s*" + Digit + @"{1,3}([.)]\s*" + Digit + @"{1,3})*[.)]?\s+")] private static partial Regex SubNumber();
    [GeneratedRegex(@"^" + Digit + @"{1,3}\s*[.):]?\s+")] private static partial Regex TopNumber();
    [GeneratedRegex(@"^[IVXLC]{1,6}\s*[.):]\s+")] private static partial Regex Roman();
    [GeneratedRegex(@"^([\-•*·▪◦●►✓]|\(?[a-zA-Z]\))\s*")] private static partial Regex Bullet();
    [GeneratedRegex(@"\s+")] private static partial Regex Spaces();
    [GeneratedRegex(@"^[\s:.\-–|,]+|[\s:.\-–|,]+$")] private static partial Regex EdgePunct();

    static readonly HashSet<string> SkipWords = new(StringComparer.OrdinalIgnoreCase)
    {
        "contents", "content", "table of contents", "index", "page", "page no", "page no.", "pages", "chapter", "chapters", "topics",
        "विषय सूची", "विषय-सूची", "अनुक्रमणिका", "अनुक्रम", "पृष्ठ", "पृष्ठ सं", "पृष्ठ संख्या", "क्र.", "क्रमांक", "अध्याय"
    };

    public static List<ParsedChapter> Parse(string text)
    {
        var chapters = new List<ParsedChapter>();
        ParsedChapter? current = null;
        string? last = null;
        int lastPage = 0;

        foreach (var rawLine in (text ?? "").Replace("\r", "").Split('\n'))
        {
            var line = Spaces().Replace(rawLine, " ").Trim();
            if (line.Length == 0) continue;

            bool hasLeader = LeaderThenPage().IsMatch(line);
            line = DotLeaders().Replace(line, " ");
            var end = TrailingPage().Match(line);
            if (end.Success)
            {
                int number = ToInt(end.Groups["n"].Value);
                if (hasLeader || !IsYear(number, lastPage)) { line = line[..end.Index]; lastPage = number; }
            }
            line = line.Trim();

            bool isChapter = false;
            Match m;
            if ((m = ChapterKeyword().Match(line)).Success && m.Length < line.Length)
            { isChapter = true; line = line[m.Length..]; }
            else if ((m = SubNumber().Match(line)).Success)
            { line = line[m.Length..]; }
            else if ((m = TopNumber().Match(line)).Success)
            { isChapter = true; line = line[m.Length..]; }
            else if ((m = Roman().Match(line)).Success)
            { isChapter = true; line = line[m.Length..]; }
            else if ((m = Bullet().Match(line)).Success)
            { line = line[m.Length..]; }

            var title = EdgePunct().Replace(line, "").Trim();
            if (!LooksLikeTitle(title)) continue;
            if (string.Equals(title, last, StringComparison.OrdinalIgnoreCase)) continue;
            last = title;

            if (isChapter)
            {
                current = new ParsedChapter(Truncate(title), new List<string>());
                chapters.Add(current);
            }
            else
            {
                if (current == null)
                {
                    current = new ParsedChapter("Topics", new List<string>());
                    chapters.Add(current);
                }
                current.Topics.Add(Truncate(title));
            }
        }

        // A chapter without sub-topics is itself something to study: track it as one topic.
        foreach (var c in chapters)
            if (c.Topics.Count == 0) c.Topics.Add(c.Title);

        return chapters;
    }

    /// "Revolt of 1857" ends in a year, not a page. In a very thick book 1000+ can be a page,
    /// but then the page number before it is close by.
    static bool IsYear(int number, int lastPage) =>
        number is >= 1000 and <= 2099 && !(lastPage > 0 && number >= lastPage && number - lastPage <= 150);

    /// Reads both 0-9 and Devanagari digits.
    static int ToInt(string digits) =>
        digits.Aggregate(0, (n, c) => n * 10 + (int)char.GetNumericValue(c));

    static bool LooksLikeTitle(string s)
    {
        if (s.Length < 3) return false;
        if (SkipWords.Contains(s)) return false;
        int letters = 0;
        foreach (var r in s.EnumerateRunes())
        {
            var cat = Rune.GetUnicodeCategory(r);
            // Devanagari matras/halant are marks, not letters: count them too
            if (Rune.IsLetter(r) || cat == System.Globalization.UnicodeCategory.NonSpacingMark
                                 || cat == System.Globalization.UnicodeCategory.SpacingCombiningMark) letters++;
        }
        // OCR noise like "|| ~ 3 =" has very few letters
        return letters >= 3 && letters >= s.Length * 0.4;
    }

    static string Truncate(string s) => s.Length > 300 ? s[..300] : s;
}
