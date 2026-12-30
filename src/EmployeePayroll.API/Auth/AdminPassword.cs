using System.Buffers.Binary;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Options;

namespace EmployeePayroll.API.Auth;

/// <summary>
/// Hashes and checks the admin password with ASP.NET Core's <see cref="PasswordHasher{TUser}"/>
/// (PBKDF2 with a random salt). Nothing else from ASP.NET Core Identity is used.
/// </summary>
public static class AdminPassword
{
    public const int MinLength = 12;
    public const int MaxLength = 128;

    // OWASP's recommendation for PBKDF2 with HMAC-SHA512. The framework's default is 100,000.
    private const int Iterations = 210_000;

    // Ten times as slow. A damaged hash can contain a count in the billions, which would block every login.
    private const int MaxIterations = 10 * Iterations;

    // The hasher's current format: marker, algorithm, iteration count, salt length, 16-byte salt, 32-byte key.
    private const int HashLength = 61;
    private const byte FormatMarker = 0x01;
    private const uint HmacSha512 = 2;
    private const uint SaltLength = 16;

    private static readonly PasswordHasher<object> Hasher = new(
        Options.Create(new PasswordHasherOptions { IterationCount = Iterations }));

    // The hasher passes the user to subclasses only. It does not affect the hash.
    private static readonly object NoUser = new();

    public static string Hash(string password) => Hasher.HashPassword(NoUser, password);

    public static bool Verify(string hash, string password) =>
        Hasher.VerifyHashedPassword(NoUser, hash, password) != PasswordVerificationResult.Failed;

    /// <summary>
    /// Checks that a value was produced by <see cref="Hash"/>, so a plain-text password, a damaged hash
    /// or a weak one is noticed at startup and not at the first login.
    /// </summary>
    public static bool IsValidHash(string value)
    {
        Span<byte> hash = stackalloc byte[HashLength];

        return Convert.TryFromBase64String(value, hash, out var length)
            && length == HashLength
            && hash[0] == FormatMarker
            && BinaryPrimitives.ReadUInt32BigEndian(hash[1..]) == HmacSha512
            && BinaryPrimitives.ReadUInt32BigEndian(hash[5..]) is >= Iterations and <= MaxIterations
            && BinaryPrimitives.ReadUInt32BigEndian(hash[9..]) == SaltLength;
    }
}
