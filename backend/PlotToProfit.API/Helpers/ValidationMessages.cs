using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Mvc.ModelBinding;

namespace PlotToProfit.API.Helpers;

// ASP.NET writes validation errors for developers, e.g.
//   "The field AreaSqFt must be between 1 and 99999999."
// This turns the first error into a sentence for the user:
//   "Area sq ft must be between 1 and 99999999."
public static partial class ValidationMessages
{
    public static string First(ModelStateDictionary modelState)
    {
        // When a value can't be read, ASP.NET also adds "The request field is required.",
        // so look at the "$..." errors first: they name the box that is wrong.
        foreach (var (field, entry) in modelState.OrderBy(e => e.Key.StartsWith('$') ? 0 : 1))
        {
            var error = entry?.Errors.FirstOrDefault();
            if (error is null) continue;

            // "$.dailyWage": the value could not even be read (for example text in a number box).
            // Just "$": the whole body is not valid JSON.
            if (field.StartsWith('$'))
            {
                var name = field.TrimStart('$', '.');
                return name.Length == 0
                    ? "The data sent could not be read. Please check it and try again."
                    : $"{Label(name)} has a value that isn't valid.";
            }

            return Friendly(error.ErrorMessage);
        }
        return "Please check the values you entered.";
    }

    private static string Friendly(string message)
    {
        var m = MaxLength().Match(message);
        if (m.Success) return $"{Label(m.Groups[1].Value)} can be at most {m.Groups[2].Value} characters.";

        m = MinLength().Match(message);
        if (m.Success) return $"{Label(m.Groups[1].Value)} must be at least {m.Groups[2].Value} characters.";

        m = Between().Match(message);
        if (m.Success) return $"{Label(m.Groups[1].Value)} must be between {m.Groups[2].Value} and {m.Groups[3].Value}.";

        m = Required().Match(message);
        if (m.Success)
            return m.Groups[1].Value is "request" or "rows"
                ? "Please check the values you entered."
                : $"{Label(m.Groups[1].Value)} is required.";

        if (message.Contains("e-mail address")) return "Enter a valid email address.";
        if (message.Contains("Request body too large")) return FileTypes.TooLarge;
        return message;   // our own messages, e.g. "Select a project."
    }

    // "DailyWage" -> "Daily wage", "AreaSqFt" -> "Area sq ft"
    private static string Label(string field)
    {
        var words = Words().Replace(field, " ").Split(' ');
        for (var i = 1; i < words.Length; i++)
            if (words[i].Any(char.IsLower)) words[i] = words[i].ToLowerInvariant();
        var label = string.Join(' ', words);
        return char.ToUpperInvariant(label[0]) + label[1..];
    }

    [GeneratedRegex(@"The field (\w+) must be a string or array type with a maximum length of '(\d+)'")]
    private static partial Regex MaxLength();

    [GeneratedRegex(@"The field (\w+) must be a string or array type with a minimum length of '(\d+)'")]
    private static partial Regex MinLength();

    [GeneratedRegex(@"The field (\w+) must be between (\S+) and (\S+?)\.?$")]
    private static partial Regex Between();

    [GeneratedRegex(@"The (\w+) field is required")]
    private static partial Regex Required();

    [GeneratedRegex(@"(?<=[a-z])(?=[A-Z])|(?<=[A-Z])(?=[A-Z][a-z])")]
    private static partial Regex Words();
}
