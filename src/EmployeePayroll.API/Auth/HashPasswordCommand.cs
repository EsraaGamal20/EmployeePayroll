using System.Text;

namespace EmployeePayroll.API.Auth;

/// <summary>
/// Creates the admin password hash from the command line. The password is typed at a hidden prompt and not passed
/// as an argument, so it does not reach the terminal's history or the list of running processes.
/// </summary>
public static class HashPasswordCommand
{
    public const string Name = "hash-password";

    /// <returns>The process exit code.</returns>
    public static int Run()
    {
        if (Console.IsInputRedirected)
        {
            Console.Error.WriteLine("Type the password at the prompt. It cannot be piped in or read from a file.");
            return 1;
        }

        return Run(ReadHidden, Console.Out, Console.Error);
    }

    /// <summary>Writes only the hash to <paramref name="output"/>, so that it can be captured in a variable.</summary>
    public static int Run(Func<string> readPassword, TextWriter output, TextWriter messages)
    {
        messages.Write("Password: ");
        var password = readPassword();
        messages.WriteLine();

        if (string.IsNullOrWhiteSpace(password)
            || password.Length is < AdminPassword.MinLength or > AdminPassword.MaxLength)
        {
            messages.WriteLine(
                $"The password must have {AdminPassword.MinLength} to {AdminPassword.MaxLength} characters.");
            return 1;
        }

        messages.Write("Repeat password: ");
        var repeated = readPassword();
        messages.WriteLine();

        if (repeated != password)
        {
            messages.WriteLine("The passwords do not match.");
            return 1;
        }

        output.WriteLine(AdminPassword.Hash(password));
        return 0;
    }

    private static string ReadHidden()
    {
        var password = new StringBuilder();

        while (Console.ReadKey(intercept: true) is { Key: not ConsoleKey.Enter } key)
        {
            if (key.Key == ConsoleKey.Backspace)
            {
                password.Length = Math.Max(0, password.Length - 1);
            }
            else if (!char.IsControl(key.KeyChar))
            {
                password.Append(key.KeyChar);
            }
        }

        return password.ToString();
    }
}
