# Employee Payroll

Employee management and payroll calculation application, built as a technical assessment.

> **Status:** Employee management and payslips are available through the REST API and the React frontend, for one admin who logs in.

## Quick start

For Windows, in PowerShell. [Getting started](#getting-started) has the details.

1. Install Git, the .NET SDK 10.0.100 or a later 10.0 SDK, Node.js 24, and SQL Server with an instance named `SQLEXPRESS`.

2. Clone the repository, and stay in its folder for the next steps:

   ```powershell
   git clone <repository URL> EmployeePayroll
   cd EmployeePayroll
   ```

3. Create and trust the [development certificate](#development-certificate), and confirm the Windows prompt:

   ```powershell
   dotnet dev-certs https --trust
   ```

4. Create the admin account: copy the script from [Authentication configuration](#authentication-configuration), change the email in its second line, and run it. It asks for a new password, which is visible while you type it.

5. Start the API. The first start creates the [database](#database) with six sample employees:

   ```powershell
   dotnet run --project src/EmployeePayroll.API --launch-profile https
   ```

   If your SQL Server instance is not `SQLEXPRESS`, run this first in the same terminal. Use `localhost` for a default instance, or `.\<name>` for a named one:

   ```powershell
   $env:ConnectionStrings__EmployeePayroll = "Server=localhost;Database=EmployeePayrollDb;Trusted_Connection=True;TrustServerCertificate=True;"
   ```

6. Leave the API running. Open a second terminal in the repository's folder and start the [frontend](#frontend):

   ```powershell
   cd employee-payroll-client
   npm install
   npm run dev
   ```

   If PowerShell says that running scripts is disabled, type `npm.cmd` instead of `npm`.

7. Open <https://localhost:5173> and log in with the email and password from step 4.

## Technology

- **Backend:** ASP.NET Core Web API (.NET 10), C#, Entity Framework Core, FluentValidation
- **Database:** SQL Server
- **Frontend:** React, React Router, TypeScript (strict mode), Vite, plain CSS
- **Backend tests:** xUnit, and ASP.NET Core's `WebApplicationFactory` with a real SQL Server
- **Frontend tests:** Vitest, React Testing Library and jsdom

## Architecture

The backend follows Clean Architecture: dependencies point inward, towards the domain.

```
API ──────────► Application ──► Domain
 │                   ▲             ▲
 └─► Infrastructure ─┴─────────────┘
```

| Project | Responsibility | References |
|---|---|---|
| `EmployeePayroll.Domain` | Entities, business rules and the payroll calculation. No packages or framework dependencies. | None |
| `EmployeePayroll.Application` | Use cases, DTOs, validation, and the interfaces Infrastructure implements. | Domain |
| `EmployeePayroll.Infrastructure` | Persistence and loading the payroll configuration. | Application, Domain |
| `EmployeePayroll.API` | HTTP endpoints, middleware and application startup. | Application, Infrastructure |
| `EmployeePayroll.UnitTests` | Isolated tests of business logic and validation. | Application, Domain |
| `EmployeePayroll.IntegrationTests` | Tests of the running API with a real SQL Server database. | API |

The API uses Infrastructure to register its services, to prepare the database in Development, for the `dotnet ef` commands, and to recognize database commands that a client cancelled. No controller depends on Infrastructure.

Each layer registers its own services through an extension method (`AddApplication`, `AddInfrastructure`) called from `Program.cs`.

### Validation and business rules

- **Request validation** (Application) checks each field and reports every invalid field at once. Create and update share one set of rules.
- **Domain invariants** (`Employee`) are a final safeguard. The constructor and `Update` run the same checks, so an employee cannot be created in or changed to an invalid state.
- **Email uniqueness** is checked by `EmployeeService` through `IEmployeeRepository`, because it depends on stored data and not on the request alone. An update ignores the employee's own record.
- **The current date** comes from .NET's `TimeProvider`, so tests can use a fixed date.

Use cases are plain service methods. MediatR or CQRS would add indirection without a clear benefit at this size.

### Persistence

- `EmployeeRepository` implements the Application layer's `IEmployeeRepository`, so nothing outside Infrastructure depends on EF Core apart from its design-time package in the API project.
- A **unique index** on the normalized email covers the case the service check cannot: two simultaneous requests with the same email. Infrastructure translates that database error into the same `DuplicateEmailException` the service throws.
- If another request deletes an employee between loading and saving, the update or delete returns 404, as if it had arrived later.
- Column lengths and salary precision come from constants on `Employee`, so the database and the validation rules cannot drift apart.
- Repository behaviour was checked against a real SQL Server and not EF Core's in-memory provider, which does not enforce unique indexes. The integration tests do the same.

### API and error handling

- Controllers only translate between HTTP and `IEmployeeService`. They contain no business rules and no `try/catch`.
- `ApiExceptionHandler` turns the Application layer's exceptions into responses. Every error uses the Problem Details format (RFC 7807).
- Malformed JSON and validation errors return the same response, with camelCase field names. A problem with the body as a whole has an empty field name.
- Unexpected errors return a generic 500 in every environment. The full exception is only logged on the server, and the response's `traceId` identifies the request.

### Authentication

- One admin account, set in configuration, logs in with `POST /api/auth/login` and gets a signed JWT that is valid for 60 minutes. There is no registration and no user table.
- Every controller action needs the token unless it is marked `[AllowAnonymous]`, so a new endpoint is protected by default. Only login and `/health` are public. In Development, so are Swagger and its document.
- Authentication is entirely in the API project (`Auth/`). The other layers do not know about it.
- `PasswordHasher` from ASP.NET Core hashes the password (PBKDF2, HMAC-SHA512, 210,000 iterations, random salt). The rest of ASP.NET Core Identity is not used, because one account needs no user store or roles.
- A token's signature, algorithm (HS256 only), issuer, audience and expiration are checked, with 30 seconds of tolerance for clock differences.
- A wrong email and a wrong password get the same 401 and take the same time. The reason a token was rejected is only logged on the server.
- Login accepts five requests per minute from one IP address, successful or not, then returns 429 with a `Retry-After` header.
- Outside Development, only HTTPS requests are processed. See [HTTPS in production](#https-in-production).

In the frontend:

- Every page except `/login` needs a session. Without one, the login page opens before anything else is shown, and the requested page opens after login. Only addresses inside the app are accepted for that, so a prepared link cannot lead to another site.
- The token and its expiration time are kept in `sessionStorage`: they survive a refresh, belong to one browser tab and are gone when it closes. A new tab needs its own login, but a tab the browser duplicates or restores may start with a copy. The token is never put in `localStorage`, cookies, addresses or logs.
- The API client adds the token to every request except the login. If the API answers 401, the session ends and the login page opens.
- When the token's time is over, the session ends within about a second, even if nothing is clicked. This is only a convenience: the API decides whether a token is valid. Nothing renews a token, so the admin logs in again after 60 minutes.
- **Log out** removes the token and also logs out the app's other tabs in the same browser. The API keeps no list of tokens, so logging out does not cancel the token itself.

### Payroll

```
gross            = base salary + allowances
income tax       = each part of gross × the rate of the bracket it falls in
social insurance = min(base salary, cap) × rate
net              = gross − income tax − social insurance − other deductions
```

- **Money is `decimal`**, and `decimal(18,2)` in the database. `double` and `float` store binary fractions, so they cannot hold amounts such as 0.10 exactly, and small errors could add up or push a result to the wrong side of a rounding point. The frontend only displays the API's amounts and calculates nothing.
- `PayslipCalculator` (Domain) is a pure function: the same amounts and rules always give the same payslip.
- **Brackets** include their upper limit. With a limit of 5,000, a gross of exactly 5,000 is taxed entirely in that bracket, and only the amount above it gets the next rate.
- **Rounding** is to two decimals, with midpoints away from zero (0.125 becomes 0.13). Total tax and total insurance are each rounded once, not per bracket. Net is calculated from the rounded values, so the payslip always adds up.
- `PayslipService` (Application) decides whether an employee can be paid for the month.
- To add a **deduction type**, put its rule in `PayrollPolicy` and its calculation in `PayslipCalculator`, add the amount to `Payslip` and `PayslipResponse`, and read its settings in `PayrollOptions` and `PayrollSettingsLoader`. Controllers and the database do not change. Another fixed monthly deduction needs only an `OtherDeductions` entry in the configuration.

## Repository layout

```
src/                        Backend projects
tests/                      Backend unit and integration tests
employee-payroll-client/    React frontend
ai-usage/                   AI prompts and a log of AI-assisted work
Directory.Build.props       Build settings shared by all .NET projects
global.json                 Sets the lowest .NET 10 SDK version
dotnet-tools.json           Pins the EF Core command-line tool
```

## Getting started

Prerequisites: .NET SDK 10.0.100 or a later 10.0 SDK, SQL Server, and Node.js 24 (the version used in development).

### Backend

The API does not start until the admin account and signing key are set. Do that once first: see [Authentication configuration](#authentication-configuration). It also needs the [development certificate](#development-certificate).

Then, from the repository root:

```
dotnet build
dotnet run --project src/EmployeePayroll.API --launch-profile https
```

Swagger UI is available in Development at <https://localhost:7085/swagger>. To call the protected endpoints there, run `POST /api/auth/login`, copy the `accessToken`, select **Authorize** and paste it.

### Development certificate

In development, the API (`https://localhost:7085`) and the frontend (`https://localhost:5173`) use only HTTPS, with the same ASP.NET Core development certificate. Create and trust it once per computer, and confirm the Windows prompt:

```
dotnet dev-certs https --trust
```

To see whether it is trusted and when it expires, run `dotnet dev-certs https --check --trust`.

The certificate is valid for one year. To renew it, or if the browser still shows a certificate warning, replace it and then restart the API, the frontend and the browser:

```
dotnet dev-certs https --clean
dotnet dev-certs https --trust
```

This replaces the development certificate of every ASP.NET Core project on the computer, not only this one.

The certificate stays in your Windows user's certificate store. When the frontend starts, it exports a copy with the private key to a temporary folder, reads it and deletes it, so there is no certificate file to renew or commit. Firefox can use its own list of trusted certificates. If it shows a warning, set `security.enterprise_roots.enabled` to `true` in `about:config`.

### Tests

Unit tests need only the .NET SDK. They never connect to a database:

```
dotnet test tests/EmployeePayroll.UnitTests
```

Integration tests **require SQL Server**, by default the local `SQLEXPRESS` instance with Windows Authentication, and permission to create databases:

```
dotnet test tests/EmployeePayroll.IntegrationTests
```

`dotnet test` without a path runs both. To use another server, set `INTEGRATION_TESTS_CONNECTION_STRING`. Any database named in it is ignored.

Each run creates its own databases, named `EmployeePayrollDb_Tests_<random id>`, and drops only those. It never uses `EmployeePayrollDb`.

**Leftover test databases.** If a run is interrupted, its database may remain. The main database's name is printed when the run starts, and the next run lists any test databases it finds without changing them. To remove one:

1. Make sure no integration tests are running.
2. List the test databases:

   ```
   sqlcmd -S .\SQLEXPRESS -E -C -Q "SELECT name, create_date FROM sys.databases WHERE name LIKE 'EmployeePayrollDb[_]Tests[_]%'"
   ```

3. Drop one by its exact name, and check that the name contains `_Tests_`:

   ```
   sqlcmd -S .\SQLEXPRESS -E -C -Q "DROP DATABASE [EmployeePayrollDb_Tests_<random id>]"
   ```

### Database

In Development, starting the API creates the database if it does not exist, applies pending migrations and, if there are no employees, adds six samples. Existing employees are never changed. The API logs the database and server it uses. If it cannot reach or prepare the database, it stops with an error that names both.

The development connection string in `src/EmployeePayroll.API/appsettings.Development.json` uses Windows Authentication with a local instance named `SQLEXPRESS`. It contains no credentials. To use another server, set an environment variable, for example in PowerShell:

```
$env:ConnectionStrings__EmployeePayroll = "Server=localhost;Database=EmployeePayrollDb;Trusted_Connection=True;TrustServerCertificate=True;"
```

To keep the setting, or if it contains a password, store it in User Secrets instead:

```
dotnet user-secrets set "ConnectionStrings:EmployeePayroll" "<connection string>" --project src/EmployeePayroll.API
```

If both are set, the environment variable wins. The `dotnet ef` commands below read the environment variable but not User Secrets.

Other environments have no default: the API does not start without this variable, and it does not migrate or seed the database. Never commit a connection string that contains a password.

To manage migrations by hand, from the repository root:

```
dotnet tool restore
dotnet ef database update --project src/EmployeePayroll.Infrastructure --startup-project src/EmployeePayroll.API
```

`dotnet ef` needs no login settings. It creates its database context with `DbContextFactory`, which reads only the connection string, so **never put production secrets on a computer just to run migrations**.

By default the command uses the development database. For another one, set `ConnectionStrings__EmployeePayroll` first, as shown above. If `ASPNETCORE_ENVIRONMENT` is not `Development`, there is no default and the command stops without it. To avoid connecting to a production database from your computer, create a script and have it reviewed:

```
dotnet ef migrations script --idempotent --output migrate.sql --project src/EmployeePayroll.Infrastructure --startup-project src/EmployeePayroll.API
```

### Authentication configuration

| Setting | Meaning | Where |
|---|---|---|
| `Admin:Email` | The admin's login email. | Secret |
| `Admin:PasswordHash` | The hash made by the `hash-password` command, never the password itself. | Secret |
| `Jwt:SigningKey` | At least 32 random bytes, as Base64. | Secret |
| `Jwt:Issuer`, `Jwt:Audience` | Names written into each token and checked on every request. | `appsettings.json` |
| `Jwt:ExpirationMinutes` | Token lifetime, from 1 to 60. | `appsettings.json` |

The API does not start if a setting is missing or invalid. The error says what is wrong without showing a secret. There is no default account or key. **Never commit the three secrets.**

**Development** uses .NET User Secrets, which are stored in your Windows user profile, outside the repository. Stop the API if it is running, because a running API locks the build. Then change the email in this script and run the whole script in PowerShell from the repository root:

```powershell
& {
    $email = 'you@example.com'
    $project = 'src/EmployeePayroll.API'

    dotnet build $project --nologo --verbosity quiet
    if ($LASTEXITCODE -ne 0) { Write-Warning 'The build failed. Nothing was saved.'; return }

    # Type the password at the prompt (up to 128 characters). It is visible while you type it.
    $hash = dotnet run --project $project --no-build --no-launch-profile -- hash-password
    if ($LASTEXITCODE -ne 0 -or $hash -isnot [string] -or $hash -notmatch '^[A-Za-z0-9+/]{82}==$') {
        Write-Warning 'No password hash was created. Nothing was saved.'; return
    }

    $key = New-Object byte[] 32
    $random = [Security.Cryptography.RandomNumberGenerator]::Create()
    try { $random.GetBytes($key) } finally { $random.Dispose() }
    if (@($key | Select-Object -Unique).Count -lt 16) {
        Write-Warning 'No signing key was created. Nothing was saved.'; return
    }

    # Sent as input and not as arguments, so the values are not visible in the list of running processes.
    @{
        'Admin:Email'        = $email
        'Admin:PasswordHash' = $hash
        'Jwt:SigningKey'     = [Convert]::ToBase64String($key)
    } | ConvertTo-Json | dotnet user-secrets set --project $project | Out-Null
    if ($LASTEXITCODE -ne 0) { Write-Warning 'Saving failed.'; return }

    'Saved. Restart the API to use the new settings.'
}
```

The password is visible while you type it, but the script never shows the hash or key. The password is not checked, so choose a long one and type it carefully. All three settings are saved together, or none if an earlier step fails. User Secrets are not encrypted: they keep secrets out of Git, not from someone using your Windows account.

**Changing the credentials.** The API reads these settings only when it starts, so restart it after any change.

| To | Do this |
|---|---|
| Change everything | Run the script again. It replaces all three values. |
| Change only the email or password | Delete the `'Jwt:SigningKey'` line from the script before running it. Tokens that were already issued stay valid until they expire. |
| End all sessions, or replace a key that may have leaked | Change the signing key. Everyone has to log in again. |

If a password may have leaked, change the signing key too, because changing the password alone does not end a session.

**Production** uses environment variables, ideally filled from the host's secret store:

```
Admin__Email
Admin__PasswordHash
Jwt__SigningKey
```

Use a different password and key than in development. On a trusted computer, `dotnet run --project src/EmployeePayroll.API --no-launch-profile -- hash-password` shows a new hash to copy into the secret store. Generate the key there too, or with any cryptographically secure generator. The API only checks that a key has at least 32 bytes, not whether it is random. A hash is only checked for valid Base64, so a damaged one is first noticed when the login fails.

### HTTPS in production

Passwords and tokens must not travel unencrypted, so outside Development the API does not start unless its configuration provides HTTPS in one of two ways:

1. **The API handles HTTPS itself.** Give it an HTTPS address and a certificate:

   ```
   ASPNETCORE_URLS=https://+:443
   Kestrel__Certificates__Default__Path=<certificate file>
   Kestrel__Certificates__Default__Password=<from the secret store>
   ```

   `ASPNETCORE_HTTPS_PORTS` and `Kestrel__Endpoints__<name>__Url` also work.

2. **A reverse proxy handles HTTPS.** List the proxy's IP address, or its network such as `10.0.0.0/24`:

   ```
   ASPNETCORE_URLS=http://+:8080
   ReverseProxy__TrustedProxies__0=10.0.0.5
   ```

   The proxy must set `X-Forwarded-Proto`, add the client's address to `X-Forwarded-For`, and keep the original `Host` header. Only the listed addresses are believed: anyone else sending these headers is treated as using plain HTTP. The connection between the proxy and the API is not encrypted, so it must be a private network.

Every request that did not use HTTPS, including health checks, is redirected to HTTPS or refused, and never processed. A client that sends a password to an HTTP address has still exposed it on the way, so the best protection is to offer no HTTP address at all. HTTPS responses also carry an HSTS header, which makes browsers use HTTPS from then on.

`ASPNETCORE_FORWARDEDHEADERS_ENABLED` is not allowed, because it trusts every client. Networks wider than /8 (IPv4) or /32 (IPv6) are rejected. Set `AllowedHosts` to the real host name.

### Payroll configuration

The `Payroll` section in `src/EmployeePayroll.API/appsettings.Development.json` holds the tax brackets, insurance, allowances and other deductions. **The values are illustrative, not official tax or insurance rates.**

| Setting | Meaning |
|---|---|
| `TaxBrackets` | In increasing order. Each has a `Rate` and an inclusive `UpTo` limit, except the last, which has no limit. The first starts at zero, and each other bracket starts where the previous one ends. |
| `SocialInsurance:Rate` | Share of the base salary. |
| `SocialInsurance:MaxInsurableSalary` | Optional. The highest base salary that insurance is charged on. For no cap, leave the setting out: a blank value is rejected. |
| `Allowances`, `OtherDeductions` | Optional lists of `Name` and monthly `Amount`, applied to every employee. |

Rates are fractions: `0.10` means 10%.

The API does not start if a value is missing, invalid or misspelled, and the error message gives the reason. Other environments have no default values and must provide their own, for example as environment variables:

```
Payroll__TaxBrackets__0__UpTo=5000
Payroll__TaxBrackets__0__Rate=0
Payroll__TaxBrackets__1__Rate=0.10
Payroll__SocialInsurance__Rate=0.10
```

Define the whole `Payroll` section in one place. .NET merges lists from several sources item by item, which can leave unwanted brackets behind.

### CORS

Browser apps can call the API only from the origins listed in `Cors:AllowedOrigins`. Development allows only `https://localhost:5173`, and other environments allow none by default. To add an origin, set `Cors__AllowedOrigins__0`, `Cors__AllowedOrigins__1` and so on. The API does not start if an origin is `*`.

### Frontend

The frontend needs the trusted [development certificate](#development-certificate) and the `dotnet` command. Start the API first, then in a second terminal:

```
cd employee-payroll-client
npm install
npm run dev
```

Open <https://localhost:5173> and log in with the email and password you chose in [Authentication configuration](#authentication-configuration). There is no default account. If you forgot the password, run that script again.

The port is fixed, because the API accepts browser calls only from this address. The API's address is set by `VITE_API_BASE_URL` in `employee-payroll-client/.env.development`.

| Command | Purpose |
|---|---|
| `npm test` | Run the tests. They need neither the API nor a login. |
| `npm run lint` | Lint. |
| `npm run build` | Check the types and create a production build. |

While developing:

- Restarting the API does not end a session, unless the signing key changed. It does reset the login limit.
- To see a session expire quickly, set `$env:Jwt__ExpirationMinutes = "1"` in the API's terminal before starting it.

## API

| Endpoint | Success | Errors |
|---|---|---|
| `POST /api/auth/login` | 200 with `accessToken` and `expiresAt` | 400, 401, 429 |
| `GET /api/employees` | 200 | 400 |
| `GET /api/employees/{id}` | 200 | 404 |
| `POST /api/employees` | 201 with a `Location` header | 400, 409 |
| `PUT /api/employees/{id}` | 200 | 400, 404, 409 |
| `DELETE /api/employees/{id}` | 204 | 404 |
| `GET /api/employees/{id}/payslip?month=2026-03` | 200 | 400, 404, 409 |
| `GET /health` | 200 | 503 if the database is unreachable |

The employee and payslip endpoints need the header `Authorization: Bearer <accessToken>` and return 401 without a valid token.

The list accepts `search` (part of the name), `department` (exact), `status`, `page` and `pageSize`, for example `/api/employees?search=mona&status=Active&page=1&pageSize=10`.

A payslip request returns 409 if the employee is inactive, was hired after that month, or has deductions larger than the gross salary.

Swagger documents the login, employee and payslip endpoints. `/health` returns plain text and is not listed there.

## Assumptions

The assessment does not specify these points:

- A department is free text, because there is no separate list of departments. The Create and Edit forms suggest the ones that employees already have, and a new name can be typed.
- Job title and department are limited to 100 characters, and email to 254.
- Salaries have at most two decimal places and 18 digits in total. Extra decimals are rejected, not rounded, but trailing zeros such as `1000.500` are accepted.
- Emails are trimmed and lowercased before they are stored or compared, so uniqueness ignores case.
- An email needs one `@`, no inner spaces and a dot in the domain. This is a practical check, not proof that the address exists.
- A hire date is "in the future" relative to the server's local date.
- Deleting an employee is permanent. The `Inactive` status is for employees who leave but whose record should be kept.
- Lists return 10 employees per page by default and 100 at most.
- Tax brackets and rates, the insurance rate and cap, and the allowance and deduction amounts are sample values.
- Allowances and other deductions are the same fixed monthly amounts for every employee.
- Income tax is charged on the full gross salary. Social insurance does not reduce the taxable amount.
- The insurance cap limits the salary that insurance is charged on, not the contribution itself.
- An inactive employee gets no payslip for any month, because the date they became inactive is not stored.
- A payslip can be requested for the current month and earlier, back to the month of hire. The current month depends on the server's local date.
- An employee hired during a month is paid for the full month.
- All amounts are in one currency.

## Known limitations

- There is one admin account, with no separate roles for HR and employees and no single sign-on (SSO). The assessment's optional authentication task asks for SSO or at least two roles, so **this only partly fulfils it**. Access is enforced by the API, not only in the frontend. The password can only be changed in the configuration.
- Tokens cannot be revoked one by one. A stolen token works until it expires, at most 60 minutes.
- `sessionStorage` can be read by any script running in the page, so a cross-site scripting bug or a malicious package or browser extension could steal the token. The frontend does not insert HTML itself, but no Content Security Policy is configured. Set one where the frontend is hosted.
- If the session ends while a form is open, the text typed into it is lost.
- The frontend compares the expiration time with the computer's clock. If that clock is wrong, a session can end too early, or only when the API refuses the token.
- After too many login attempts, the frontend says to wait a minute instead of the exact time, because browsers hide the `Retry-After` header from another origin and the API's CORS settings do not expose it.
- Login attempts are counted in memory by each running copy of the API, and a restart clears them. An attacker with many addresses gets five attempts per minute from each, and people behind one shared address share its limit. This matters most with IPv6, where one customer usually controls a whole /64 network and can keep changing the address, so the limit hardly slows such an attacker down.
- Behind several proxies in a row, only the last one is taken into account, so all clients can appear to have the address of the proxy before it.
- Hosting in IIS has not been tested. The HTTPS startup check only recognizes Kestrel addresses and trusted proxies.
- Swagger shows required request fields as nullable, because the API accepts a missing value in order to report it clearly. The field descriptions state the rules.
- If two people edit the same employee at once, neither is warned. The last save wins for each field it changed, so the result can combine both edits.
- Payslips are calculated on request and not stored. They use the employee's current salary and the current allowance, deduction, tax and insurance settings, so changing any of these also changes the payslips of past months.
- Case-insensitive search relies on the database's default collation being case-insensitive.
- The frontend accepts salaries up to 9,999,999,999,999.99. JavaScript numbers cannot hold larger amounts exactly to the cent. The API and database accept up to 9,999,999,999,999,999.99.

## Next steps

What I would improve with more time, most useful first:

1. **A CI pipeline** that builds, lints and runs all tests on every push. There is none yet.
2. **Two roles:** HR manages everything, and employees see only their own payslip. This needs user accounts linked to employees. SSO through OpenID Connect would be the alternative.
3. **A version number on each employee**, so that a second editor is warned instead of silently overwriting the first. This needs a database migration.
4. **A monthly payroll run** that saves each payslip as issued, so later changes do not affect it.
5. **Separate calculation rules for each deduction type** once there are several, so that a new one does not touch the existing calculation.
6. **Smaller items:** structured JSON logs, a managed list of departments, and a Content Security Policy where the frontend is hosted.
7. **Docker Compose**, so that one command starts the database, API and frontend.
