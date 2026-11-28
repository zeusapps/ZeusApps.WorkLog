using Microsoft.Data.Sqlite;
using System.Text.Json;

if (args.Length != 2) throw new ArgumentException("Expected fixture data directory and capture instant.");
var dataDirectory = args[0];
var instant = DateTimeOffset.Parse(args[1], System.Globalization.CultureInfo.InvariantCulture);
using var connection = new SqliteConnection($"Data Source={Path.Combine(dataDirectory, "journal.db")};Pooling=False");
connection.Open();

for (var index = 0; index <= 200; index++)
{
    var at = instant.AddSeconds(-index);
    var summary = "Capture-only unlinked fixture " + index.ToString("D3", System.Globalization.CultureInfo.InvariantCulture);
    var entry = new
    {
        id = Guid.NewGuid().ToString("N"),
        repository = "example/board-demo",
        branch = (string?)null,
        change = (string?)null,
        tickets = Array.Empty<object>(),
        extractedTicketId = (string?)null,
        status = "in_progress",
        classification = "unclassified",
        summary,
        occurredAt = at,
        recordedAt = at,
        agent = "fixture",
        sessionId = (string?)null,
    };
    using var command = connection.CreateCommand();
    command.CommandText = "INSERT INTO entries(id,occurred,repository,change_name,status,payload) VALUES($id,$at,$repo,NULL,$status,$payload)";
    command.Parameters.AddWithValue("$id", entry.id);
    command.Parameters.AddWithValue("$at", at.UtcTicks);
    command.Parameters.AddWithValue("$repo", entry.repository);
    command.Parameters.AddWithValue("$status", entry.status);
    command.Parameters.AddWithValue("$payload", JsonSerializer.Serialize(entry, new JsonSerializerOptions(JsonSerializerDefaults.Web)));
    command.ExecuteNonQuery();
}

Console.WriteLine("201-unlinked-fixture-entries-seeded");
