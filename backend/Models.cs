using Microsoft.EntityFrameworkCore;

namespace SyllabusTracker.Api;

// NOTE (copyright): we store ONLY topic/chapter names from the index plus the
// student's own notes/links. Book pages and index photos are never stored.

public enum TopicStatus
{
    NotStarted = 0, // padhna baaki
    Read = 1,       // padh liya
    Revision1 = 2,  // revision 1
    Revision2 = 3   // revision 2
}

public class Book
{
    public int Id { get; set; }
    public string UserId { get; set; } = "";
    public string Title { get; set; } = "";
    public string Subject { get; set; } = "";
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public List<Chapter> Chapters { get; set; } = new();
}

public class Chapter
{
    public int Id { get; set; }
    public int BookId { get; set; }
    public Book? Book { get; set; }
    public string Title { get; set; } = "";
    public int Order { get; set; }
    public List<Topic> Topics { get; set; } = new();
}

public class Topic
{
    public int Id { get; set; }
    public int ChapterId { get; set; }
    public Chapter? Chapter { get; set; }
    public string Title { get; set; } = "";
    public int Order { get; set; }
    public TopicStatus Status { get; set; } = TopicStatus.NotStarted;
    public DateOnly? ReadOn { get; set; }        // first time marked "Read"
    public DateOnly? LastRevisedOn { get; set; } // last revision date
    public string? Notes { get; set; }           // student's own notes
    public string? Link { get; set; }            // student's own link
}

public class UserSettings
{
    public string UserId { get; set; } = "";
    public DateOnly? ExamDate { get; set; }
    public int RevisionBufferDays { get; set; } = 0; // last N days kept free for revision
}

public class AppDb(DbContextOptions<AppDb> options) : DbContext(options)
{
    public DbSet<Book> Books => Set<Book>();
    public DbSet<Chapter> Chapters => Set<Chapter>();
    public DbSet<Topic> Topics => Set<Topic>();
    public DbSet<UserSettings> Settings => Set<UserSettings>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        b.Entity<UserSettings>().HasKey(s => s.UserId);
        b.Entity<Book>().HasIndex(x => x.UserId);
        b.Entity<Book>().Property(x => x.Title).HasMaxLength(200);
        b.Entity<Book>().Property(x => x.Subject).HasMaxLength(100);
        b.Entity<Chapter>().Property(x => x.Title).HasMaxLength(300);
        b.Entity<Topic>().Property(x => x.Title).HasMaxLength(300);
        b.Entity<Topic>().Property(x => x.Notes).HasMaxLength(4000);
        b.Entity<Topic>().Property(x => x.Link).HasMaxLength(1000);
    }
}
