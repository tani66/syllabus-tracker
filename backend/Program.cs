using Microsoft.EntityFrameworkCore;
using SyllabusTracker.Api;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddDbContext<AppDb>(o =>
    o.UseSqlite(builder.Configuration.GetConnectionString("Db") ?? "Data Source=syllabus.db"));
builder.Services.AddCors(o => o.AddDefaultPolicy(p =>
    p.WithOrigins(builder.Configuration.GetSection("AllowedOrigins").Get<string[]>() ?? ["http://localhost:5173"])
     .AllowAnyHeader().AllowAnyMethod()));

var app = builder.Build();

using (var scope = app.Services.CreateScope())
    scope.ServiceProvider.GetRequiredService<AppDb>().Database.EnsureCreated();

app.UseCors();
app.UseDefaultFiles();
// Serves the built React app from wwwroot. index.html must always be re-checked so a new
// build shows up at once; hashed files in /assets never change, so they can be cached for a year.
app.UseStaticFiles(new StaticFileOptions
{
    OnPrepareResponse = ctx =>
        ctx.Context.Response.Headers.CacheControl = ctx.Context.Request.Path.StartsWithSegments("/assets")
            ? "public, max-age=31536000, immutable"
            : "no-cache"
});

// MVP identity: each device gets a random GUID (stored in the app) sent as X-User-Id.
// Later: replace with ASP.NET Core Identity (free, built-in) for real login.
var api = app.MapGroup("/api").AddEndpointFilter(async (ctx, next) =>
{
    var id = ctx.HttpContext.Request.Headers["X-User-Id"].ToString();
    if (!Guid.TryParse(id, out _)) return Results.Unauthorized();
    ctx.HttpContext.Items["uid"] = id.ToLowerInvariant();
    return await next(ctx);
});

static DateOnly Day(string? today) =>
    DateOnly.TryParse(today, out var d) ? d : DateOnly.FromDateTime(DateTime.Now);
static string Clean(string? s, int max) { s = (s ?? "").Trim(); return s.Length > max ? s[..max] : s; }

IQueryable<Topic> UserTopics(AppDb db, string uid) =>
    db.Topics.Include(t => t.Chapter).ThenInclude(c => c!.Book).Where(t => t.Chapter!.Book!.UserId == uid);

// ---------- Index photo -> checklist ----------
// OCR runs on the phone (Tesseract.js); only the recognised TEXT comes here, never the photo.
api.MapPost("/index/parse", (ParseRequest req) =>
    Results.Ok(IndexParser.Parse(Clean(req.Text, 50_000))));

// ---------- Books ----------
api.MapGet("/books", async (HttpContext c, AppDb db) =>
    await db.Books.Where(b => b.UserId == Req.Uid(c)).OrderBy(b => b.Id)
        .Select(b => new
        {
            b.Id, b.Title, b.Subject,
            Total = b.Chapters.SelectMany(ch => ch.Topics).Count(),
            Done = b.Chapters.SelectMany(ch => ch.Topics).Count(t => t.Status != TopicStatus.NotStarted)
        }).ToListAsync());

api.MapPost("/books", async (HttpContext c, AppDb db, CreateBookRequest req) =>
{
    var title = Clean(req.Title, 200);
    if (title.Length == 0) return Results.BadRequest("Title required");
    var book = new Book { UserId = Req.Uid(c), Title = title, Subject = Clean(req.Subject, 100) };
    int ci = 0;
    foreach (var ch in req.Chapters ?? [])
    {
        var chapter = new Chapter { Title = Clean(ch.Title, 300), Order = ci++ };
        int ti = 0;
        foreach (var t in ch.Topics ?? [])
        {
            var tt = Clean(t, 300);
            if (tt.Length > 0) chapter.Topics.Add(new Topic { Title = tt, Order = ti++ });
        }
        if (chapter.Title.Length > 0 || chapter.Topics.Count > 0) book.Chapters.Add(chapter);
    }
    db.Books.Add(book);
    await db.SaveChangesAsync();
    return Results.Ok(new { book.Id });
});

api.MapGet("/books/{id:int}", async (int id, HttpContext c, AppDb db) =>
{
    var b = await db.Books.Include(x => x.Chapters).ThenInclude(ch => ch.Topics)
        .FirstOrDefaultAsync(x => x.Id == id && x.UserId == Req.Uid(c));
    if (b == null) return Results.NotFound();
    return Results.Ok(new
    {
        b.Id, b.Title, b.Subject,
        Chapters = b.Chapters.OrderBy(ch => ch.Order).Select(ch => new
        {
            ch.Id, ch.Title,
            Topics = ch.Topics.OrderBy(t => t.Order)
                .Select(t => new { t.Id, t.Title, t.Status, t.ReadOn, t.LastRevisedOn, t.Notes, t.Link })
        })
    });
});

api.MapPut("/books/{id:int}", async (int id, HttpContext c, AppDb db, UpdateBookRequest req) =>
{
    var b = await db.Books.FirstOrDefaultAsync(x => x.Id == id && x.UserId == Req.Uid(c));
    if (b == null) return Results.NotFound();
    if (req.Title != null && Clean(req.Title, 200).Length > 0) b.Title = Clean(req.Title, 200);
    if (req.Subject != null) b.Subject = Clean(req.Subject, 100);
    await db.SaveChangesAsync();
    return Results.NoContent();
});

api.MapDelete("/books/{id:int}", async (int id, HttpContext c, AppDb db) =>
{
    var b = await db.Books.FirstOrDefaultAsync(x => x.Id == id && x.UserId == Req.Uid(c));
    if (b == null) return Results.NotFound();
    db.Books.Remove(b); // chapters & topics cascade
    await db.SaveChangesAsync();
    return Results.NoContent();
});

// ---------- Chapters ----------
api.MapPost("/books/{id:int}/chapters", async (int id, HttpContext c, AppDb db, TitleRequest req) =>
{
    var b = await db.Books.Include(x => x.Chapters).FirstOrDefaultAsync(x => x.Id == id && x.UserId == Req.Uid(c));
    if (b == null) return Results.NotFound();
    var title = Clean(req.Title, 300);
    if (title.Length == 0) return Results.BadRequest("Title required");
    var ch = new Chapter { Title = title, Order = b.Chapters.Count == 0 ? 0 : b.Chapters.Max(x => x.Order) + 1 };
    b.Chapters.Add(ch);
    await db.SaveChangesAsync();
    return Results.Ok(new { ch.Id });
});

api.MapPut("/chapters/{id:int}", async (int id, HttpContext c, AppDb db, TitleRequest req) =>
{
    var ch = await db.Chapters.FirstOrDefaultAsync(x => x.Id == id && x.Book!.UserId == Req.Uid(c));
    if (ch == null) return Results.NotFound();
    var title = Clean(req.Title, 300);
    if (title.Length == 0) return Results.BadRequest("Title required");
    ch.Title = title;
    await db.SaveChangesAsync();
    return Results.NoContent();
});

api.MapDelete("/chapters/{id:int}", async (int id, HttpContext c, AppDb db) =>
{
    var ch = await db.Chapters.FirstOrDefaultAsync(x => x.Id == id && x.Book!.UserId == Req.Uid(c));
    if (ch == null) return Results.NotFound();
    db.Chapters.Remove(ch);
    await db.SaveChangesAsync();
    return Results.NoContent();
});

// ---------- Topics ----------
api.MapPost("/chapters/{id:int}/topics", async (int id, HttpContext c, AppDb db, TitleRequest req) =>
{
    var ch = await db.Chapters.Include(x => x.Topics).FirstOrDefaultAsync(x => x.Id == id && x.Book!.UserId == Req.Uid(c));
    if (ch == null) return Results.NotFound();
    var title = Clean(req.Title, 300);
    if (title.Length == 0) return Results.BadRequest("Title required");
    var t = new Topic { Title = title, Order = ch.Topics.Count == 0 ? 0 : ch.Topics.Max(x => x.Order) + 1 };
    ch.Topics.Add(t);
    await db.SaveChangesAsync();
    return Results.Ok(new { t.Id });
});

api.MapPut("/topics/{id:int}", async (int id, HttpContext c, AppDb db, UpdateTopicRequest req) =>
{
    var t = await UserTopics(db, Req.Uid(c)).FirstOrDefaultAsync(x => x.Id == id);
    if (t == null) return Results.NotFound();
    if (req.Title != null && Clean(req.Title, 300).Length > 0) t.Title = Clean(req.Title, 300);
    if (req.Notes != null) t.Notes = Clean(req.Notes, 4000);
    if (req.Link != null)
    {
        var link = Clean(req.Link, 1000);
        if (link.Length > 0 && !(Uri.TryCreate(link, UriKind.Absolute, out var u) && (u.Scheme == "http" || u.Scheme == "https")))
            return Results.BadRequest("Link must start with http:// or https://");
        t.Link = link;
    }
    await db.SaveChangesAsync();
    return Results.NoContent();
});

api.MapDelete("/topics/{id:int}", async (int id, HttpContext c, AppDb db) =>
{
    var t = await UserTopics(db, Req.Uid(c)).FirstOrDefaultAsync(x => x.Id == id);
    if (t == null) return Results.NotFound();
    db.Topics.Remove(t);
    await db.SaveChangesAsync();
    return Results.NoContent();
});

// Set status directly (from the checklist)
api.MapPost("/topics/{id:int}/status", async (int id, HttpContext c, AppDb db, StatusRequest req) =>
{
    if (!Enum.IsDefined(req.Status)) return Results.BadRequest("Bad status");
    var t = await UserTopics(db, Req.Uid(c)).FirstOrDefaultAsync(x => x.Id == id);
    if (t == null) return Results.NotFound();
    var today = Day(req.Today);
    if (req.Status == TopicStatus.NotStarted) { t.ReadOn = null; t.LastRevisedOn = null; }
    else
    {
        t.ReadOn ??= today;
        if (req.Status > TopicStatus.Read && req.Status > t.Status) t.LastRevisedOn = today;
    }
    t.Status = req.Status;
    await db.SaveChangesAsync();
    return Results.Ok(new { t.Id, t.Status, t.ReadOn, t.LastRevisedOn });
});

// "Revision done" button from a revision reminder: moves Read -> Rev1 -> Rev2 (-> stays Rev2)
api.MapPost("/topics/{id:int}/revise", async (int id, HttpContext c, AppDb db, DayRequest req) =>
{
    var t = await UserTopics(db, Req.Uid(c)).FirstOrDefaultAsync(x => x.Id == id);
    if (t == null || t.Status == TopicStatus.NotStarted) return Results.NotFound();
    if (t.Status < TopicStatus.Revision2) t.Status++;
    t.LastRevisedOn = Day(req.Today);
    await db.SaveChangesAsync();
    return Results.Ok(new { t.Id, t.Status, t.LastRevisedOn });
});

// ---------- Progress (per subject %) ----------
api.MapGet("/progress", async (HttpContext c, AppDb db) =>
{
    var topics = await UserTopics(db, Req.Uid(c)).ToListAsync();
    var bySubject = topics
        .GroupBy(t => string.IsNullOrWhiteSpace(t.Chapter!.Book!.Subject) ? "General" : t.Chapter.Book.Subject)
        .OrderBy(g => g.Key)
        .Select(g => new
        {
            Subject = g.Key,
            Total = g.Count(),
            NotStarted = g.Count(t => t.Status == TopicStatus.NotStarted),
            Read = g.Count(t => t.Status == TopicStatus.Read),
            Revision1 = g.Count(t => t.Status == TopicStatus.Revision1),
            Revision2 = g.Count(t => t.Status == TopicStatus.Revision2),
            Percent = (int)Math.Round(100.0 * g.Count(t => t.Status != TopicStatus.NotStarted) / g.Count())
        }).ToList();
    int total = topics.Count, done = topics.Count(t => t.Status != TopicStatus.NotStarted);
    return Results.Ok(new { Total = total, Done = done, Percent = total == 0 ? 0 : (int)Math.Round(100.0 * done / total), Subjects = bySubject });
});

// ---------- Settings / planner / revisions ----------
api.MapGet("/settings", async (HttpContext c, AppDb db) =>
    Results.Ok(await db.Settings.FindAsync(Req.Uid(c)) ?? new UserSettings { UserId = Req.Uid(c) }));

api.MapPut("/settings", async (HttpContext c, AppDb db, SettingsRequest req) =>
{
    var s = await db.Settings.FindAsync(Req.Uid(c));
    if (s == null) { s = new UserSettings { UserId = Req.Uid(c) }; db.Settings.Add(s); }
    s.ExamDate = req.ExamDate;
    s.RevisionBufferDays = Math.Clamp(req.RevisionBufferDays, 0, 365);
    await db.SaveChangesAsync();
    return Results.Ok(s);
});

api.MapGet("/plan", async (HttpContext c, AppDb db, string? today) =>
{
    var topics = await UserTopics(db, Req.Uid(c)).ToListAsync();
    var s = await db.Settings.FindAsync(Req.Uid(c));
    return Results.Ok(Planner.Build(topics, s, Day(today)));
});

api.MapGet("/revisions", async (HttpContext c, AppDb db, string? today, int? days) =>
{
    var topics = await UserTopics(db, Req.Uid(c)).ToListAsync();
    return Results.Ok(Planner.Revisions(topics, Day(today), Math.Clamp(days ?? 0, 0, 60)));
});

app.MapFallbackToFile("index.html", new StaticFileOptions
{
    OnPrepareResponse = ctx => ctx.Context.Response.Headers.CacheControl = "no-cache"
});
app.Run();

record ParseRequest(string Text);
record CreateChapter(string Title, List<string>? Topics);
record CreateBookRequest(string Title, string? Subject, List<CreateChapter>? Chapters);
record UpdateBookRequest(string? Title, string? Subject);
record TitleRequest(string Title);
record UpdateTopicRequest(string? Title, string? Notes, string? Link);
record StatusRequest(TopicStatus Status, string? Today);
record DayRequest(string? Today);
record SettingsRequest(DateOnly? ExamDate, int RevisionBufferDays);

static class Req { public static string Uid(HttpContext c) => (string)c.Items["uid"]!; }
