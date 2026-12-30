using EmployeePayroll.API.Auth;

namespace EmployeePayroll.IntegrationTests.Auth;

public class HashPasswordCommandTests
{
    private const string Password = "a long test password";

    [Fact]
    public void Writes_only_a_valid_hash_to_the_output()
    {
        var (exitCode, output, messages) = Run(Password, Password);

        var hash = output.TrimEnd();
        Assert.Equal(0, exitCode);
        Assert.True(AdminPassword.IsValidHash(hash));
        Assert.True(AdminPassword.Verify(hash, Password));
        Assert.False(AdminPassword.Verify(hash, Password + "x"));
        Assert.DoesNotContain(Password, messages);
    }

    [Fact]
    public void Same_password_gets_a_different_hash_each_time()
    {
        Assert.NotEqual(Run(Password, Password).Output, Run(Password, Password).Output);
    }

    [Theory]
    [InlineData("", "", "12 to 128 characters")]
    [InlineData("too short 1", "too short 1", "12 to 128 characters")]
    [InlineData(Password, "another password", "do not match")]
    public void Rejected_password_produces_no_hash(string first, string second, string expectedMessage)
    {
        var (exitCode, output, messages) = Run(first, second);

        Assert.Equal(1, exitCode);
        Assert.Empty(output);
        Assert.Contains(expectedMessage, messages);
    }

    private static (int ExitCode, string Output, string Messages) Run(params string[] typed)
    {
        var answers = new Queue<string>(typed);
        var output = new StringWriter();
        var messages = new StringWriter();

        var exitCode = HashPasswordCommand.Run(answers.Dequeue, output, messages);

        return (exitCode, output.ToString(), messages.ToString());
    }
}
